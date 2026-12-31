-- Stage 6: secure in-restaurant ordering and preparation workflow.
-- Public order intake is a narrowly-scoped SECURITY DEFINER RPC. All operational
-- reads and transitions are exposed through permission-checked RPCs only.

create table public.daily_order_counters (
  restaurant_id uuid not null references public.restaurants(id) on delete restrict,
  local_order_date date not null,
  last_number integer not null default 0 check (last_number >= 0),
  updated_at timestamptz not null default now(),
  primary key (restaurant_id, local_order_date)
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete restrict,
  table_id uuid not null,
  local_order_date date not null,
  order_number integer not null check (order_number > 0),
  status text not null default 'registered'
    check (status in ('registered', 'confirmed', 'preparing', 'delivered', 'rejected', 'cancelled')),
  customer_name text not null check (char_length(trim(customer_name)) between 2 and 80),
  customer_phone_e164 text not null check (customer_phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  customer_access_token_hash text not null check (customer_access_token_hash ~ '^[a-f0-9]{64}$'),
  idempotency_key uuid not null,
  order_note text not null default '' check (char_length(order_note) <= 500),
  total_toman bigint not null check (total_toman between 0 and 1000000000000),
  rejection_reason text,
  cancellation_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  confirmed_at timestamptz,
  delivered_at timestamptz,
  resolved_at timestamptz,
  unique (restaurant_id, id),
  unique (restaurant_id, local_order_date, order_number),
  unique (restaurant_id, idempotency_key),
  foreign key (restaurant_id, table_id)
    references public.dining_tables(restaurant_id, id) on delete restrict,
  check (rejection_reason is null or char_length(rejection_reason) between 2 and 300),
  check (cancellation_reason is null or char_length(cancellation_reason) between 2 and 300)
);

create index orders_restaurant_queue_idx
  on public.orders (restaurant_id, status, created_at desc);

create index orders_customer_history_idx
  on public.orders (restaurant_id, customer_phone_e164, created_at desc);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null,
  order_id uuid not null,
  menu_item_id uuid not null,
  station_id uuid,
  item_name text not null check (char_length(trim(item_name)) between 2 and 100),
  unit_price_toman bigint not null check (unit_price_toman between 0 and 1000000000),
  quantity smallint not null check (quantity between 1 and 50),
  line_total_toman bigint not null check (line_total_toman between 0 and 50000000000),
  customer_note text not null default '' check (char_length(customer_note) <= 300),
  preparation_status text not null default 'waiting'
    check (preparation_status in ('waiting', 'preparing', 'ready')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (restaurant_id, id),
  foreign key (restaurant_id, order_id)
    references public.orders(restaurant_id, id) on delete restrict,
  foreign key (restaurant_id, menu_item_id)
    references public.menu_items(restaurant_id, id) on delete restrict,
  foreign key (restaurant_id, station_id)
    references public.preparation_stations(restaurant_id, id) on delete restrict
);

create index order_items_order_idx
  on public.order_items (restaurant_id, order_id, created_at);

create index order_items_station_history_idx
  on public.order_items (restaurant_id, station_id, created_at desc)
  where station_id is not null;

create table public.order_status_events (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null,
  order_id uuid not null,
  actor_user_id uuid references auth.users(id) on delete set null,
  from_status text,
  to_status text not null
    check (to_status in ('registered', 'confirmed', 'preparing', 'delivered', 'rejected', 'cancelled')),
  source text not null check (source in ('customer', 'manager', 'cashier', 'station', 'system')),
  reason text,
  created_at timestamptz not null default now(),
  foreign key (restaurant_id, order_id)
    references public.orders(restaurant_id, id) on delete restrict,
  check (from_status is null or from_status in ('registered', 'confirmed', 'preparing', 'delivered', 'rejected', 'cancelled')),
  check (reason is null or char_length(reason) <= 300)
);

create index order_status_events_order_idx
  on public.order_status_events (restaurant_id, order_id, created_at);

alter table public.daily_order_counters enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_status_events enable row level security;

revoke all on public.daily_order_counters, public.orders, public.order_items, public.order_status_events
  from public, anon, authenticated;

-- Intake is valid only for a live QR, an active subscription, an enabled menu,
-- an open Tehran business-hours window, and a table not held by an unarrived reservation.
create or replace function public.submit_public_order(
  p_qr_token text,
  p_idempotency_key uuid,
  p_customer_access_token text,
  p_customer_name text,
  p_customer_phone_e164 text,
  p_items jsonb,
  p_order_note text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $submit$
declare
  v_restaurant_id uuid;
  v_owner_user_id uuid;
  v_table_id uuid;
  v_table_label text;
  v_subscription_active boolean;
  v_ordering_enabled boolean;
  v_public_menu_enabled boolean;
  v_is_closed boolean;
  v_opens_at time;
  v_closes_at time;
  v_local_date date;
  v_local_time time;
  v_weekday smallint;
  v_existing public.orders%rowtype;
  v_order_id uuid;
  v_order_number integer;
  v_total bigint;
  v_access_hash text;
  v_item_count integer;
begin
  if p_qr_token is null or length(p_qr_token) <> 48 or p_qr_token ~ '[^a-f0-9]'
    or p_idempotency_key is null
    or p_customer_access_token is null or p_customer_access_token !~ '^[a-f0-9]{64}$'
    or p_customer_name is null or char_length(trim(p_customer_name)) not between 2 and 80
    or p_customer_phone_e164 is null or p_customer_phone_e164 !~ '^\+[1-9][0-9]{7,14}$'
    or p_order_note is null or char_length(p_order_note) > 500
    or p_items is null then
    raise exception 'invalid_order_request' using errcode = '22023';
  end if;

  if jsonb_typeof(p_items) <> 'array'
    or jsonb_array_length(p_items) not between 1 and 30 then
    raise exception 'invalid_order_request' using errcode = '22023';
  end if;

  select r.id, r.owner_user_id, t.id, t.label,
         rs.ordering_enabled, rs.public_menu_enabled
  into v_restaurant_id, v_owner_user_id, v_table_id, v_table_label,
       v_ordering_enabled, v_public_menu_enabled
  from public.table_qr_codes q
  join public.dining_tables t
    on t.id = q.table_id and t.restaurant_id = q.restaurant_id
  join public.restaurants r on r.id = q.restaurant_id
  join public.restaurant_settings rs on rs.restaurant_id = r.id
  where q.token = p_qr_token
    and q.is_active
    and t.is_active
    and t.deleted_at is null
    and r.status = 'active'
  limit 1;

  if v_restaurant_id is null or not coalesce(v_ordering_enabled, false)
    or not coalesce(v_public_menu_enabled, false) then
    raise exception 'table_or_ordering_unavailable' using errcode = '42501';
  end if;

  select exists (
    select 1 from public.subscriptions s
    where s.owner_user_id = v_owner_user_id
      and s.restaurant_id = v_restaurant_id
      and s.status = 'active'
      and s.expires_at > now()
  ) into v_subscription_active;

  if not v_subscription_active then
    raise exception 'subscription_inactive' using errcode = '42501';
  end if;

  update public.table_reservations tr
  set status = 'expired', updated_at = now()
  where tr.restaurant_id = v_restaurant_id
    and tr.table_id = v_table_id
    and tr.status = 'active'
    and tr.arrived_at is null
    and tr.starts_at + interval '15 minutes' < now();

  if exists (
    select 1 from public.table_reservations tr
    where tr.restaurant_id = v_restaurant_id
      and tr.table_id = v_table_id
      and tr.status = 'active'
      and tr.ends_at > now()
      and tr.arrived_at is null
  ) then
    raise exception 'table_reservation_not_verified' using errcode = '42501';
  end if;

  v_local_date := (now() at time zone 'Asia/Tehran')::date;
  v_local_time := (now() at time zone 'Asia/Tehran')::time;
  v_weekday := extract(dow from v_local_date)::smallint;

  select h.is_closed, h.opens_at, h.closes_at
  into v_is_closed, v_opens_at, v_closes_at
  from public.restaurant_special_hours h
  where h.restaurant_id = v_restaurant_id and h.local_date = v_local_date;

  if not found then
    select h.is_closed, h.opens_at, h.closes_at
    into v_is_closed, v_opens_at, v_closes_at
    from public.restaurant_business_hours h
    where h.restaurant_id = v_restaurant_id and h.weekday = v_weekday;
  end if;

  if not found
    or coalesce(v_is_closed, true)
    or v_opens_at is null
    or v_closes_at is null
    or (
      v_closes_at > v_opens_at
      and (v_local_time < v_opens_at or v_local_time >= v_closes_at)
    )
    or (
      v_closes_at <= v_opens_at
      and v_local_time < v_opens_at
      and v_local_time >= v_closes_at
    ) then
    raise exception 'restaurant_closed' using errcode = '55000';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_items) as line(value)
    where jsonb_typeof(line.value) <> 'object'
      or coalesce(line.value ->> 'menu_item_id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      or coalesce(line.value ->> 'quantity', '') !~ '^[0-9]{1,2}$'
      or coalesce((line.value ->> 'quantity')::integer, 0) not between 1 and 50
      or char_length(coalesce(line.value ->> 'note', '')) > 300
  ) then
    raise exception 'invalid_order_items' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_items) as line(value)
    left join public.menu_items mi
      on mi.id = (line.value ->> 'menu_item_id')::uuid
      and mi.restaurant_id = v_restaurant_id
    left join public.menu_categories mc
      on mc.id = mi.category_id and mc.restaurant_id = mi.restaurant_id
    left join public.preparation_stations ps
      on ps.id = mi.station_id and ps.restaurant_id = mi.restaurant_id
    where mi.id is null
      or mi.deleted_at is not null
      or not mi.is_available
      or mc.id is null
      or mc.deleted_at is not null
      or (mi.station_id is not null and (ps.id is null or not ps.is_active))
  ) then
    raise exception 'order_contains_unavailable_items' using errcode = '55000';
  end if;

  v_access_hash := encode(extensions.digest(p_customer_access_token, 'sha256'), 'hex');

  -- Serialize retries with the same idempotency key before allocating a daily number.
  perform pg_advisory_xact_lock(hashtextextended(v_restaurant_id::text || p_idempotency_key::text, 61));

  select * into v_existing
  from public.orders o
  where o.restaurant_id = v_restaurant_id
    and o.idempotency_key = p_idempotency_key
  for update;

  if found then
    if v_existing.customer_access_token_hash <> v_access_hash then
      raise exception 'idempotency_key_conflict' using errcode = '23505';
    end if;
    return jsonb_build_object(
      'order_id', v_existing.id,
      'order_number', v_existing.order_number,
      'local_order_date', v_existing.local_order_date,
      'table_label', v_table_label,
      'total_toman', v_existing.total_toman,
      'status', v_existing.status
    );
  end if;

  select coalesce(sum(mi.price_toman * grouped.quantity), 0)::bigint
  into v_total
  from (
    select (line.value ->> 'menu_item_id')::uuid as menu_item_id,
      sum((line.value ->> 'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_items) as line(value)
    group by (line.value ->> 'menu_item_id')::uuid, coalesce(line.value ->> 'note', '')
  ) grouped
  join public.menu_items mi on mi.id = grouped.menu_item_id and mi.restaurant_id = v_restaurant_id;

  if v_total < 0 or v_total > 1000000000000 then
    raise exception 'invalid_order_total' using errcode = '22003';
  end if;

  insert into public.daily_order_counters (restaurant_id, local_order_date, last_number)
  values (v_restaurant_id, v_local_date, 1)
  on conflict (restaurant_id, local_order_date)
  do update set last_number = public.daily_order_counters.last_number + 1,
    updated_at = now()
  returning last_number into v_order_number;

  insert into public.orders (
    restaurant_id, table_id, local_order_date, order_number,
    customer_name, customer_phone_e164, customer_access_token_hash,
    idempotency_key, order_note, total_toman
  )
  values (
    v_restaurant_id, v_table_id, v_local_date, v_order_number,
    trim(p_customer_name), p_customer_phone_e164, v_access_hash,
    p_idempotency_key, trim(p_order_note), v_total
  )
  returning id into v_order_id;

  insert into public.order_items (
    restaurant_id, order_id, menu_item_id, station_id,
    item_name, unit_price_toman, quantity, line_total_toman, customer_note
  )
  select
    v_restaurant_id,
    v_order_id,
    mi.id,
    mi.station_id,
    mi.name,
    mi.price_toman,
    grouped.quantity::smallint,
    (mi.price_toman * grouped.quantity)::bigint,
    grouped.note
  from (
    select
      (line.value ->> 'menu_item_id')::uuid as menu_item_id,
      coalesce(line.value ->> 'note', '') as note,
      sum((line.value ->> 'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_items) as line(value)
    group by (line.value ->> 'menu_item_id')::uuid, coalesce(line.value ->> 'note', '')
  ) grouped
  join public.menu_items mi
    on mi.id = grouped.menu_item_id and mi.restaurant_id = v_restaurant_id;

  get diagnostics v_item_count = row_count;
  if v_item_count = 0 then
    raise exception 'empty_order' using errcode = '22023';
  end if;

  insert into public.order_status_events (
    restaurant_id, order_id, from_status, to_status, source
  ) values (v_restaurant_id, v_order_id, null, 'registered', 'customer');

  return jsonb_build_object(
    'order_id', v_order_id,
    'order_number', v_order_number,
    'local_order_date', v_local_date,
    'table_label', v_table_label,
    'total_toman', v_total,
    'status', 'registered'
  );
exception
  when invalid_text_representation then
    raise exception 'invalid_order_items' using errcode = '22023';
end;
$submit$;

create or replace function public.get_customer_order(
  p_order_id uuid,
  p_customer_access_token text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $customer_order$
declare
  v_order public.orders%rowtype;
  v_table_label text;
  v_items jsonb;
begin
  if p_order_id is null or p_customer_access_token is null
    or p_customer_access_token !~ '^[a-f0-9]{64}$' then
    return null;
  end if;

  select * into v_order
  from public.orders o
  where o.id = p_order_id
    and o.customer_access_token_hash =
      encode(extensions.digest(p_customer_access_token, 'sha256'), 'hex');

  if not found then return null; end if;

  select t.label into v_table_label
  from public.dining_tables t
  where t.id = v_order.table_id and t.restaurant_id = v_order.restaurant_id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'item_name', oi.item_name,
    'quantity', oi.quantity,
    'unit_price_toman', oi.unit_price_toman,
    'line_total_toman', oi.line_total_toman,
    'customer_note', oi.customer_note,
    'preparation_status', oi.preparation_status
  ) order by oi.created_at), '[]'::jsonb)
  into v_items
  from public.order_items oi
  where oi.order_id = v_order.id and oi.restaurant_id = v_order.restaurant_id;

  return jsonb_build_object(
    'order_id', v_order.id,
    'order_number', v_order.order_number,
    'local_order_date', v_order.local_order_date,
    'status', v_order.status,
    'customer_name', v_order.customer_name,
    'table_label', v_table_label,
    'total_toman', v_order.total_toman,
    'order_note', v_order.order_note,
    'rejection_reason', v_order.rejection_reason,
    'cancellation_reason', v_order.cancellation_reason,
    'created_at', v_order.created_at,
    'confirmed_at', v_order.confirmed_at,
    'delivered_at', v_order.delivered_at,
    'items', v_items
  );
end;
$customer_order$;

create or replace function public.list_restaurant_orders(p_limit integer default 50)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $list_orders$
declare
  v_restaurant_id uuid;
  v_result jsonb;
begin
  select rm.restaurant_id into v_restaurant_id
  from public.restaurant_members rm
  where rm.user_id = auth.uid() and rm.status = 'active'
  limit 1;

  if v_restaurant_id is null or not private.has_permission(v_restaurant_id, 'orders.view') then
    raise exception 'orders_view_permission_required' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(order_data order by created_at desc), '[]'::jsonb)
  into v_result
  from (
    select
      o.created_at,
      jsonb_build_object(
        'order_id', o.id,
        'order_number', o.order_number,
        'local_order_date', o.local_order_date,
        'status', o.status,
        'customer_name', o.customer_name,
        'customer_phone_e164', o.customer_phone_e164,
        'table_label', t.label,
        'total_toman', o.total_toman,
        'order_note', o.order_note,
        'rejection_reason', o.rejection_reason,
        'cancellation_reason', o.cancellation_reason,
        'created_at', o.created_at,
        'items', (
          select coalesce(jsonb_agg(jsonb_build_object(
            'id', oi.id,
            'item_name', oi.item_name,
            'quantity', oi.quantity,
            'unit_price_toman', oi.unit_price_toman,
            'line_total_toman', oi.line_total_toman,
            'customer_note', oi.customer_note,
            'preparation_status', oi.preparation_status,
            'station_name', ps.name
          ) order by oi.created_at), '[]'::jsonb)
          from public.order_items oi
          left join public.preparation_stations ps
            on ps.id = oi.station_id and ps.restaurant_id = oi.restaurant_id
          where oi.order_id = o.id and oi.restaurant_id = o.restaurant_id
        )
      ) as order_data
    from public.orders o
    join public.dining_tables t
      on t.id = o.table_id and t.restaurant_id = o.restaurant_id
    where o.restaurant_id = v_restaurant_id
      and (
        o.status in ('registered', 'confirmed', 'preparing')
        or (o.created_at >= now() - interval '24 hours' and o.status in ('delivered', 'rejected', 'cancelled'))
      )
    order by o.created_at desc
    limit greatest(1, least(coalesce(p_limit, 50), 100))
  ) orders_data;

  return v_result;
end;
$list_orders$;

create or replace function public.list_station_orders(p_limit integer default 50)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $station_orders$
declare
  v_restaurant_id uuid;
  v_station_id uuid;
  v_can_view_history boolean;
  v_result jsonb;
begin
  select rm.restaurant_id, rm.station_id
  into v_restaurant_id, v_station_id
  from public.restaurant_members rm
  where rm.user_id = auth.uid()
    and rm.role = 'station'
    and rm.status = 'active'
  limit 1;

  if v_restaurant_id is null or v_station_id is null
    or not private.has_permission(v_restaurant_id, 'station.orders.view') then
    raise exception 'station_orders_view_permission_required' using errcode = '42501';
  end if;

  v_can_view_history := private.has_permission(v_restaurant_id, 'station.history.view');

  select coalesce(jsonb_agg(order_data order by created_at desc), '[]'::jsonb)
  into v_result
  from (
    select
      o.created_at,
      jsonb_build_object(
        'order_id', o.id,
        'order_number', o.order_number,
        'local_order_date', o.local_order_date,
        'status', o.status,
        'table_label', t.label,
        'created_at', o.created_at,
        'items', (
          select coalesce(jsonb_agg(jsonb_build_object(
            'id', oi.id,
            'item_name', oi.item_name,
            'quantity', oi.quantity,
            'customer_note', oi.customer_note,
            'preparation_status', oi.preparation_status
          ) order by oi.created_at), '[]'::jsonb)
          from public.order_items oi
          where oi.order_id = o.id
            and oi.restaurant_id = o.restaurant_id
            and oi.station_id = v_station_id
        )
      ) as order_data
    from public.orders o
    join public.dining_tables t
      on t.id = o.table_id and t.restaurant_id = o.restaurant_id
    where o.restaurant_id = v_restaurant_id
      and (
        o.status in ('confirmed', 'preparing')
        or (v_can_view_history and o.status = 'delivered'
          and o.delivered_at >= now() - interval '90 days')
      )
      and exists (
        select 1 from public.order_items oi
        where oi.order_id = o.id
          and oi.restaurant_id = o.restaurant_id
          and oi.station_id = v_station_id
      )
    order by o.created_at desc
    limit greatest(1, least(coalesce(p_limit, 50), 100))
  ) station_orders;

  return v_result;
end;
$station_orders$;

create or replace function public.confirm_restaurant_order(p_order_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $confirm$
declare
  v_restaurant_id uuid;
  v_status text;
  v_actor_role public.member_role;
begin
  select o.restaurant_id, o.status
  into v_restaurant_id, v_status
  from public.orders o
  where o.id = p_order_id
  for update;

  if v_restaurant_id is null or not private.has_permission(v_restaurant_id, 'orders.approve') then
    raise exception 'orders_approve_permission_required' using errcode = '42501';
  end if;
  if v_status <> 'registered' then
    raise exception 'order_is_not_pending' using errcode = '55000';
  end if;

  if exists (
    select 1 from public.order_items oi
    left join public.menu_items mi
      on mi.id = oi.menu_item_id and mi.restaurant_id = oi.restaurant_id
    left join public.preparation_stations ps
      on ps.id = oi.station_id and ps.restaurant_id = oi.restaurant_id
    where oi.order_id = p_order_id
      and oi.restaurant_id = v_restaurant_id
      and (mi.id is null or mi.deleted_at is not null or not mi.is_available
        or (oi.station_id is not null and (ps.id is null or not ps.is_active)))
  ) then
    raise exception 'order_contains_unavailable_items' using errcode = '55000';
  end if;

  select rm.role into v_actor_role
  from public.restaurant_members rm
  where rm.restaurant_id = v_restaurant_id and rm.user_id = auth.uid() and rm.status = 'active';

  update public.order_items
  set preparation_status = case when station_id is null then 'ready' else 'waiting' end,
      updated_at = now()
  where order_id = p_order_id and restaurant_id = v_restaurant_id;

  update public.orders
  set status = 'confirmed', confirmed_at = now(), updated_at = now()
  where id = p_order_id and restaurant_id = v_restaurant_id;

  insert into public.order_status_events (
    restaurant_id, order_id, actor_user_id, from_status, to_status, source
  ) values (
    v_restaurant_id, p_order_id, auth.uid(), 'registered', 'confirmed',
    case when v_actor_role = 'manager' then 'manager' else 'cashier' end
  );

  return true;
end;
$confirm$;

create or replace function public.reject_restaurant_order(
  p_order_id uuid,
  p_reason text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $reject$
declare
  v_restaurant_id uuid;
  v_status text;
  v_actor_role public.member_role;
begin
  if p_reason is null or char_length(trim(p_reason)) not between 2 and 300 then
    raise exception 'rejection_reason_required' using errcode = '22023';
  end if;

  select o.restaurant_id, o.status into v_restaurant_id, v_status
  from public.orders o where o.id = p_order_id for update;

  if v_restaurant_id is null or not private.has_permission(v_restaurant_id, 'orders.reject') then
    raise exception 'orders_reject_permission_required' using errcode = '42501';
  end if;
  if v_status <> 'registered' then
    raise exception 'only_registered_orders_can_be_rejected' using errcode = '55000';
  end if;

  select rm.role into v_actor_role
  from public.restaurant_members rm
  where rm.restaurant_id = v_restaurant_id and rm.user_id = auth.uid() and rm.status = 'active';

  update public.orders
  set status = 'rejected', rejection_reason = trim(p_reason),
      resolved_at = now(), updated_at = now()
  where id = p_order_id and restaurant_id = v_restaurant_id;

  insert into public.order_status_events (
    restaurant_id, order_id, actor_user_id, from_status, to_status, source, reason
  ) values (
    v_restaurant_id, p_order_id, auth.uid(), 'registered', 'rejected',
    case when v_actor_role = 'manager' then 'manager' else 'cashier' end,
    trim(p_reason)
  );
  return true;
end;
$reject$;

create or replace function public.update_station_order_item(
  p_order_item_id uuid,
  p_new_status text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $station_update$
declare
  v_restaurant_id uuid;
  v_order_id uuid;
  v_order_status text;
  v_station_id uuid;
  v_current_status text;
begin
  if p_new_status not in ('preparing', 'ready') then
    raise exception 'invalid_preparation_status' using errcode = '22023';
  end if;

  select oi.restaurant_id, oi.order_id, oi.station_id, oi.preparation_status, o.status
  into v_restaurant_id, v_order_id, v_station_id, v_current_status, v_order_status
  from public.order_items oi
  join public.orders o on o.id = oi.order_id and o.restaurant_id = oi.restaurant_id
  where oi.id = p_order_item_id
  for update of oi, o;

  if v_restaurant_id is null or v_order_status not in ('confirmed', 'preparing')
    or not private.is_assigned_station(v_restaurant_id, v_station_id)
    or not private.has_permission(v_restaurant_id, 'station.orders.update') then
    raise exception 'station_item_access_denied' using errcode = '42501';
  end if;

  if v_current_status = 'ready' or
    (v_current_status = 'preparing' and p_new_status = 'preparing') then
    return true;
  end if;

  update public.order_items
  set preparation_status = p_new_status, updated_at = now()
  where id = p_order_item_id and restaurant_id = v_restaurant_id;

  if v_order_status = 'confirmed' then
    update public.orders set status = 'preparing', updated_at = now()
    where id = v_order_id and restaurant_id = v_restaurant_id and status = 'confirmed';

    insert into public.order_status_events (
      restaurant_id, order_id, actor_user_id, from_status, to_status, source
    )
    select v_restaurant_id, v_order_id, auth.uid(), 'confirmed', 'preparing', 'station'
    where found;
  end if;

  return true;
end;
$station_update$;

create or replace function public.deliver_restaurant_order(p_order_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $deliver$
declare
  v_restaurant_id uuid;
  v_status text;
  v_actor_role public.member_role;
begin
  select o.restaurant_id, o.status into v_restaurant_id, v_status
  from public.orders o where o.id = p_order_id for update;

  if v_restaurant_id is null or not private.has_permission(v_restaurant_id, 'orders.deliver') then
    raise exception 'orders_deliver_permission_required' using errcode = '42501';
  end if;
  if v_status not in ('confirmed', 'preparing') then
    raise exception 'order_not_ready_for_delivery' using errcode = '55000';
  end if;

  if exists (
    select 1 from public.order_items oi
    where oi.order_id = p_order_id
      and oi.restaurant_id = v_restaurant_id
      and oi.preparation_status <> 'ready'
  ) then
    raise exception 'order_items_not_ready' using errcode = '55000';
  end if;

  select rm.role into v_actor_role
  from public.restaurant_members rm
  where rm.restaurant_id = v_restaurant_id and rm.user_id = auth.uid() and rm.status = 'active';

  update public.orders
  set status = 'delivered', delivered_at = now(), resolved_at = now(), updated_at = now()
  where id = p_order_id and restaurant_id = v_restaurant_id;

  update public.menu_items mi
  set sales_count = mi.sales_count + totals.sold_quantity,
      updated_at = now()
  from (
    select menu_item_id, sum(quantity)::bigint as sold_quantity
    from public.order_items
    where order_id = p_order_id and restaurant_id = v_restaurant_id
    group by menu_item_id
  ) totals
  where mi.id = totals.menu_item_id and mi.restaurant_id = v_restaurant_id;

  insert into public.order_status_events (
    restaurant_id, order_id, actor_user_id, from_status, to_status, source
  ) values (
    v_restaurant_id, p_order_id, auth.uid(), v_status, 'delivered',
    case when v_actor_role = 'manager' then 'manager' else 'cashier' end
  );
  return true;
end;
$deliver$;

create or replace function public.cancel_restaurant_order(
  p_order_id uuid,
  p_reason text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $cancel$
declare
  v_restaurant_id uuid;
  v_status text;
begin
  if p_reason is null or char_length(trim(p_reason)) not between 2 and 300 then
    raise exception 'cancellation_reason_required' using errcode = '22023';
  end if;

  select o.restaurant_id, o.status into v_restaurant_id, v_status
  from public.orders o where o.id = p_order_id for update;

  if v_restaurant_id is null or not private.is_manager(v_restaurant_id) then
    raise exception 'manager_permission_required' using errcode = '42501';
  end if;
  if v_status not in ('confirmed', 'preparing') then
    raise exception 'only_confirmed_orders_can_be_cancelled' using errcode = '55000';
  end if;

  update public.orders
  set status = 'cancelled', cancellation_reason = trim(p_reason),
      resolved_at = now(), updated_at = now()
  where id = p_order_id and restaurant_id = v_restaurant_id;

  insert into public.order_status_events (
    restaurant_id, order_id, actor_user_id, from_status, to_status, source, reason
  ) values (
    v_restaurant_id, p_order_id, auth.uid(), v_status, 'cancelled', 'manager', trim(p_reason)
  );
  return true;
end;
$cancel$;

revoke all on function public.submit_public_order(text, uuid, text, text, text, jsonb, text),
  public.get_customer_order(uuid, text),
  public.list_restaurant_orders(integer),
  public.list_station_orders(integer),
  public.confirm_restaurant_order(uuid),
  public.reject_restaurant_order(uuid, text),
  public.update_station_order_item(uuid, text),
  public.deliver_restaurant_order(uuid),
  public.cancel_restaurant_order(uuid, text)
from public;

grant execute on function public.submit_public_order(text, uuid, text, text, text, jsonb, text),
  public.get_customer_order(uuid, text)
to anon, authenticated;

grant execute on function public.list_restaurant_orders(integer),
  public.confirm_restaurant_order(uuid),
  public.reject_restaurant_order(uuid, text),
  public.deliver_restaurant_order(uuid),
  public.cancel_restaurant_order(uuid, text)
to authenticated;

grant execute on function public.list_station_orders(integer),
  public.update_station_order_item(uuid, text)
to authenticated;
