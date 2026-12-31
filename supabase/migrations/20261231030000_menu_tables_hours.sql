-- Stage 5: restaurant menu, public presentation, business hours, tables and reservations.
-- Customer-facing reads are served by server components using the server-only service role.
-- No public/anonymous SQL grants are added for restaurant data.

create table public.restaurant_settings (
  restaurant_id uuid primary key references public.restaurants(id) on delete restrict,
  public_description text not null default '' check (char_length(public_description) <= 500),
  logo_url text,
  cover_url text,
  contact_phone text,
  address text not null default '' check (char_length(address) <= 300),
  map_url text,
  active_theme text not null default 'sunrise'
    check (active_theme in ('sunrise', 'midnight', 'minimal')),
  menu_sort_mode text not null default 'manual'
    check (menu_sort_mode in ('manual', 'alphabetical', 'popular')),
  public_menu_enabled boolean not null default true,
  ordering_enabled boolean not null default true,
  table_release_minutes integer not null default 60
    check (table_release_minutes between 15 and 240),
  updated_at timestamptz not null default now(),
  constraint restaurant_settings_logo_url_check
    check (logo_url is null or logo_url ~ '^https?://'),
  constraint restaurant_settings_cover_url_check
    check (cover_url is null or cover_url ~ '^https?://'),
  constraint restaurant_settings_map_url_check
    check (map_url is null or map_url ~ '^https?://')
);

create table public.restaurant_business_hours (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete restrict,
  weekday smallint not null check (weekday between 0 and 6),
  is_closed boolean not null default true,
  opens_at time,
  closes_at time,
  updated_at timestamptz not null default now(),
  unique (restaurant_id, weekday),
  check (
    (is_closed and opens_at is null and closes_at is null)
    or
    (not is_closed and opens_at is not null and closes_at is not null and opens_at <> closes_at)
  )
);

create table public.restaurant_special_hours (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete restrict,
  local_date date not null,
  is_closed boolean not null default true,
  opens_at time,
  closes_at time,
  internal_reason text not null default '' check (char_length(internal_reason) <= 300),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (restaurant_id, local_date),
  check (
    (is_closed and opens_at is null and closes_at is null)
    or
    (not is_closed and opens_at is not null and closes_at is not null and opens_at <> closes_at)
  )
);

create table public.menu_categories (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete restrict,
  name text not null check (char_length(trim(name)) between 2 and 60),
  icon_key text not null default 'utensils'
    check (icon_key in ('utensils', 'coffee', 'pizza', 'salad', 'cake', 'ice-cream', 'soup', 'sandwich')),
  sort_order integer not null default 0 check (sort_order between 0 and 10000),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (restaurant_id, id)
);

create unique index menu_categories_active_name_unique
  on public.menu_categories (restaurant_id, lower(name))
  where deleted_at is null;

create index menu_categories_order_idx
  on public.menu_categories (restaurant_id, sort_order, created_at)
  where deleted_at is null;

create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete restrict,
  category_id uuid not null,
  station_id uuid,
  name text not null check (char_length(trim(name)) between 2 and 100),
  description text not null default '' check (char_length(description) <= 1000),
  price_toman bigint not null check (price_toman between 0 and 1000000000),
  image_url text,
  is_available boolean not null default true,
  availability_schedule jsonb not null default '{"enabled":false,"windows":[]}'::jsonb,
  sort_order integer not null default 0 check (sort_order between 0 and 10000),
  sales_count bigint not null default 0 check (sales_count >= 0),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (restaurant_id, id),
  constraint menu_items_category_fk
    foreign key (restaurant_id, category_id)
    references public.menu_categories(restaurant_id, id)
    on delete restrict,
  constraint menu_items_station_fk
    foreign key (restaurant_id, station_id)
    references public.preparation_stations(restaurant_id, id)
    on delete restrict,
  constraint menu_items_image_url_check
    check (image_url is null or image_url ~ '^https?://'),
  constraint menu_items_availability_schedule_check
    check (
      jsonb_typeof(availability_schedule) = 'object'
      and jsonb_typeof(availability_schedule -> 'enabled') = 'boolean'
      and jsonb_typeof(availability_schedule -> 'windows') = 'array'
    )
);

create index menu_items_category_order_idx
  on public.menu_items (restaurant_id, category_id, sort_order, created_at)
  where deleted_at is null;

create index menu_items_available_idx
  on public.menu_items (restaurant_id, is_available)
  where deleted_at is null;

create table public.dining_tables (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete restrict,
  label text not null check (char_length(trim(label)) between 1 and 40),
  sort_order integer not null default 0 check (sort_order between 0 and 10000),
  is_active boolean not null default true,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (restaurant_id, id)
);

create unique index dining_tables_active_label_unique
  on public.dining_tables (restaurant_id, lower(label))
  where deleted_at is null;

create index dining_tables_active_order_idx
  on public.dining_tables (restaurant_id, sort_order, created_at)
  where deleted_at is null;

-- QR identifiers are intentionally public locators, not authentication secrets.
-- A QR can be reassigned to another table; order history will keep its original table_id.
create table public.table_qr_codes (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null,
  table_id uuid not null,
  token text not null unique check (token ~ '^[a-f0-9]{48}$'),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  transferred_at timestamptz,
  foreign key (restaurant_id, table_id)
    references public.dining_tables(restaurant_id, id)
    on delete restrict,
  unique (restaurant_id, id)
);

create index table_qr_codes_table_active_idx
  on public.table_qr_codes (restaurant_id, table_id)
  where is_active;

create table public.table_reservations (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null,
  table_id uuid not null,
  customer_name text not null check (char_length(trim(customer_name)) between 2 and 80),
  phone_e164 text not null check (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  notes text not null default '' check (char_length(notes) <= 500),
  status text not null default 'active'
    check (status in ('active', 'cancelled', 'expired', 'completed')),
  arrived_at timestamptz,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (restaurant_id, table_id)
    references public.dining_tables(restaurant_id, id)
    on delete restrict,
  check (ends_at > starts_at),
  check (ends_at - starts_at <= interval '12 hours')
);

create index table_reservations_table_time_idx
  on public.table_reservations (restaurant_id, table_id, starts_at, ends_at)
  where status = 'active';

create index table_reservations_history_idx
  on public.table_reservations (restaurant_id, table_id, created_at desc);

-- Existing and future restaurants receive a visual-settings row and a closed-by-default
-- weekly schedule. A manager must explicitly set opening hours before orders can be enabled.
create or replace function private.initialize_restaurant_workspace()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.restaurant_settings (restaurant_id)
  values (new.id)
  on conflict (restaurant_id) do nothing;

  insert into public.restaurant_business_hours (restaurant_id, weekday)
  select new.id, day_number
  from generate_series(0, 6) as day_number
  on conflict (restaurant_id, weekday) do nothing;

  return new;
end;
$$;

revoke all on function private.initialize_restaurant_workspace() from public, anon, authenticated;

create trigger restaurants_initialize_workspace
  after insert on public.restaurants
  for each row execute function private.initialize_restaurant_workspace();

insert into public.restaurant_settings (restaurant_id)
select id from public.restaurants
on conflict (restaurant_id) do nothing;

insert into public.restaurant_business_hours (restaurant_id, weekday)
select r.id, d.day_number
from public.restaurants r
cross join generate_series(0, 6) as d(day_number)
on conflict (restaurant_id, weekday) do nothing;

-- Table creation and QR issuance are atomic.
create or replace function public.create_dining_table(p_label text)
returns table (table_id uuid, qr_token text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_restaurant_id uuid;
  v_table_id uuid;
  v_token text;
begin
  select rm.restaurant_id into v_restaurant_id
  from public.restaurant_members rm
  where rm.user_id = auth.uid()
    and rm.status = 'active'
    and rm.role in ('manager', 'cashier')
    and private.has_permission(rm.restaurant_id, 'tables.manage')
  limit 1;

  if v_restaurant_id is null then
    raise exception 'table_management_permission_required' using errcode = '42501';
  end if;

  if p_label is null or char_length(trim(p_label)) not between 1 and 40 then
    raise exception 'invalid_table_label' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_restaurant_id::text, 5));

  insert into public.dining_tables (restaurant_id, label, sort_order)
  select v_restaurant_id, trim(p_label),
    coalesce(max(sort_order), -1) + 1
  from public.dining_tables
  where restaurant_id = v_restaurant_id and deleted_at is null
  returning id into v_table_id;

  v_token := encode(extensions.gen_random_bytes(24), 'hex');

  insert into public.table_qr_codes (restaurant_id, table_id, token)
  values (v_restaurant_id, v_table_id, v_token);

  return query select v_table_id, v_token;
end;
$$;


create or replace function public.reorder_menu_category(
  p_category_id uuid,
  p_direction smallint
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $reorder$
declare
  v_restaurant_id uuid;
  v_current_order integer;
  v_neighbor_id uuid;
  v_neighbor_order integer;
begin
  if p_direction not in (-1, 1) then
    raise exception 'invalid_reorder_direction' using errcode = '22023';
  end if;

  select c.restaurant_id, c.sort_order
  into v_restaurant_id, v_current_order
  from public.menu_categories c
  where c.id = p_category_id and c.deleted_at is null
  for update;

  if v_restaurant_id is null or not private.has_permission(v_restaurant_id, 'menu.manage') then
    raise exception 'menu_management_permission_required' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_restaurant_id::text, 12));

  if p_direction = -1 then
    select c.id, c.sort_order into v_neighbor_id, v_neighbor_order
    from public.menu_categories c
    where c.restaurant_id = v_restaurant_id
      and c.deleted_at is null
      and c.sort_order < v_current_order
    order by c.sort_order desc, c.created_at desc
    limit 1
    for update;
  else
    select c.id, c.sort_order into v_neighbor_id, v_neighbor_order
    from public.menu_categories c
    where c.restaurant_id = v_restaurant_id
      and c.deleted_at is null
      and c.sort_order > v_current_order
    order by c.sort_order, c.created_at
    limit 1
    for update;
  end if;

  if v_neighbor_id is null then
    return false;
  end if;

  update public.menu_categories
  set sort_order = case
    when id = p_category_id then v_neighbor_order
    when id = v_neighbor_id then v_current_order
  end,
  updated_at = now()
  where id in (p_category_id, v_neighbor_id);

  return true;
end;
$reorder$;

create or replace function public.set_dining_table_active(
  p_table_id uuid,
  p_is_active boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_restaurant_id uuid;
begin
  select t.restaurant_id into v_restaurant_id
  from public.dining_tables t
  where t.id = p_table_id and t.deleted_at is null
  for update;

  if v_restaurant_id is null or not private.has_permission(v_restaurant_id, 'tables.manage') then
    raise exception 'table_management_permission_required' using errcode = '42501';
  end if;

  update public.dining_tables
  set is_active = p_is_active, updated_at = now()
  where id = p_table_id and restaurant_id = v_restaurant_id;

  update public.table_qr_codes
  set is_active = p_is_active
  where table_id = p_table_id and restaurant_id = v_restaurant_id;

  return true;
end;
$$;

create or replace function public.reassign_table_qr_code(
  p_qr_code_id uuid,
  p_new_table_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_restaurant_id uuid;
begin
  select q.restaurant_id into v_restaurant_id
  from public.table_qr_codes q
  where q.id = p_qr_code_id
  for update;

  if v_restaurant_id is null
    or not private.has_permission(v_restaurant_id, 'tables.manage')
    or not exists (
      select 1 from public.dining_tables t
      where t.id = p_new_table_id
        and t.restaurant_id = v_restaurant_id
        and t.is_active
        and t.deleted_at is null
    ) then
    raise exception 'invalid_qr_reassignment' using errcode = '42501';
  end if;

  update public.table_qr_codes
  set table_id = p_new_table_id, is_active = true, transferred_at = now()
  where id = p_qr_code_id and restaurant_id = v_restaurant_id;

  return found;
end;
$$;

-- Reservation rules: manager-created, at least 30 minutes ahead, no more than 7 days ahead,
-- non-overlapping per table. The customer has a 15-minute arrival grace period in the public UI.
create or replace function public.create_table_reservation(
  p_table_id uuid,
  p_customer_name text,
  p_phone_e164 text,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_notes text default ''
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_restaurant_id uuid;
  v_reservation_id uuid;
begin
  select t.restaurant_id into v_restaurant_id
  from public.dining_tables t
  where t.id = p_table_id and t.is_active and t.deleted_at is null;

  if v_restaurant_id is null or not private.is_manager(v_restaurant_id) then
    raise exception 'manager_permission_required' using errcode = '42501';
  end if;

  if p_customer_name is null or char_length(trim(p_customer_name)) not between 2 and 80
    or p_phone_e164 !~ '^\+[1-9][0-9]{7,14}$'
    or p_starts_at < now() + interval '30 minutes'
    or p_starts_at > now() + interval '7 days'
    or p_ends_at <= p_starts_at
    or p_ends_at - p_starts_at > interval '12 hours' then
    raise exception 'invalid_reservation_details' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_table_id::text, 9));

  if exists (
    select 1 from public.table_reservations r
    where r.table_id = p_table_id
      and r.status = 'active'
      and tstzrange(r.starts_at, r.ends_at, '[)')
        && tstzrange(p_starts_at, p_ends_at, '[)')
  ) then
    raise exception 'reservation_time_conflict' using errcode = '23P01';
  end if;

  insert into public.table_reservations (
    restaurant_id, table_id, customer_name, phone_e164,
    starts_at, ends_at, notes, created_by
  )
  values (
    v_restaurant_id, p_table_id, trim(p_customer_name), p_phone_e164,
    p_starts_at, p_ends_at, coalesce(p_notes, ''), auth.uid()
  )
  returning id into v_reservation_id;

  return v_reservation_id;
end;
$$;

create or replace function public.cancel_table_reservation(p_reservation_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_restaurant_id uuid;
begin
  select r.restaurant_id into v_restaurant_id
  from public.table_reservations r
  where r.id = p_reservation_id and r.status = 'active'
  for update;

  if v_restaurant_id is null or not private.is_manager(v_restaurant_id) then
    raise exception 'manager_permission_required' using errcode = '42501';
  end if;

  update public.table_reservations
  set status = 'cancelled', updated_at = now()
  where id = p_reservation_id and restaurant_id = v_restaurant_id;

  return found;
end;
$$;

create or replace function public.extend_table_reservation(
  p_reservation_id uuid,
  p_new_ends_at timestamptz
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_restaurant_id uuid;
  v_table_id uuid;
  v_starts_at timestamptz;
begin
  select r.restaurant_id, r.table_id, r.starts_at
  into v_restaurant_id, v_table_id, v_starts_at
  from public.table_reservations r
  where r.id = p_reservation_id and r.status = 'active'
  for update;

  if v_restaurant_id is null or not private.is_manager(v_restaurant_id) then
    raise exception 'manager_permission_required' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_table_id::text, 9));

  if p_new_ends_at <= v_starts_at or p_new_ends_at - v_starts_at > interval '12 hours'
    or exists (
      select 1 from public.table_reservations other
      where other.table_id = v_table_id
        and other.id <> p_reservation_id
        and other.status = 'active'
        and tstzrange(other.starts_at, other.ends_at, '[)')
          && tstzrange(v_starts_at, p_new_ends_at, '[)')
    ) then
    raise exception 'reservation_time_conflict' using errcode = '23P01';
  end if;

  update public.table_reservations
  set ends_at = p_new_ends_at, updated_at = now()
  where id = p_reservation_id;

  return found;
end;
$$;

-- Customers may enter a reserved table only during its 15-minute arrival window.
-- The function reveals no reservation details and records arrival atomically.
create or replace function public.verify_table_reservation_access(
  p_qr_token text,
  p_phone_e164 text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $
declare
  v_reservation_id uuid;
begin
  if p_qr_token is null or p_qr_token !~ '^[a-f0-9]{48}
alter table public.restaurant_business_hours enable row level security;
alter table public.restaurant_special_hours enable row level security;
alter table public.menu_categories enable row level security;
alter table public.menu_items enable row level security;
alter table public.dining_tables enable row level security;
alter table public.table_qr_codes enable row level security;
alter table public.table_reservations enable row level security;

revoke all on public.restaurant_settings, public.restaurant_business_hours,
  public.restaurant_special_hours, public.menu_categories, public.menu_items,
  public.dining_tables, public.table_qr_codes, public.table_reservations
from anon, authenticated;

grant select, update on public.restaurant_settings to authenticated;
grant select, insert, update on public.restaurant_business_hours to authenticated;
grant select, insert, update, delete on public.restaurant_special_hours to authenticated;
grant select, insert, update on public.menu_categories to authenticated;
grant select on public.menu_items to authenticated;
revoke insert, update on public.menu_items from authenticated;
grant insert (
  restaurant_id, category_id, station_id, name, description, price_toman,
  image_url, is_available, availability_schedule, sort_order, deleted_at
) on public.menu_items to authenticated;
grant update (
  category_id, station_id, name, description, price_toman, image_url,
  is_available, availability_schedule, sort_order, deleted_at, updated_at
) on public.menu_items to authenticated;
grant select, update on public.dining_tables to authenticated;
grant select on public.table_qr_codes, public.table_reservations to authenticated;

create policy restaurant_settings_member_read
  on public.restaurant_settings for select to authenticated
  using (private.is_active_member(restaurant_id));

create policy restaurant_settings_manage
  on public.restaurant_settings for update to authenticated
  using (private.has_permission(restaurant_id, 'menu.manage'))
  with check (private.has_permission(restaurant_id, 'menu.manage'));

create policy restaurant_hours_member_read
  on public.restaurant_business_hours for select to authenticated
  using (private.is_active_member(restaurant_id));

create policy restaurant_hours_manage
  on public.restaurant_business_hours for all to authenticated
  using (private.has_permission(restaurant_id, 'tables.manage'))
  with check (private.has_permission(restaurant_id, 'tables.manage'));

create policy restaurant_special_hours_member_read
  on public.restaurant_special_hours for select to authenticated
  using (private.is_active_member(restaurant_id));

create policy restaurant_special_hours_manage
  on public.restaurant_special_hours for all to authenticated
  using (private.has_permission(restaurant_id, 'tables.manage'))
  with check (
    private.has_permission(restaurant_id, 'tables.manage')
    and created_by = (select auth.uid())
  );

create policy menu_categories_member_read
  on public.menu_categories for select to authenticated
  using (private.has_permission(restaurant_id, 'menu.view'));

create policy menu_categories_manage
  on public.menu_categories for all to authenticated
  using (private.has_permission(restaurant_id, 'menu.manage'))
  with check (private.has_permission(restaurant_id, 'menu.manage'));

create policy menu_items_member_read
  on public.menu_items for select to authenticated
  using (private.has_permission(restaurant_id, 'menu.view'));

create policy menu_items_manage
  on public.menu_items for all to authenticated
  using (private.has_permission(restaurant_id, 'menu.manage'))
  with check (private.has_permission(restaurant_id, 'menu.manage'));

create policy dining_tables_member_read
  on public.dining_tables for select to authenticated
  using (private.has_permission(restaurant_id, 'tables.view'));

create policy dining_tables_manage
  on public.dining_tables for update to authenticated
  using (private.has_permission(restaurant_id, 'tables.manage'))
  with check (private.has_permission(restaurant_id, 'tables.manage'));

create policy table_qr_codes_member_read
  on public.table_qr_codes for select to authenticated
  using (private.has_permission(restaurant_id, 'tables.view'));

create policy table_reservations_member_read
  on public.table_reservations for select to authenticated
  using (private.has_permission(restaurant_id, 'reservations.manage'));

revoke all on function public.create_dining_table(text),
  public.set_dining_table_active(uuid, boolean),
  public.reorder_menu_category(uuid, smallint),
  public.reassign_table_qr_code(uuid, uuid),
  public.create_table_reservation(uuid, text, text, timestamptz, timestamptz, text),
  public.cancel_table_reservation(uuid),
  public.extend_table_reservation(uuid, timestamptz)
from public, anon;

grant execute on function public.create_dining_table(text),
  public.set_dining_table_active(uuid, boolean),
  public.reorder_menu_category(uuid, smallint),
  public.reassign_table_qr_code(uuid, uuid),
  public.create_table_reservation(uuid, text, text, timestamptz, timestamptz, text),
  public.cancel_table_reservation(uuid),
  public.extend_table_reservation(uuid, timestamptz)
to authenticated;

-- Every new restaurant gets its settings and weekly schedule from the trigger above.

    or p_phone_e164 is null or p_phone_e164 !~ '^\\+[1-9][0-9]{7,14}
alter table public.restaurant_business_hours enable row level security;
alter table public.restaurant_special_hours enable row level security;
alter table public.menu_categories enable row level security;
alter table public.menu_items enable row level security;
alter table public.dining_tables enable row level security;
alter table public.table_qr_codes enable row level security;
alter table public.table_reservations enable row level security;

revoke all on public.restaurant_settings, public.restaurant_business_hours,
  public.restaurant_special_hours, public.menu_categories, public.menu_items,
  public.dining_tables, public.table_qr_codes, public.table_reservations
from anon, authenticated;

grant select, update on public.restaurant_settings to authenticated;
grant select, insert, update on public.restaurant_business_hours to authenticated;
grant select, insert, update, delete on public.restaurant_special_hours to authenticated;
grant select, insert, update on public.menu_categories to authenticated;
grant select on public.menu_items to authenticated;
revoke insert, update on public.menu_items from authenticated;
grant insert (
  restaurant_id, category_id, station_id, name, description, price_toman,
  image_url, is_available, availability_schedule, sort_order, deleted_at
) on public.menu_items to authenticated;
grant update (
  category_id, station_id, name, description, price_toman, image_url,
  is_available, availability_schedule, sort_order, deleted_at, updated_at
) on public.menu_items to authenticated;
grant select, update on public.dining_tables to authenticated;
grant select on public.table_qr_codes, public.table_reservations to authenticated;

create policy restaurant_settings_member_read
  on public.restaurant_settings for select to authenticated
  using (private.is_active_member(restaurant_id));

create policy restaurant_settings_manage
  on public.restaurant_settings for update to authenticated
  using (private.has_permission(restaurant_id, 'menu.manage'))
  with check (private.has_permission(restaurant_id, 'menu.manage'));

create policy restaurant_hours_member_read
  on public.restaurant_business_hours for select to authenticated
  using (private.is_active_member(restaurant_id));

create policy restaurant_hours_manage
  on public.restaurant_business_hours for all to authenticated
  using (private.has_permission(restaurant_id, 'tables.manage'))
  with check (private.has_permission(restaurant_id, 'tables.manage'));

create policy restaurant_special_hours_member_read
  on public.restaurant_special_hours for select to authenticated
  using (private.is_active_member(restaurant_id));

create policy restaurant_special_hours_manage
  on public.restaurant_special_hours for all to authenticated
  using (private.has_permission(restaurant_id, 'tables.manage'))
  with check (
    private.has_permission(restaurant_id, 'tables.manage')
    and created_by = (select auth.uid())
  );

create policy menu_categories_member_read
  on public.menu_categories for select to authenticated
  using (private.has_permission(restaurant_id, 'menu.view'));

create policy menu_categories_manage
  on public.menu_categories for all to authenticated
  using (private.has_permission(restaurant_id, 'menu.manage'))
  with check (private.has_permission(restaurant_id, 'menu.manage'));

create policy menu_items_member_read
  on public.menu_items for select to authenticated
  using (private.has_permission(restaurant_id, 'menu.view'));

create policy menu_items_manage
  on public.menu_items for all to authenticated
  using (private.has_permission(restaurant_id, 'menu.manage'))
  with check (private.has_permission(restaurant_id, 'menu.manage'));

create policy dining_tables_member_read
  on public.dining_tables for select to authenticated
  using (private.has_permission(restaurant_id, 'tables.view'));

create policy dining_tables_manage
  on public.dining_tables for update to authenticated
  using (private.has_permission(restaurant_id, 'tables.manage'))
  with check (private.has_permission(restaurant_id, 'tables.manage'));

create policy table_qr_codes_member_read
  on public.table_qr_codes for select to authenticated
  using (private.has_permission(restaurant_id, 'tables.view'));

create policy table_reservations_member_read
  on public.table_reservations for select to authenticated
  using (private.has_permission(restaurant_id, 'reservations.manage'));

revoke all on function public.create_dining_table(text),
  public.set_dining_table_active(uuid, boolean),
  public.reorder_menu_category(uuid, smallint),
  public.reassign_table_qr_code(uuid, uuid),
  public.create_table_reservation(uuid, text, text, timestamptz, timestamptz, text),
  public.cancel_table_reservation(uuid),
  public.extend_table_reservation(uuid, timestamptz)
from public, anon;

grant execute on function public.create_dining_table(text),
  public.set_dining_table_active(uuid, boolean),
  public.reorder_menu_category(uuid, smallint),
  public.reassign_table_qr_code(uuid, uuid),
  public.create_table_reservation(uuid, text, text, timestamptz, timestamptz, text),
  public.cancel_table_reservation(uuid),
  public.extend_table_reservation(uuid, timestamptz)
to authenticated;

-- Every new restaurant gets its settings and weekly schedule from the trigger above.
 then
    return false;
  end if;

  select r.id into v_reservation_id
  from public.table_qr_codes q
  join public.dining_tables t
    on t.id = q.table_id and t.restaurant_id = q.restaurant_id
  join public.table_reservations r
    on r.table_id = t.id and r.restaurant_id = t.restaurant_id
  where q.token = p_qr_token
    and q.is_active
    and t.is_active
    and t.deleted_at is null
    and r.status = 'active'
    and r.phone_e164 = p_phone_e164
    and r.arrived_at is null
    and now() >= r.starts_at
    and now() <= r.starts_at + interval '15 minutes'
    and r.ends_at > now()
  order by r.starts_at
  limit 1
  for update of r;

  if v_reservation_id is null then
    return false;
  end if;

  update public.table_reservations
  set arrived_at = now(), updated_at = now()
  where id = v_reservation_id and arrived_at is null;

  return found;
end;
$;

revoke all on function public.verify_table_reservation_access(text, text)
  from public, anon, authenticated;
grant execute on function public.verify_table_reservation_access(text, text)
  to anon, authenticated;

alter table public.restaurant_settings enable row level security;
alter table public.restaurant_business_hours enable row level security;
alter table public.restaurant_special_hours enable row level security;
alter table public.menu_categories enable row level security;
alter table public.menu_items enable row level security;
alter table public.dining_tables enable row level security;
alter table public.table_qr_codes enable row level security;
alter table public.table_reservations enable row level security;

revoke all on public.restaurant_settings, public.restaurant_business_hours,
  public.restaurant_special_hours, public.menu_categories, public.menu_items,
  public.dining_tables, public.table_qr_codes, public.table_reservations
from anon, authenticated;

grant select, update on public.restaurant_settings to authenticated;
grant select, insert, update on public.restaurant_business_hours to authenticated;
grant select, insert, update, delete on public.restaurant_special_hours to authenticated;
grant select, insert, update on public.menu_categories to authenticated;
grant select on public.menu_items to authenticated;
revoke insert, update on public.menu_items from authenticated;
grant insert (
  restaurant_id, category_id, station_id, name, description, price_toman,
  image_url, is_available, availability_schedule, sort_order, deleted_at
) on public.menu_items to authenticated;
grant update (
  category_id, station_id, name, description, price_toman, image_url,
  is_available, availability_schedule, sort_order, deleted_at, updated_at
) on public.menu_items to authenticated;
grant select, update on public.dining_tables to authenticated;
grant select on public.table_qr_codes, public.table_reservations to authenticated;

create policy restaurant_settings_member_read
  on public.restaurant_settings for select to authenticated
  using (private.is_active_member(restaurant_id));

create policy restaurant_settings_manage
  on public.restaurant_settings for update to authenticated
  using (private.has_permission(restaurant_id, 'menu.manage'))
  with check (private.has_permission(restaurant_id, 'menu.manage'));

create policy restaurant_hours_member_read
  on public.restaurant_business_hours for select to authenticated
  using (private.is_active_member(restaurant_id));

create policy restaurant_hours_manage
  on public.restaurant_business_hours for all to authenticated
  using (private.has_permission(restaurant_id, 'tables.manage'))
  with check (private.has_permission(restaurant_id, 'tables.manage'));

create policy restaurant_special_hours_member_read
  on public.restaurant_special_hours for select to authenticated
  using (private.is_active_member(restaurant_id));

create policy restaurant_special_hours_manage
  on public.restaurant_special_hours for all to authenticated
  using (private.has_permission(restaurant_id, 'tables.manage'))
  with check (
    private.has_permission(restaurant_id, 'tables.manage')
    and created_by = (select auth.uid())
  );

create policy menu_categories_member_read
  on public.menu_categories for select to authenticated
  using (private.has_permission(restaurant_id, 'menu.view'));

create policy menu_categories_manage
  on public.menu_categories for all to authenticated
  using (private.has_permission(restaurant_id, 'menu.manage'))
  with check (private.has_permission(restaurant_id, 'menu.manage'));

create policy menu_items_member_read
  on public.menu_items for select to authenticated
  using (private.has_permission(restaurant_id, 'menu.view'));

create policy menu_items_manage
  on public.menu_items for all to authenticated
  using (private.has_permission(restaurant_id, 'menu.manage'))
  with check (private.has_permission(restaurant_id, 'menu.manage'));

create policy dining_tables_member_read
  on public.dining_tables for select to authenticated
  using (private.has_permission(restaurant_id, 'tables.view'));

create policy dining_tables_manage
  on public.dining_tables for update to authenticated
  using (private.has_permission(restaurant_id, 'tables.manage'))
  with check (private.has_permission(restaurant_id, 'tables.manage'));

create policy table_qr_codes_member_read
  on public.table_qr_codes for select to authenticated
  using (private.has_permission(restaurant_id, 'tables.view'));

create policy table_reservations_member_read
  on public.table_reservations for select to authenticated
  using (private.has_permission(restaurant_id, 'reservations.manage'));

revoke all on function public.create_dining_table(text),
  public.set_dining_table_active(uuid, boolean),
  public.reorder_menu_category(uuid, smallint),
  public.reassign_table_qr_code(uuid, uuid),
  public.create_table_reservation(uuid, text, text, timestamptz, timestamptz, text),
  public.cancel_table_reservation(uuid),
  public.extend_table_reservation(uuid, timestamptz)
from public, anon;

grant execute on function public.create_dining_table(text),
  public.set_dining_table_active(uuid, boolean),
  public.reorder_menu_category(uuid, smallint),
  public.reassign_table_qr_code(uuid, uuid),
  public.create_table_reservation(uuid, text, text, timestamptz, timestamptz, text),
  public.cancel_table_reservation(uuid),
  public.extend_table_reservation(uuid, timestamptz)
to authenticated;

-- Every new restaurant gets its settings and weekly schedule from the trigger above.
