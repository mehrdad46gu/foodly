-- Stage 8: persistent, role-scoped notification center.
-- Events are created transactionally from database state transitions. Browser polling
-- only delivers/display events; it is not the source of truth.

create table public.foodly_notifications (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  recipient_user_id uuid not null,
  recipient_station_id uuid,
  event_key text not null check (char_length(event_key) between 8 and 220),
  category text not null check (category in (
    'new_order', 'station_assignment', 'all_items_ready', 'table_released',
    'low_stock', 'new_review', 'review_reported'
  )),
  title text not null check (char_length(trim(title)) between 2 and 100),
  body text not null check (char_length(trim(body)) between 2 and 500),
  href text not null check (href in (
    '/dashboard/orders', '/dashboard/station', '/dashboard/tables',
    '/dashboard/inventory', '/dashboard/reviews'
  )),
  related_record_id uuid,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  foreign key (restaurant_id, recipient_user_id)
    references public.restaurant_members(restaurant_id, user_id) on delete cascade,
  foreign key (restaurant_id, recipient_station_id)
    references public.preparation_stations(restaurant_id, id) on delete cascade,
  unique (restaurant_id, recipient_user_id, event_key)
);

create index foodly_notifications_recipient_created_idx
  on public.foodly_notifications (restaurant_id, recipient_user_id, created_at desc);

create index foodly_notifications_recipient_unread_idx
  on public.foodly_notifications (restaurant_id, recipient_user_id, created_at desc)
  where read_at is null;

create table public.restaurant_notification_preferences (
  restaurant_id uuid not null,
  user_id uuid not null,
  category text not null check (category in (
    'new_order', 'station_assignment', 'all_items_ready', 'table_released',
    'low_stock', 'new_review', 'review_reported'
  )),
  enabled boolean not null default true,
  sound_enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (restaurant_id, user_id, category),
  foreign key (restaurant_id, user_id)
    references public.restaurant_members(restaurant_id, user_id) on delete cascade
);

create table public.restaurant_notification_user_settings (
  restaurant_id uuid not null,
  user_id uuid not null,
  muted_all boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (restaurant_id, user_id),
  foreign key (restaurant_id, user_id)
    references public.restaurant_members(restaurant_id, user_id) on delete cascade
);

alter table public.foodly_notifications enable row level security;
alter table public.restaurant_notification_preferences enable row level security;
alter table public.restaurant_notification_user_settings enable row level security;

revoke all on public.foodly_notifications,
  public.restaurant_notification_preferences,
  public.restaurant_notification_user_settings
from public, anon, authenticated;

-- One narrowly scoped insertion helper is shared by trusted database triggers.
-- It verifies the current active membership and, for station alerts, the exact station.
create or replace function private.enqueue_foodly_notification(
  p_restaurant_id uuid,
  p_user_id uuid,
  p_event_key text,
  p_category text,
  p_title text,
  p_body text,
  p_href text,
  p_related_record_id uuid,
  p_station_id uuid default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $enqueue_notification$
declare
  v_role public.member_role;
  v_station_id uuid;
  v_inserted integer;
  v_permission_key text;
  v_allowed boolean;
begin
  if p_restaurant_id is null or p_user_id is null
    or p_event_key is null or char_length(p_event_key) not between 8 and 220
    or p_category is null
    or p_category not in (
      'new_order', 'station_assignment', 'all_items_ready', 'table_released',
      'low_stock', 'new_review', 'review_reported'
    )
    or p_title is null or char_length(trim(p_title)) not between 2 and 100
    or p_body is null or char_length(trim(p_body)) not between 2 and 500
    or p_href is null
    or p_href not in (
      '/dashboard/orders', '/dashboard/station', '/dashboard/tables',
      '/dashboard/inventory', '/dashboard/reviews'
    ) then
    return false;
  end if;

  select rm.role, rm.station_id
  into v_role, v_station_id
  from public.restaurant_members rm
  where rm.restaurant_id = p_restaurant_id
    and rm.user_id = p_user_id
    and rm.status = 'active';

  if not found then return false; end if;

  if p_station_id is null then
    if v_role not in ('manager', 'cashier') then return false; end if;
  else
    if v_role <> 'station' or v_station_id is distinct from p_station_id then
      return false;
    end if;
  end if;

  if p_category in ('new_review', 'review_reported') then
    if v_role <> 'manager' then return false; end if;
  else
    v_permission_key := case
      when p_category in ('new_order', 'all_items_ready') then 'orders.view'
      when p_category = 'table_released' then 'tables.view'
      when p_category = 'low_stock' then 'inventory.view'
      when p_category = 'station_assignment' then 'station.orders.view'
      else null
    end;

    if v_permission_key is null then return false; end if;

    select coalesce(
      override.allowed,
      private.role_default_permission(v_role, v_permission_key)
    )
    into v_allowed
    from public.restaurant_members rm
    left join public.member_permission_overrides override
      on override.restaurant_id = rm.restaurant_id
      and override.user_id = rm.user_id
      and override.permission_key = v_permission_key
    where rm.restaurant_id = p_restaurant_id
      and rm.user_id = p_user_id
      and rm.status = 'active';

    if not coalesce(v_allowed, false) then return false; end if;
  end if;

  insert into public.foodly_notifications (
    restaurant_id, recipient_user_id, recipient_station_id, event_key,
    category, title, body, href, related_record_id
  ) values (
    p_restaurant_id, p_user_id, p_station_id, p_event_key,
    p_category, trim(p_title), trim(p_body), p_href, p_related_record_id
  )
  on conflict (restaurant_id, recipient_user_id, event_key) do nothing;

  get diagnostics v_inserted = row_count;
  return v_inserted = 1;
end;
$enqueue_notification$;

revoke all on function private.enqueue_foodly_notification(
  uuid, uuid, text, text, text, text, text, uuid, uuid
) from public, anon, authenticated;

-- A public order is announced only to the manager and cashier. Station workers
-- are deliberately not notified until the cashier confirms the order.
create or replace function private.notify_foodly_new_order()
returns trigger
language plpgsql
security definer
set search_path = ''
as $notify_new_order$
declare
  v_member record;
begin
  if new.status <> 'registered' then return new; end if;

  for v_member in
    select rm.user_id
    from public.restaurant_members rm
    where rm.restaurant_id = new.restaurant_id
      and rm.status = 'active'
      and rm.role in ('manager', 'cashier')
  loop
    perform private.enqueue_foodly_notification(
      new.restaurant_id,
      v_member.user_id,
      'new-order:' || new.id::text,
      'new_order',
      'سفارش جدید',
      'سفارش شماره ' || new.order_number::text || ' در انتظار بررسی صندوق است.',
      '/dashboard/orders',
      new.id,
      null
    );
  end loop;

  return new;
end;
$notify_new_order$;

create trigger foodly_notify_new_order
  after insert on public.orders
  for each row execute function private.notify_foodly_new_order();

-- Confirmation is the dispatch boundary: only now do station workers receive their
-- own station's order. It also handles orders whose items need no station.
create or replace function private.notify_foodly_confirmed_order()
returns trigger
language plpgsql
security definer
set search_path = ''
as $notify_confirmed$
declare
  v_station record;
  v_member record;
begin
  if old.status is not distinct from new.status or new.status <> 'confirmed' then
    return new;
  end if;

  for v_station in
    select distinct oi.station_id
    from public.order_items oi
    where oi.restaurant_id = new.restaurant_id
      and oi.order_id = new.id
      and oi.station_id is not null
  loop
    for v_member in
      select rm.user_id
      from public.restaurant_members rm
      where rm.restaurant_id = new.restaurant_id
        and rm.station_id = v_station.station_id
        and rm.role = 'station'
        and rm.status = 'active'
    loop
      perform private.enqueue_foodly_notification(
        new.restaurant_id,
        v_member.user_id,
        'station-assignment:' || new.id::text || ':' || v_station.station_id::text,
        'station_assignment',
        'سفارش جدید ایستگاه',
        'سفارش شماره ' || new.order_number::text || ' پس از تأیید صندوق به ایستگاه شما ارجاع شد.',
        '/dashboard/station',
        new.id,
        v_station.station_id
      );
    end loop;
  end loop;

  if not exists (
    select 1 from public.order_items oi
    where oi.restaurant_id = new.restaurant_id
      and oi.order_id = new.id
      and oi.preparation_status <> 'ready'
  ) then
    for v_member in
      select rm.user_id
      from public.restaurant_members rm
      where rm.restaurant_id = new.restaurant_id
        and rm.status = 'active'
        and rm.role in ('manager', 'cashier')
    loop
      perform private.enqueue_foodly_notification(
        new.restaurant_id,
        v_member.user_id,
        'all-items-ready:' || new.id::text,
        'all_items_ready',
        'همه اقلام آماده‌اند',
        'تمام اقلام سفارش شماره ' || new.order_number::text || ' آماده تحویل هستند.',
        '/dashboard/orders',
        new.id,
        null
      );
    end loop;
  end if;

  return new;
end;
$notify_confirmed$;

create trigger foodly_notify_confirmed_order
  after update of status on public.orders
  for each row execute function private.notify_foodly_confirmed_order();

-- The final station item emits one all-ready event. The unique event key prevents
-- duplicate alerts when concurrent status updates race or an RPC is retried.
create or replace function private.notify_foodly_all_items_ready()
returns trigger
language plpgsql
security definer
set search_path = ''
as $notify_all_ready$
declare
  v_order record;
  v_member record;
begin
  if new.preparation_status <> 'ready'
    or old.preparation_status = 'ready' then
    return new;
  end if;

  select o.id, o.restaurant_id, o.order_number, o.status
  into v_order
  from public.orders o
  where o.id = new.order_id
    and o.restaurant_id = new.restaurant_id;

  if not found or v_order.status not in ('confirmed', 'preparing') then
    return new;
  end if;

  if exists (
    select 1 from public.order_items oi
    where oi.restaurant_id = new.restaurant_id
      and oi.order_id = new.order_id
      and oi.preparation_status <> 'ready'
  ) then
    return new;
  end if;

  for v_member in
    select rm.user_id
    from public.restaurant_members rm
    where rm.restaurant_id = new.restaurant_id
      and rm.status = 'active'
      and rm.role in ('manager', 'cashier')
  loop
    perform private.enqueue_foodly_notification(
      new.restaurant_id,
      v_member.user_id,
      'all-items-ready:' || new.order_id::text,
      'all_items_ready',
      'همه اقلام آماده‌اند',
      'تمام اقلام سفارش شماره ' || v_order.order_number::text || ' آماده تحویل هستند.',
      '/dashboard/orders',
      new.order_id,
      null
    );
  end loop;

  return new;
end;
$notify_all_ready$;

create trigger foodly_notify_all_items_ready
  after update of preparation_status on public.order_items
  for each row execute function private.notify_foodly_all_items_ready();

-- Low-stock alerts are emitted only when an ingredient crosses into the low-stock
-- state (including an ingredient created below its threshold), not on every edit.
create or replace function private.notify_foodly_low_stock()
returns trigger
language plpgsql
security definer
set search_path = ''
as $notify_low_stock$
declare
  v_member record;
  v_event_key text;
begin
  if not new.is_active or new.on_hand_quantity > new.reorder_threshold then
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if old.is_active and old.on_hand_quantity <= old.reorder_threshold then
      return new;
    end if;
  end if;

  v_event_key := 'inventory-low:' || new.id::text || ':' ||
    floor(extract(epoch from clock_timestamp()) * 1000000)::bigint::text;

  for v_member in
    select rm.user_id
    from public.restaurant_members rm
    where rm.restaurant_id = new.restaurant_id
      and rm.status = 'active'
      and rm.role in ('manager', 'cashier')
  loop
    perform private.enqueue_foodly_notification(
      new.restaurant_id,
      v_member.user_id,
      v_event_key,
      'low_stock',
      'موجودی رو به اتمام است',
      'موجودی مادهٔ «' || new.name || '» به حد هشدار رسیده است.',
      '/dashboard/inventory',
      new.id,
      null
    );
  end loop;

  return new;
end;
$notify_low_stock$;

create trigger foodly_notify_low_stock_insert
  after insert on public.inventory_ingredients
  for each row execute function private.notify_foodly_low_stock();

create trigger foodly_notify_low_stock_update
  after update of on_hand_quantity, reorder_threshold, is_active
  on public.inventory_ingredients
  for each row execute function private.notify_foodly_low_stock();

-- Reviews and reports are private management events. No customer name, phone,
-- review text, or report details are copied into notification rows.
create or replace function private.notify_foodly_new_review()
returns trigger
language plpgsql
security definer
set search_path = ''
as $notify_review$
declare
  v_member record;
begin
  for v_member in
    select rm.user_id
    from public.restaurant_members rm
    where rm.restaurant_id = new.restaurant_id
      and rm.status = 'active'
      and rm.role = 'manager'
  loop
    perform private.enqueue_foodly_notification(
      new.restaurant_id,
      v_member.user_id,
      'new-review:' || new.id::text,
      'new_review',
      'نظر جدید مشتری',
      'برای یکی از آیتم‌های منو نظر جدیدی ثبت شده است.',
      '/dashboard/reviews',
      new.id,
      null
    );
  end loop;
  return new;
end;
$notify_review$;

create trigger foodly_notify_new_review
  after insert on public.customer_food_reviews
  for each row execute function private.notify_foodly_new_review();

create or replace function private.notify_foodly_review_report()
returns trigger
language plpgsql
security definer
set search_path = ''
as $notify_review_report$
declare
  v_member record;
begin
  for v_member in
    select rm.user_id
    from public.restaurant_members rm
    where rm.restaurant_id = new.restaurant_id
      and rm.status = 'active'
      and rm.role = 'manager'
  loop
    perform private.enqueue_foodly_notification(
      new.restaurant_id,
      v_member.user_id,
      'review-reported:' || new.id::text,
      'review_reported',
      'گزارش جدید دربارهٔ یک نظر',
      'یک نظر مشتری توسط خریدار دیگری گزارش شده است؛ آن را بررسی کنید.',
      '/dashboard/reviews',
      new.review_id,
      null
    );
  end loop;
  return new;
end;
$notify_review_report$;

create trigger foodly_notify_review_report
  after insert on public.customer_food_review_reports
  for each row execute function private.notify_foodly_review_report();

-- Table availability is derived from delivered_at and the configured cooling
-- interval. This RPC materializes the due event at the next authenticated dashboard
-- poll; duplicate polls are harmless because the event key includes the last order id.
create or replace function public.sync_due_table_release_notifications()
returns integer
language plpgsql
security definer
set search_path = ''
as $sync_table_releases$
declare
  v_restaurant_id uuid;
  v_role public.member_role;
  v_count integer := 0;
  v_table record;
  v_member record;
begin
  select rm.restaurant_id, rm.role
  into v_restaurant_id, v_role
  from public.restaurant_members rm
  where rm.user_id = auth.uid()
    and rm.status = 'active'
    and private.current_session_is_active()
    and rm.role in ('manager', 'cashier')
  limit 1;

  if v_restaurant_id is null
    or not private.has_permission(v_restaurant_id, 'tables.manage') then
    raise exception 'table_management_permission_required' using errcode = '42501';
  end if;

  for v_table in
    select
      t.id as table_id,
      t.label as table_label,
      latest.id as order_id,
      latest.order_number
    from public.dining_tables t
    join public.restaurant_settings settings
      on settings.restaurant_id = t.restaurant_id
    join lateral (
      select o.id, o.order_number, o.delivered_at
      from public.orders o
      where o.restaurant_id = t.restaurant_id
        and o.table_id = t.id
        and o.status = 'delivered'
        and o.delivered_at is not null
      order by o.delivered_at desc, o.id desc
      limit 1
    ) latest on true
    where t.restaurant_id = v_restaurant_id
      and t.is_active
      and t.deleted_at is null
      and latest.delivered_at + settings.table_release_minutes * interval '1 minute' <= now()
      and not exists (
        select 1 from public.orders active_order
        where active_order.restaurant_id = t.restaurant_id
          and active_order.table_id = t.id
          and active_order.status in ('registered', 'confirmed', 'preparing')
      )
      and not exists (
        select 1 from public.table_reservations reservation
        where reservation.restaurant_id = t.restaurant_id
          and reservation.table_id = t.id
          and reservation.status = 'active'
          and reservation.ends_at > now()
          and (
            reservation.arrived_at is not null
            or reservation.starts_at + interval '15 minutes' > now()
          )
      )
  loop
    for v_member in
      select rm.user_id
      from public.restaurant_members rm
      where rm.restaurant_id = v_restaurant_id
        and rm.status = 'active'
        and rm.role in ('manager', 'cashier')
    loop
      if private.enqueue_foodly_notification(
        v_restaurant_id,
        v_member.user_id,
        'table-released:' || v_table.table_id::text || ':' || v_table.order_id::text,
        'table_released',
        'میز آزاد شد',
        'میز «' || v_table.table_label || '» دوباره آمادهٔ استفاده است.',
        '/dashboard/tables',
        v_table.order_id,
        null
      ) then
        v_count := v_count + 1;
      end if;
    end loop;
  end loop;

  return v_count;
end;
$sync_table_releases$;

create or replace function public.list_my_notifications(p_limit integer default 50)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $list_notifications$
declare
  v_restaurant_id uuid;
  v_role public.member_role;
  v_station_id uuid;
  v_items jsonb;
  v_unread_count integer;
  v_muted_all boolean;
begin
  select rm.restaurant_id, rm.role, rm.station_id
  into v_restaurant_id, v_role, v_station_id
  from public.restaurant_members rm
  where rm.user_id = auth.uid()
    and rm.status = 'active'
    and private.current_session_is_active()
  limit 1;

  if v_restaurant_id is null then
    raise exception 'active_restaurant_membership_required' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', recent.id,
    'category', recent.category,
    'title', recent.title,
    'body', recent.body,
    'href', recent.href,
    'related_record_id', recent.related_record_id,
    'created_at', recent.created_at,
    'read_at', recent.read_at
  ) order by recent.created_at desc), '[]'::jsonb)
  into v_items
  from (
    select n.id, n.category, n.title, n.body, n.href,
      n.related_record_id, n.created_at, n.read_at
    from public.foodly_notifications n
    where n.restaurant_id = v_restaurant_id
      and n.recipient_user_id = auth.uid()
      and (
        (v_role = 'station' and n.recipient_station_id = v_station_id)
        or
        (v_role in ('manager', 'cashier') and n.recipient_station_id is null)
      )
    order by n.created_at desc
    limit greatest(1, least(coalesce(p_limit, 50), 100))
  ) recent;

  select count(*)::integer
  into v_unread_count
  from public.foodly_notifications n
  where n.restaurant_id = v_restaurant_id
    and n.recipient_user_id = auth.uid()
    and n.read_at is null
    and (
      (v_role = 'station' and n.recipient_station_id = v_station_id)
      or
      (v_role in ('manager', 'cashier') and n.recipient_station_id is null)
    );

  select coalesce(settings.muted_all, false)
  into v_muted_all
  from public.restaurant_notification_user_settings settings
  where settings.restaurant_id = v_restaurant_id
    and settings.user_id = auth.uid();

  return jsonb_build_object(
    'items', coalesce(v_items, '[]'::jsonb),
    'unread_count', v_unread_count,
    'muted_all', coalesce(v_muted_all, false)
  );
end;
$list_notifications$;

create or replace function public.list_my_notification_preferences()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $list_notification_preferences$
declare
  v_restaurant_id uuid;
  v_role public.member_role;
  v_categories jsonb;
  v_muted_all boolean;
begin
  select rm.restaurant_id, rm.role
  into v_restaurant_id, v_role
  from public.restaurant_members rm
  where rm.user_id = auth.uid()
    and rm.status = 'active'
    and private.current_session_is_active()
  limit 1;

  if v_restaurant_id is null then
    raise exception 'active_restaurant_membership_required' using errcode = '42501';
  end if;

  select coalesce(jsonb_object_agg(
    available.category,
    jsonb_build_object(
      'enabled', coalesce(preference.enabled, true),
      'sound_enabled', coalesce(preference.sound_enabled, true)
    )
  ), '{}'::jsonb)
  into v_categories
  from (
    select unnest(
      case
        when v_role = 'station' then array['station_assignment']::text[]
        when v_role = 'manager' then array[
          'new_order', 'all_items_ready', 'table_released',
          'low_stock', 'new_review', 'review_reported'
        ]::text[]
        else array[
          'new_order', 'all_items_ready', 'table_released', 'low_stock'
        ]::text[]
      end
    ) as category
  ) available
  left join public.restaurant_notification_preferences preference
    on preference.restaurant_id = v_restaurant_id
    and preference.user_id = auth.uid()
    and preference.category = available.category;

  select coalesce(settings.muted_all, false)
  into v_muted_all
  from public.restaurant_notification_user_settings settings
  where settings.restaurant_id = v_restaurant_id
    and settings.user_id = auth.uid();

  return jsonb_build_object(
    'muted_all', coalesce(v_muted_all, false),
    'categories', coalesce(v_categories, '{}'::jsonb)
  );
end;
$list_notification_preferences$;

create or replace function public.mark_foodly_notification_read(p_notification_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $mark_notification$
declare
  v_restaurant_id uuid;
  v_role public.member_role;
  v_station_id uuid;
begin
  select rm.restaurant_id, rm.role, rm.station_id
  into v_restaurant_id, v_role, v_station_id
  from public.restaurant_members rm
  where rm.user_id = auth.uid()
    and rm.status = 'active'
    and private.current_session_is_active()
  limit 1;

  if v_restaurant_id is null or p_notification_id is null then return false; end if;

  update public.foodly_notifications n
  set read_at = coalesce(n.read_at, now())
  where n.id = p_notification_id
    and n.restaurant_id = v_restaurant_id
    and n.recipient_user_id = auth.uid()
    and (
      (v_role = 'station' and n.recipient_station_id = v_station_id)
      or
      (v_role in ('manager', 'cashier') and n.recipient_station_id is null)
    );

  return found;
end;
$mark_notification$;

create or replace function public.mark_all_foodly_notifications_read()
returns integer
language plpgsql
security definer
set search_path = ''
as $mark_all_notifications$
declare
  v_restaurant_id uuid;
  v_role public.member_role;
  v_station_id uuid;
  v_count integer;
begin
  select rm.restaurant_id, rm.role, rm.station_id
  into v_restaurant_id, v_role, v_station_id
  from public.restaurant_members rm
  where rm.user_id = auth.uid()
    and rm.status = 'active'
    and private.current_session_is_active()
  limit 1;

  if v_restaurant_id is null then
    raise exception 'active_restaurant_membership_required' using errcode = '42501';
  end if;

  update public.foodly_notifications n
  set read_at = now()
  where n.restaurant_id = v_restaurant_id
    and n.recipient_user_id = auth.uid()
    and n.read_at is null
    and (
      (v_role = 'station' and n.recipient_station_id = v_station_id)
      or
      (v_role in ('manager', 'cashier') and n.recipient_station_id is null)
    );

  get diagnostics v_count = row_count;
  return v_count;
end;
$mark_all_notifications$;

create or replace function public.set_my_notification_preference(
  p_category text,
  p_enabled boolean,
  p_sound_enabled boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $set_notification_preference$
declare
  v_restaurant_id uuid;
  v_role public.member_role;
begin
  select rm.restaurant_id, rm.role
  into v_restaurant_id, v_role
  from public.restaurant_members rm
  where rm.user_id = auth.uid()
    and rm.status = 'active'
    and private.current_session_is_active()
  limit 1;

  if v_restaurant_id is null then
    raise exception 'active_restaurant_membership_required' using errcode = '42501';
  end if;

  if p_category is null or p_category not in (
      'new_order', 'station_assignment', 'all_items_ready', 'table_released',
      'low_stock', 'new_review', 'review_reported'
    ) or p_enabled is null or p_sound_enabled is null
    or (v_role = 'station' and p_category <> 'station_assignment')
    or (v_role in ('manager', 'cashier') and p_category not in (
      'new_order', 'all_items_ready', 'table_released',
      'low_stock', 'new_review', 'review_reported'
    )) then
    raise exception 'invalid_notification_preference' using errcode = '22023';
  end if;

  insert into public.restaurant_notification_preferences (
    restaurant_id, user_id, category, enabled, sound_enabled, updated_at
  ) values (
    v_restaurant_id, auth.uid(), p_category, p_enabled, p_sound_enabled, now()
  )
  on conflict (restaurant_id, user_id, category)
  do update set
    enabled = excluded.enabled,
    sound_enabled = excluded.sound_enabled,
    updated_at = now();

  return true;
end;
$set_notification_preference$;

create or replace function public.set_my_all_notifications_muted(p_muted boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $set_all_muted$
declare
  v_restaurant_id uuid;
begin
  select rm.restaurant_id into v_restaurant_id
  from public.restaurant_members rm
  where rm.user_id = auth.uid()
    and rm.status = 'active'
    and private.current_session_is_active()
  limit 1;

  if v_restaurant_id is null then
    raise exception 'active_restaurant_membership_required' using errcode = '42501';
  end if;
  if p_muted is null then
    raise exception 'invalid_notification_mute_setting' using errcode = '22023';
  end if;

  insert into public.restaurant_notification_user_settings (
    restaurant_id, user_id, muted_all, updated_at
  ) values (
    v_restaurant_id, auth.uid(), p_muted, now()
  )
  on conflict (restaurant_id, user_id)
  do update set muted_all = excluded.muted_all, updated_at = now();

  return true;
end;
$set_all_muted$;

revoke all on function public.sync_due_table_release_notifications(),
  public.list_my_notifications(integer),
  public.list_my_notification_preferences(),
  public.mark_foodly_notification_read(uuid),
  public.mark_all_foodly_notifications_read(),
  public.set_my_notification_preference(text, boolean, boolean),
  public.set_my_all_notifications_muted(boolean)
from public, anon;

grant execute on function public.sync_due_table_release_notifications(),
  public.list_my_notifications(integer),
  public.list_my_notification_preferences(),
  public.mark_foodly_notification_read(uuid),
  public.mark_all_foodly_notifications_read(),
  public.set_my_notification_preference(text, boolean, boolean),
  public.set_my_all_notifications_muted(boolean)
to authenticated;

revoke all on function private.notify_foodly_new_order(),
  private.notify_foodly_confirmed_order(),
  private.notify_foodly_all_items_ready(),
  private.notify_foodly_low_stock(),
  private.notify_foodly_new_review(),
  private.notify_foodly_review_report()
from public, anon, authenticated;
