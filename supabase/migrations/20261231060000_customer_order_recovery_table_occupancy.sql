-- Stage 6: secure cross-device customer order recovery and derived table occupancy.
-- Customer OTP challenges are service-role only. No raw OTP or access token is stored.
-- Table release is calculated from order/reservation timestamps and restaurant settings,
-- so it does not depend on a background worker or an in-memory timer.

create table public.customer_order_recovery_challenges (
  id uuid primary key,
  phone_e164 text not null check (phone_e164 ~ '^\\+[1-9][0-9]{7,14}$'),
  phone_hash text not null check (phone_hash ~ '^[a-f0-9]{64}$'),
  code_hash text not null check (code_hash ~ '^[a-f0-9]{64}$'),
  source_hash text not null check (source_hash ~ '^[a-f0-9]{64}$'),
  attempt_count smallint not null default 0 check (attempt_count between 0 and 5),
  expires_at timestamptz not null default (now() + interval '5 minutes'),
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create index customer_order_recovery_phone_rate_idx
  on public.customer_order_recovery_challenges (phone_hash, created_at desc);

create index customer_order_recovery_source_rate_idx
  on public.customer_order_recovery_challenges (source_hash, created_at desc);

alter table public.customer_order_recovery_challenges enable row level security;
revoke all on public.customer_order_recovery_challenges from public, anon, authenticated;

create or replace function public.create_customer_order_recovery_challenge(
  p_challenge_id uuid,
  p_phone_e164 text,
  p_phone_hash text,
  p_code_hash text,
  p_source_hash text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $create_recovery$
declare
  v_phone_count integer;
  v_source_count integer;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;

  if p_challenge_id is null
    or p_phone_e164 is null or p_phone_e164 !~ '^\\+[1-9][0-9]{7,14}$'
    or p_phone_hash is null or p_phone_hash !~ '^[a-f0-9]{64}$'
    or p_code_hash is null or p_code_hash !~ '^[a-f0-9]{64}$'
    or p_source_hash is null or p_source_hash !~ '^[a-f0-9]{64}$' then
    raise exception 'invalid_recovery_challenge' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('customer-recovery-phone:' || p_phone_hash, 73));
  perform pg_advisory_xact_lock(hashtextextended('customer-recovery-source:' || p_source_hash, 79));

  delete from public.customer_order_recovery_challenges c
  where c.created_at < now() - interval '1 day';

  select count(*)::integer into v_phone_count
  from public.customer_order_recovery_challenges c
  where c.phone_hash = p_phone_hash
    and c.created_at > now() - interval '1 hour';

  select count(*)::integer into v_source_count
  from public.customer_order_recovery_challenges c
  where c.source_hash = p_source_hash
    and c.created_at > now() - interval '1 hour';

  if v_phone_count >= 3 or v_source_count >= 10 then
    return null;
  end if;

  insert into public.customer_order_recovery_challenges (
    id, phone_e164, phone_hash, code_hash, source_hash, expires_at
  )
  values (
    p_challenge_id, p_phone_e164, p_phone_hash, p_code_hash, p_source_hash,
    now() + interval '5 minutes'
  );

  return p_challenge_id;
end;
$create_recovery$;

create or replace function public.verify_customer_order_recovery_challenge(
  p_challenge_id uuid,
  p_code_hash text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $verify_recovery$
declare
  v_challenge public.customer_order_recovery_challenges%rowtype;
  v_record record;
  v_access_token text;
  v_orders jsonb := '[]'::jsonb;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;

  if p_challenge_id is null or p_code_hash is null
    or p_code_hash !~ '^[a-f0-9]{64}$' then
    return jsonb_build_object('valid', false);
  end if;

  select * into v_challenge
  from public.customer_order_recovery_challenges c
  where c.id = p_challenge_id
  for update;

  if not found
    or v_challenge.consumed_at is not null
    or v_challenge.expires_at <= now()
    or v_challenge.attempt_count >= 5 then
    return jsonb_build_object('valid', false);
  end if;

  if v_challenge.code_hash <> p_code_hash then
    update public.customer_order_recovery_challenges
    set attempt_count = least(attempt_count + 1, 5)
    where id = p_challenge_id;
    return jsonb_build_object('valid', false);
  end if;

  update public.customer_order_recovery_challenges
  set consumed_at = now()
  where id = p_challenge_id;

  -- Re-issue private order tokens only after successful phone verification.
  -- Rotating hashes revokes tokens previously stored on other browsers.
  for v_record in
    select
      o.id,
      o.order_number,
      o.local_order_date,
      o.status,
      o.total_toman,
      o.created_at,
      t.label as table_label,
      r.name as restaurant_name,
      r.slug as restaurant_slug
    from public.orders o
    join public.dining_tables t
      on t.id = o.table_id and t.restaurant_id = o.restaurant_id
    join public.restaurants r
      on r.id = o.restaurant_id
    where o.customer_phone_e164 = v_challenge.phone_e164
      and o.created_at >= now() - interval '90 days'
    order by o.created_at desc, o.id desc
    limit 50
    for update of o
  loop
    v_access_token := encode(extensions.gen_random_bytes(32), 'hex');

    update public.orders o
    set customer_access_token_hash =
      encode(extensions.digest(v_access_token, 'sha256'), 'hex'),
      updated_at = now()
    where o.id = v_record.id;

    v_orders := v_orders || jsonb_build_array(jsonb_build_object(
      'order_id', v_record.id,
      'order_number', v_record.order_number,
      'local_order_date', v_record.local_order_date,
      'status', v_record.status,
      'total_toman', v_record.total_toman,
      'created_at', v_record.created_at,
      'table_label', v_record.table_label,
      'restaurant_name', v_record.restaurant_name,
      'restaurant_slug', v_record.restaurant_slug,
      'access_token', v_access_token
    ));
  end loop;

  return jsonb_build_object('valid', true, 'orders', v_orders);
end;
$verify_recovery$;

revoke all on function public.create_customer_order_recovery_challenge(uuid, text, text, text, text),
  public.verify_customer_order_recovery_challenge(uuid, text)
from public, anon, authenticated;

grant execute on function public.create_customer_order_recovery_challenge(uuid, text, text, text, text),
  public.verify_customer_order_recovery_challenge(uuid, text)
to service_role;

-- The status is derived at read time. This makes the release deadline authoritative
-- even when no manager page is open and avoids dependence on pg_cron availability.
create or replace function public.list_dining_table_occupancy()
returns table (
  table_id uuid,
  occupancy_status text,
  active_orders_count integer,
  release_at timestamptz,
  reservation_active boolean,
  reservation_arrived boolean
)
language plpgsql
security definer
set search_path = ''
as $table_occupancy$
declare
  v_restaurant_id uuid;
begin
  select rm.restaurant_id into v_restaurant_id
  from public.restaurant_members rm
  where rm.user_id = auth.uid()
    and rm.status = 'active'
    and rm.role in ('manager', 'cashier')
  limit 1;

  if v_restaurant_id is null
    or not private.has_permission(v_restaurant_id, 'tables.manage') then
    raise exception 'table_management_permission_required' using errcode = '42501';
  end if;

  return query
  select
    t.id as table_id,
    case
      when coalesce(active_orders.active_count, 0) > 0
        or coalesce(reservations.has_arrived, false) then 'occupied'
      when coalesce(reservations.has_active, false) then 'reserved'
      when delivered.release_deadline > now() then 'cooling'
      else 'available'
    end as occupancy_status,
    coalesce(active_orders.active_count, 0)::integer as active_orders_count,
    case
      when coalesce(active_orders.active_count, 0) > 0
        or coalesce(reservations.has_active, false) then null
      else delivered.release_deadline
    end as release_at,
    coalesce(reservations.has_active, false) as reservation_active,
    coalesce(reservations.has_arrived, false) as reservation_arrived
  from public.dining_tables t
  join public.restaurant_settings settings
    on settings.restaurant_id = t.restaurant_id
  left join lateral (
    select count(*)::integer as active_count
    from public.orders o
    where o.restaurant_id = t.restaurant_id
      and o.table_id = t.id
      and o.status in ('registered', 'confirmed', 'preparing')
  ) active_orders on true
  left join lateral (
    select
      coalesce(bool_or(
        tr.ends_at > now()
        and (tr.arrived_at is not null or tr.starts_at + interval '15 minutes' > now())
      ), false) as has_active,
      coalesce(bool_or(tr.ends_at > now() and tr.arrived_at is not null), false) as has_arrived
    from public.table_reservations tr
    where tr.restaurant_id = t.restaurant_id
      and tr.table_id = t.id
      and tr.status = 'active'
  ) reservations on true
  left join lateral (
    select
      max(o.delivered_at)
        + (settings.table_release_minutes * interval '1 minute') as release_deadline
    from public.orders o
    where o.restaurant_id = t.restaurant_id
      and o.table_id = t.id
      and o.status = 'delivered'
      and o.delivered_at is not null
  ) delivered on true
  where t.restaurant_id = v_restaurant_id
    and t.deleted_at is null
  order by t.sort_order, t.created_at;
end;
$table_occupancy$;

revoke all on function public.list_dining_table_occupancy() from public, anon, authenticated;
grant execute on function public.list_dining_table_occupancy() to authenticated;


-- Include restaurant identity in the private customer receipt response.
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
  v_restaurant_name text;
  v_restaurant_slug text;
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

  select t.label, r.name, r.slug
  into v_table_label, v_restaurant_name, v_restaurant_slug
  from public.dining_tables t
  join public.restaurants r on r.id = t.restaurant_id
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
    'restaurant_name', v_restaurant_name,
    'restaurant_slug', v_restaurant_slug,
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

-- Batch lookup keeps same-browser history to one client/server request while preserving
-- the same per-order 256-bit bearer-token check used by the tracking page.
create or replace function public.get_customer_order_history(p_entries jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $customer_history$
declare
  v_entry jsonb;
  v_order jsonb;
  v_result jsonb := '[]'::jsonb;
  v_count integer;
begin
  if p_entries is null or jsonb_typeof(p_entries) <> 'array' then
    raise exception 'invalid_customer_order_history' using errcode = '22023';
  end if;

  v_count := jsonb_array_length(p_entries);
  if v_count > 50 then
    raise exception 'customer_order_history_limit_exceeded' using errcode = '22023';
  end if;

  for v_entry in
    select value from jsonb_array_elements(p_entries)
  loop
    if jsonb_typeof(v_entry) <> 'object'
      or coalesce(v_entry ->> 'order_id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      or coalesce(v_entry ->> 'customer_access_token', '') !~ '^[a-f0-9]{64}$' then
      continue;
    end if;

    v_order := public.get_customer_order(
      (v_entry ->> 'order_id')::uuid,
      v_entry ->> 'customer_access_token'
    );

    if v_order is not null then
      v_result := v_result || jsonb_build_array(v_order);
    end if;
  end loop;

  return v_result;
end;
$customer_history$;

revoke all on function public.get_customer_order_history(jsonb) from public, anon, authenticated;
grant execute on function public.get_customer_order_history(jsonb) to anon, authenticated, service_role;
