-- Foodly Stage 4: subscription lifecycle, payments, coupons and paid registration.
-- Monetary amounts are stored canonically in Toman; ZarinPal receives Rial.

create type public.subscription_payment_status as enum (
  'created',
  'gateway_pending',
  'verified',
  'failed',
  'review_required',
  'refund_approved',
  'refunded'
);

create type public.subscription_status as enum (
  'active',
  'revoked',
  'refunded'
);

create type public.coupon_discount_type as enum (
  'percent',
  'fixed_toman'
);

create type public.coupon_redemption_status as enum (
  'reserved',
  'applied',
  'released'
);

create type public.subscription_refund_status as enum (
  'pending',
  'approved',
  'denied',
  'completed'
);

create table public.subscription_plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z0-9-]{2,32}$'),
  title text not null check (char_length(trim(title)) between 2 and 80),
  duration_months smallint not null check (duration_months in (1, 3, 6)),
  price_toman bigint not null check (price_toman > 0),
  discount_percent smallint not null default 0
    check (discount_percent between 0 and 100),
  is_active boolean not null default true,
  sort_order smallint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.subscription_plans
  (code, title, duration_months, price_toman, discount_percent, sort_order)
values
  ('monthly', 'اشتراک یک‌ماهه', 1, 300000, 0, 1),
  ('quarterly', 'اشتراک سه‌ماهه', 3, 900000, 0, 2),
  ('half-yearly', 'اشتراک شش‌ماهه', 6, 1800000, 0, 3);

create table public.subscription_coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique
    check (code = upper(code) and code ~ '^[A-Z0-9-]{4,32}$'),
  title text not null check (char_length(trim(title)) between 2 and 100),
  discount_type public.coupon_discount_type not null,
  discount_value bigint not null check (discount_value > 0),
  eligible_months smallint[] not null default array[1, 3, 6]::smallint[]
    check (
      cardinality(eligible_months) between 1 and 3
      and eligible_months <@ array[1, 3, 6]::smallint[]
    ),
  usage_limit integer check (usage_limit is null or usage_limit > 0),
  starts_at timestamptz,
  expires_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint subscription_coupon_date_check
    check (expires_at is null or starts_at is null or expires_at > starts_at),
  constraint subscription_coupon_percent_check
    check (discount_type <> 'percent' or discount_value between 1 and 100)
);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null unique references auth.users(id) on delete restrict,
  restaurant_id uuid unique references public.restaurants(id) on delete restrict,
  status public.subscription_status not null default 'active',
  starts_at timestamptz not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (expires_at > starts_at)
);

create table public.subscription_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  plan_id uuid not null references public.subscription_plans(id) on delete restrict,
  subscription_id uuid references public.subscriptions(id) on delete restrict,
  plan_code_snapshot text not null,
  plan_title_snapshot text not null,
  duration_months smallint not null check (duration_months in (1, 3, 6)),
  base_amount_toman bigint not null check (base_amount_toman > 0),
  plan_discount_toman bigint not null default 0 check (plan_discount_toman >= 0),
  coupon_discount_toman bigint not null default 0 check (coupon_discount_toman >= 0),
  payable_amount_toman bigint not null check (payable_amount_toman > 0),
  amount_rial bigint not null check (amount_rial = payable_amount_toman * 10),
  coupon_id uuid references public.subscription_coupons(id) on delete set null,
  coupon_code_snapshot text,
  status public.subscription_payment_status not null default 'created',
  authority text unique,
  gateway_code integer,
  ref_id text,
  term_starts_at timestamptz,
  term_ends_at timestamptz,
  registration_grant_hash text
    check (registration_grant_hash is null or registration_grant_hash ~ '^[a-f0-9]{64}$'),
  registration_grant_expires_at timestamptz,
  registration_completed_at timestamptz,
  created_at timestamptz not null default now(),
  gateway_requested_at timestamptz,
  paid_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint subscription_payment_discount_check
    check (plan_discount_toman + coupon_discount_toman < base_amount_toman),
  constraint subscription_payment_ref_check
    check (ref_id is null or ref_id ~ '^[0-9]{1,32}$')
);

create index subscription_payments_user_created_idx
  on public.subscription_payments (user_id, created_at desc);

create index subscription_payments_pending_idx
  on public.subscription_payments (created_at)
  where status in ('created', 'gateway_pending', 'review_required');

create table public.subscription_coupon_redemptions (
  id uuid primary key default gen_random_uuid(),
  coupon_id uuid not null references public.subscription_coupons(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete restrict,
  payment_id uuid unique references public.subscription_payments(id) on delete set null,
  status public.coupon_redemption_status not null default 'reserved',
  reserved_until timestamptz,
  applied_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (coupon_id, user_id)
);

create index subscription_coupon_redemptions_coupon_status_idx
  on public.subscription_coupon_redemptions (coupon_id, status);

create table public.subscription_invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_number text not null unique,
  user_id uuid not null references auth.users(id) on delete restrict,
  subscription_id uuid not null references public.subscriptions(id) on delete restrict,
  payment_id uuid not null unique references public.subscription_payments(id) on delete restrict,
  duration_months smallint not null check (duration_months in (1, 3, 6)),
  base_amount_toman bigint not null check (base_amount_toman > 0),
  discount_amount_toman bigint not null check (discount_amount_toman >= 0),
  payable_amount_toman bigint not null check (payable_amount_toman > 0),
  ref_id text not null check (ref_id ~ '^[0-9]{1,32}$'),
  issued_at timestamptz not null default now()
);

create index subscription_invoices_user_issued_idx
  on public.subscription_invoices (user_id, issued_at desc);

create table public.subscription_refund_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  subscription_id uuid not null references public.subscriptions(id) on delete restrict,
  payment_id uuid not null unique references public.subscription_payments(id) on delete restrict,
  amount_toman bigint not null check (amount_toman > 0),
  reason text not null check (char_length(trim(reason)) between 10 and 1000),
  status public.subscription_refund_status not null default 'pending',
  review_note text check (review_note is null or char_length(review_note) <= 1000),
  reviewed_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  completed_at timestamptz
);

alter table public.subscription_plans enable row level security;
alter table public.subscription_coupons enable row level security;
alter table public.subscriptions enable row level security;
alter table public.subscription_payments enable row level security;
alter table public.subscription_coupon_redemptions enable row level security;
alter table public.subscription_invoices enable row level security;
alter table public.subscription_refund_requests enable row level security;

revoke all on public.subscription_plans from public, anon, authenticated;
revoke all on public.subscription_coupons from public, anon, authenticated;
revoke all on public.subscriptions from public, anon, authenticated;
revoke all on public.subscription_payments from public, anon, authenticated;
revoke all on public.subscription_coupon_redemptions from public, anon, authenticated;
revoke all on public.subscription_invoices from public, anon, authenticated;
revoke all on public.subscription_refund_requests from public, anon, authenticated;

grant select on public.subscription_plans to anon, authenticated;
grant select on public.subscriptions to authenticated;
grant select on public.subscription_invoices to authenticated;
grant select on public.subscription_refund_requests to authenticated;

create policy subscription_plans_public_read
  on public.subscription_plans for select to anon, authenticated
  using (is_active);

create policy subscriptions_owner_read
  on public.subscriptions for select to authenticated
  using (
    owner_user_id = (select auth.uid())
    and private.current_session_is_active()
  );

create policy subscription_invoices_owner_read
  on public.subscription_invoices for select to authenticated
  using (
    user_id = (select auth.uid())
    and private.current_session_is_active()
  );

create policy subscription_refund_requests_owner_read
  on public.subscription_refund_requests for select to authenticated
  using (
    user_id = (select auth.uid())
    and private.current_session_is_active()
  );

-- Subscription expiry is enforced in PostgreSQL, not only in dashboard UI.
-- Managers retain access to their own subscription and invoices, but not to
-- restaurant operations after the subscription expires.
create or replace function private.is_active_member(p_restaurant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.restaurant_members rm
    join public.profiles p on p.id = rm.user_id
    join public.restaurants r on r.id = rm.restaurant_id
    join public.subscriptions s
      on s.owner_user_id = r.owner_user_id
      and s.restaurant_id = r.id
    where rm.restaurant_id = p_restaurant_id
      and rm.user_id = (select auth.uid())
      and rm.status = 'active'
      and p.account_status = 'active'
      and r.status = 'active'
      and s.status = 'active'
      and s.expires_at > now()
      and private.current_session_is_active()
  );
$$;

create or replace function private.has_role(
  p_restaurant_id uuid,
  p_role public.member_role
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.restaurant_members rm
    join public.profiles p on p.id = rm.user_id
    join public.restaurants r on r.id = rm.restaurant_id
    join public.subscriptions s
      on s.owner_user_id = r.owner_user_id
      and s.restaurant_id = r.id
    where rm.restaurant_id = p_restaurant_id
      and rm.user_id = (select auth.uid())
      and rm.role = p_role
      and rm.status = 'active'
      and p.account_status = 'active'
      and r.status = 'active'
      and s.status = 'active'
      and s.expires_at > now()
      and private.current_session_is_active()
  );
$$;

create or replace function private.has_permission(
  p_restaurant_id uuid,
  p_permission_key text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.restaurant_members rm
    join public.profiles p on p.id = rm.user_id
    join public.restaurants r on r.id = rm.restaurant_id
    join public.subscriptions s
      on s.owner_user_id = r.owner_user_id
      and s.restaurant_id = r.id
    left join public.member_permission_overrides mpo
      on mpo.restaurant_id = rm.restaurant_id
      and mpo.user_id = rm.user_id
      and mpo.permission_key = p_permission_key
    where rm.restaurant_id = p_restaurant_id
      and rm.user_id = (select auth.uid())
      and rm.status = 'active'
      and p.account_status = 'active'
      and r.status = 'active'
      and s.status = 'active'
      and s.expires_at > now()
      and private.current_session_is_active()
      and coalesce(
        mpo.allowed,
        private.role_default_permission(rm.role, p_permission_key)
      )
  );
$$;

create or replace function private.is_assigned_station(
  p_restaurant_id uuid,
  p_station_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.restaurant_members rm
    join public.profiles p on p.id = rm.user_id
    join public.restaurants r on r.id = rm.restaurant_id
    join public.subscriptions s
      on s.owner_user_id = r.owner_user_id
      and s.restaurant_id = r.id
    where rm.restaurant_id = p_restaurant_id
      and rm.user_id = (select auth.uid())
      and rm.role = 'station'
      and rm.status = 'active'
      and rm.station_id = p_station_id
      and p.account_status = 'active'
      and r.status = 'active'
      and s.status = 'active'
      and s.expires_at > now()
      and private.current_session_is_active()
  );
$$;

-- An old service-role-only provisioning RPC is retained for compatibility,
-- but can no longer create a restaurant without a one-time registration grant.
create or replace function public.provision_restaurant_for_paid_manager(
  p_owner_user_id uuid,
  p_name text,
  p_slug text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.role() <> 'service_role' then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  raise exception 'registration_grant_required' using errcode = '42501';
end;
$$;

create or replace function public.create_subscription_payment_intent(
  p_user_id uuid,
  p_plan_code text,
  p_coupon_code text default null
)
returns table (
  payment_id uuid,
  amount_toman bigint,
  amount_rial bigint,
  duration_months smallint,
  payment_description text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plan public.subscription_plans%rowtype;
  v_coupon public.subscription_coupons%rowtype;
  v_existing_redemption public.subscription_coupon_redemptions%rowtype;
  v_payment_id uuid;
  v_coupon_code text;
  v_plan_discount bigint;
  v_after_plan_discount bigint;
  v_coupon_discount bigint := 0;
  v_payable bigint;
  v_amount_rial bigint;
  v_day_start timestamptz;
  v_day_end timestamptz;
  v_attempt_count integer;
  v_used_count integer;
begin
  if auth.role() <> 'service_role' then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  if p_user_id is null or nullif(trim(p_plan_code), '') is null then
    raise exception 'invalid_payment_input' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id = p_user_id
      and p.account_status = 'active'
      and p.phone_verified_at is not null
  ) then
    raise exception 'verified_active_account_required' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));

  v_day_start :=
    ((now() at time zone 'Asia/Tehran')::date::timestamp)
    at time zone 'Asia/Tehran';
  v_day_end := v_day_start + interval '1 day';

  select count(*)::integer into v_attempt_count
  from public.subscription_payments sp
  where sp.user_id = p_user_id
    and sp.created_at >= v_day_start
    and sp.created_at < v_day_end;

  if v_attempt_count >= 5 then
    raise exception 'daily_payment_attempt_limit_reached' using errcode = '23514';
  end if;

  select * into v_plan
  from public.subscription_plans sp
  where sp.code = lower(trim(p_plan_code))
    and sp.is_active
  for share;

  if not found then
    raise exception 'subscription_plan_unavailable' using errcode = '22023';
  end if;

  v_plan_discount :=
    floor((v_plan.price_toman::numeric * v_plan.discount_percent::numeric) / 100)::bigint;
  v_after_plan_discount := v_plan.price_toman - v_plan_discount;

  v_coupon_code := nullif(upper(trim(coalesce(p_coupon_code, ''))), '');

  if v_coupon_code is not null then
    select * into v_coupon
    from public.subscription_coupons sc
    where sc.code = v_coupon_code
    for update;

    if not found
      or not v_coupon.is_active
      or (v_coupon.starts_at is not null and v_coupon.starts_at > now())
      or (v_coupon.expires_at is not null and v_coupon.expires_at <= now())
      or not (v_plan.duration_months = any(v_coupon.eligible_months)) then
      raise exception 'coupon_invalid_or_unavailable' using errcode = '22023';
    end if;

    select count(*)::integer into v_used_count
    from public.subscription_coupon_redemptions scr
    where scr.coupon_id = v_coupon.id
      and (
        scr.status = 'applied'
        or (scr.status = 'reserved' and scr.reserved_until > now())
      );

    if v_coupon.usage_limit is not null and v_used_count >= v_coupon.usage_limit then
      raise exception 'coupon_usage_limit_reached' using errcode = '23514';
    end if;

    if exists (
      select 1
      from public.subscription_coupon_redemptions scr
      where scr.coupon_id = v_coupon.id
        and scr.user_id = p_user_id
        and (
          scr.status = 'applied'
          or (scr.status = 'reserved' and scr.reserved_until > now())
        )
    ) then
      raise exception 'coupon_already_used_or_reserved' using errcode = '23505';
    end if;

    if v_coupon.discount_type = 'percent' then
      v_coupon_discount :=
        floor((v_after_plan_discount::numeric * v_coupon.discount_value::numeric) / 100)::bigint;
    else
      v_coupon_discount := least(v_after_plan_discount, v_coupon.discount_value);
    end if;
  end if;

  v_payable := v_after_plan_discount - v_coupon_discount;

  if v_payable <= 0 then
    raise exception 'invalid_payable_amount' using errcode = '23514';
  end if;

  v_amount_rial := v_payable * 10;

  insert into public.subscription_payments (
    user_id,
    plan_id,
    plan_code_snapshot,
    plan_title_snapshot,
    duration_months,
    base_amount_toman,
    plan_discount_toman,
    coupon_discount_toman,
    payable_amount_toman,
    amount_rial,
    coupon_id,
    coupon_code_snapshot
  )
  values (
    p_user_id,
    v_plan.id,
    v_plan.code,
    v_plan.title,
    v_plan.duration_months,
    v_plan.price_toman,
    v_plan_discount,
    v_coupon_discount,
    v_payable,
    v_amount_rial,
    v_coupon.id,
    v_coupon_code
  )
  returning id into v_payment_id;

  if v_coupon.id is not null then
    select * into v_existing_redemption
    from public.subscription_coupon_redemptions scr
    where scr.coupon_id = v_coupon.id
      and scr.user_id = p_user_id
    for update;

    if found then
      if v_existing_redemption.status = 'applied'
        or (
          v_existing_redemption.status = 'reserved'
          and v_existing_redemption.reserved_until > now()
        ) then
        raise exception 'coupon_already_used_or_reserved' using errcode = '23505';
      end if;

      update public.subscription_coupon_redemptions
      set payment_id = v_payment_id,
          status = 'reserved',
          reserved_until = now() + interval '30 minutes',
          applied_at = null,
          updated_at = now()
      where id = v_existing_redemption.id;
    else
      insert into public.subscription_coupon_redemptions (
        coupon_id, user_id, payment_id, status, reserved_until
      )
      values (
        v_coupon.id, p_user_id, v_payment_id, 'reserved', now() + interval '30 minutes'
      );
    end if;
  end if;

  return query
  select
    v_payment_id,
    v_payable,
    v_amount_rial,
    v_plan.duration_months,
    'اشتراک Foodly - ' || v_plan.duration_months::text || ' ماه';
end;
$$;

create or replace function public.set_subscription_payment_authority(
  p_user_id uuid,
  p_payment_id uuid,
  p_authority text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.role() <> 'service_role' then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  if p_authority is null or p_authority !~ '^[A-Za-z0-9_-]{8,64}$' then
    raise exception 'invalid_gateway_authority' using errcode = '22023';
  end if;

  update public.subscription_payments
  set authority = p_authority,
      status = 'gateway_pending',
      gateway_requested_at = now(),
      updated_at = now()
  where id = p_payment_id
    and user_id = p_user_id
    and status = 'created';

  return found;
end;
$$;

create or replace function public.mark_subscription_payment_failed(
  p_payment_id uuid,
  p_authority text,
  p_gateway_code integer default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
begin
  if auth.role() <> 'service_role' then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  update public.subscription_payments
  set status = 'failed',
      gateway_code = p_gateway_code,
      updated_at = now()
  where id = p_payment_id
    and authority = p_authority
    and status in ('created', 'gateway_pending');

  if not found then
    return false;
  end if;

  select user_id into v_user_id
  from public.subscription_payments
  where id = p_payment_id;

  update public.subscription_coupon_redemptions
  set status = 'released',
      reserved_until = null,
      updated_at = now()
  where payment_id = p_payment_id
    and status = 'reserved';

  return true;
end;
$$;

create or replace function public.mark_subscription_payment_review_required(
  p_payment_id uuid,
  p_authority text,
  p_gateway_code integer default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.role() <> 'service_role' then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  update public.subscription_payments
  set status = 'review_required',
      gateway_code = p_gateway_code,
      updated_at = now()
  where id = p_payment_id
    and authority = p_authority
    and status in ('created', 'gateway_pending', 'review_required');

  return found;
end;
$$;

create or replace function public.complete_subscription_payment(
  p_payment_id uuid,
  p_authority text,
  p_gateway_code integer,
  p_ref_id text
)
returns table (
  subscription_id uuid,
  term_starts_at timestamptz,
  term_ends_at timestamptz,
  needs_registration boolean,
  invoice_id uuid
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payment public.subscription_payments%rowtype;
  v_subscription public.subscriptions%rowtype;
  v_start timestamptz;
  v_end timestamptz;
  v_invoice_id uuid;
  v_invoice_number text;
begin
  if auth.role() <> 'service_role' then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  if p_gateway_code is null or p_gateway_code not in (100, 101)
    or nullif(trim(p_ref_id), '') is null
    or trim(p_ref_id) !~ '^[0-9]{1,32}$' then
    raise exception 'gateway_verification_not_successful' using errcode = '22023';
  end if;

  select * into v_payment
  from public.subscription_payments sp
  where sp.id = p_payment_id
    and sp.authority = p_authority
  for update;

  if not found then
    raise exception 'payment_not_found' using errcode = 'P0002';
  end if;

  if v_payment.status = 'verified' then
    select * into v_subscription
    from public.subscriptions s
    where s.id = v_payment.subscription_id;

    select si.id into v_invoice_id
    from public.subscription_invoices si
    where si.payment_id = v_payment.id;

    return query
    select
      v_subscription.id,
      v_payment.term_starts_at,
      v_payment.term_ends_at,
      v_subscription.restaurant_id is null
        and v_payment.registration_completed_at is null,
      v_invoice_id;
    return;
  end if;

  if v_payment.status not in ('gateway_pending', 'review_required') then
    raise exception 'payment_not_ready_for_verification' using errcode = '23514';
  end if;

  select * into v_subscription
  from public.subscriptions s
  where s.owner_user_id = v_payment.user_id
  for update;

  if found then
    if v_subscription.status = 'active' and v_subscription.expires_at > now() then
      v_start := v_subscription.expires_at;
    else
      v_start := now();
    end if;

    v_end := v_start + make_interval(months => v_payment.duration_months);

    update public.subscriptions
    set starts_at = case
          when status = 'active' and expires_at > now() then starts_at
          else v_start
        end,
        expires_at = v_end,
        status = 'active',
        updated_at = now()
    where id = v_subscription.id
    returning * into v_subscription;
  else
    v_start := now();
    v_end := v_start + make_interval(months => v_payment.duration_months);

    insert into public.subscriptions (
      owner_user_id, status, starts_at, expires_at
    )
    values (
      v_payment.user_id, 'active', v_start, v_end
    )
    returning * into v_subscription;
  end if;

  if v_payment.coupon_id is not null then
    update public.subscription_coupon_redemptions
    set status = 'applied',
        reserved_until = null,
        applied_at = now(),
        updated_at = now()
    where payment_id = v_payment.id
      and status = 'reserved';

    if not found then
      raise exception 'coupon_reservation_missing' using errcode = '23514';
    end if;
  end if;

  update public.subscription_payments
  set subscription_id = v_subscription.id,
      status = 'verified',
      gateway_code = p_gateway_code,
      ref_id = trim(p_ref_id),
      term_starts_at = v_start,
      term_ends_at = v_end,
      paid_at = now(),
      updated_at = now()
  where id = v_payment.id;

  v_invoice_number :=
    'FOD-' ||
    to_char(now() at time zone 'Asia/Tehran', 'YYYYMMDD') ||
    '-' ||
    upper(left(replace(v_payment.id::text, '-', ''), 8));

  insert into public.subscription_invoices (
    invoice_number,
    user_id,
    subscription_id,
    payment_id,
    duration_months,
    base_amount_toman,
    discount_amount_toman,
    payable_amount_toman,
    ref_id
  )
  values (
    v_invoice_number,
    v_payment.user_id,
    v_subscription.id,
    v_payment.id,
    v_payment.duration_months,
    v_payment.base_amount_toman,
    v_payment.plan_discount_toman + v_payment.coupon_discount_toman,
    v_payment.payable_amount_toman,
    trim(p_ref_id)
  )
  returning id into v_invoice_id;

  return query
  select
    v_subscription.id,
    v_start,
    v_end,
    v_subscription.restaurant_id is null,
    v_invoice_id;
end;
$$;

create or replace function public.issue_subscription_registration_grant(
  p_user_id uuid,
  p_payment_id uuid,
  p_token_hash text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.role() <> 'service_role' then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  if p_token_hash is null or p_token_hash !~ '^[a-f0-9]{64}$' then
    raise exception 'invalid_registration_grant' using errcode = '22023';
  end if;

  update public.subscription_payments sp
  set registration_grant_hash = p_token_hash,
      registration_grant_expires_at = now() + interval '24 hours',
      updated_at = now()
  where sp.id = p_payment_id
    and sp.user_id = p_user_id
    and sp.status = 'verified'
    and sp.registration_completed_at is null
    and exists (
      select 1 from public.subscriptions s
      where s.id = sp.subscription_id
        and s.owner_user_id = p_user_id
        and s.restaurant_id is null
        and s.status = 'active'
        and s.expires_at > now()
    );

  return found;
end;
$$;

create or replace function public.complete_paid_restaurant_registration(
  p_owner_user_id uuid,
  p_payment_id uuid,
  p_registration_token_hash text,
  p_restaurant_name text,
  p_restaurant_slug text,
  p_manager_name text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payment public.subscription_payments%rowtype;
  v_subscription public.subscriptions%rowtype;
  v_restaurant_id uuid;
begin
  if auth.role() <> 'service_role' then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  if p_owner_user_id is null
    or p_registration_token_hash is null
    or p_registration_token_hash !~ '^[a-f0-9]{64}$'
    or char_length(trim(coalesce(p_restaurant_name, ''))) not between 2 and 100
    or trim(coalesce(p_restaurant_slug, '')) !~ '^[a-z0-9](?:[a-z0-9-]{1,48}[a-z0-9])?$'
    or char_length(trim(coalesce(p_manager_name, ''))) not between 2 and 80 then
    raise exception 'invalid_registration_details' using errcode = '22023';
  end if;

  select * into v_payment
  from public.subscription_payments sp
  where sp.id = p_payment_id
    and sp.user_id = p_owner_user_id
    and sp.status = 'verified'
    and sp.registration_completed_at is null
    and sp.registration_grant_hash = p_registration_token_hash
    and sp.registration_grant_expires_at > now()
  for update;

  if not found then
    raise exception 'registration_grant_invalid_or_expired' using errcode = '42501';
  end if;

  if exists (
    select 1 from public.restaurants r
    where r.owner_user_id = p_owner_user_id
  ) then
    raise exception 'account_already_has_restaurant' using errcode = '23505';
  end if;

  select * into v_subscription
  from public.subscriptions s
  where s.id = v_payment.subscription_id
    and s.owner_user_id = p_owner_user_id
    and s.restaurant_id is null
    and s.status = 'active'
    and s.expires_at > now()
  for update;

  if not found then
    raise exception 'active_paid_subscription_required' using errcode = '23514';
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id = p_owner_user_id
      and p.account_status = 'active'
      and p.phone_verified_at is not null
  ) then
    raise exception 'verified_active_account_required' using errcode = '42501';
  end if;

  insert into public.restaurants (
    owner_user_id, name, slug, status, timezone
  )
  values (
    p_owner_user_id,
    trim(p_restaurant_name),
    lower(trim(p_restaurant_slug)),
    'active',
    'Asia/Tehran'
  )
  returning id into v_restaurant_id;

  insert into public.restaurant_members (
    restaurant_id, user_id, role, status, joined_at
  )
  values (
    v_restaurant_id, p_owner_user_id, 'manager', 'active', now()
  );

  update public.profiles
  set full_name = trim(p_manager_name),
      updated_at = now()
  where id = p_owner_user_id;

  update public.subscriptions
  set restaurant_id = v_restaurant_id,
      updated_at = now()
  where id = v_subscription.id;

  update public.subscription_payments
  set registration_completed_at = now(),
      registration_grant_hash = null,
      registration_grant_expires_at = null,
      updated_at = now()
  where id = v_payment.id;

  insert into public.security_events (user_id, restaurant_id, event_type, details)
  values (
    p_owner_user_id,
    v_restaurant_id,
    'restaurant_registered_after_verified_payment',
    jsonb_build_object(
      'payment_id', v_payment.id,
      'subscription_id', v_subscription.id
    )
  );

  return v_restaurant_id;
end;
$$;

create or replace function public.request_subscription_refund(
  p_user_id uuid,
  p_payment_id uuid,
  p_reason text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payment public.subscription_payments%rowtype;
  v_refund_id uuid;
begin
  if auth.role() <> 'service_role' then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  if char_length(trim(coalesce(p_reason, ''))) not between 10 and 1000 then
    raise exception 'invalid_refund_reason' using errcode = '22023';
  end if;

  select * into v_payment
  from public.subscription_payments sp
  where sp.id = p_payment_id
    and sp.user_id = p_user_id
    and sp.status = 'verified'
  for update;

  if not found or v_payment.subscription_id is null then
    raise exception 'verified_payment_required' using errcode = '23514';
  end if;

  if not exists (
    select 1 from public.subscriptions s
    where s.id = v_payment.subscription_id
      and s.owner_user_id = p_user_id
      and s.status = 'active'
      and s.expires_at > now()
  ) then
    raise exception 'active_subscription_required' using errcode = '23514';
  end if;

  insert into public.subscription_refund_requests (
    user_id, subscription_id, payment_id, amount_toman, reason
  )
  values (
    p_user_id, v_payment.subscription_id, v_payment.id,
    v_payment.payable_amount_toman, trim(p_reason)
  )
  returning id into v_refund_id;

  return v_refund_id;
end;
$$;

create or replace function public.decide_subscription_refund(
  p_refund_request_id uuid,
  p_reviewer_user_id uuid,
  p_approved boolean,
  p_review_note text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request public.subscription_refund_requests%rowtype;
begin
  if auth.role() <> 'service_role' then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  select * into v_request
  from public.subscription_refund_requests rr
  where rr.id = p_refund_request_id
    and rr.status = 'pending'
  for update;

  if not found then
    raise exception 'refund_request_not_pending' using errcode = 'P0002';
  end if;

  update public.subscription_refund_requests
  set status = case when p_approved then 'approved'::public.subscription_refund_status
                    else 'denied'::public.subscription_refund_status end,
      review_note = nullif(trim(coalesce(p_review_note, '')), ''),
      reviewed_by = p_reviewer_user_id,
      reviewed_at = now()
  where id = v_request.id;

  if p_approved then
    update public.subscriptions
    set status = 'revoked',
        expires_at = least(expires_at, now()),
        updated_at = now()
    where id = v_request.subscription_id;

    update public.subscription_payments
    set status = 'refund_approved',
        updated_at = now()
    where id = v_request.payment_id;
  end if;

  return true;
end;
$$;

create or replace function public.mark_subscription_refund_completed(
  p_refund_request_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request public.subscription_refund_requests%rowtype;
begin
  if auth.role() <> 'service_role' then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  select * into v_request
  from public.subscription_refund_requests rr
  where rr.id = p_refund_request_id
    and rr.status = 'approved'
  for update;

  if not found then
    raise exception 'approved_refund_request_required' using errcode = 'P0002';
  end if;

  update public.subscription_refund_requests
  set status = 'completed', completed_at = now()
  where id = v_request.id;

  update public.subscription_payments
  set status = 'refunded', updated_at = now()
  where id = v_request.payment_id;

  update public.subscriptions
  set status = 'refunded', expires_at = least(expires_at, now()), updated_at = now()
  where id = v_request.subscription_id;

  return true;
end;
$$;

create or replace function public.purge_old_failed_subscription_payments()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_deleted integer;
begin
  if auth.role() <> 'service_role' then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  delete from public.subscription_payments sp
  where sp.status = 'failed'
    and sp.created_at < now() - interval '30 days';

  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke all on all functions in schema public from public, anon;
revoke all on function public.create_subscription_payment_intent(uuid, text, text)
  from public, anon, authenticated;
revoke all on function public.set_subscription_payment_authority(uuid, uuid, text)
  from public, anon, authenticated;
revoke all on function public.mark_subscription_payment_failed(uuid, text, integer)
  from public, anon, authenticated;
revoke all on function public.mark_subscription_payment_review_required(uuid, text, integer)
  from public, anon, authenticated;
revoke all on function public.complete_subscription_payment(uuid, text, integer, text)
  from public, anon, authenticated;
revoke all on function public.issue_subscription_registration_grant(uuid, uuid, text)
  from public, anon, authenticated;
revoke all on function public.complete_paid_restaurant_registration(uuid, uuid, text, text, text, text)
  from public, anon, authenticated;
revoke all on function public.request_subscription_refund(uuid, uuid, text)
  from public, anon, authenticated;
revoke all on function public.decide_subscription_refund(uuid, uuid, boolean, text)
  from public, anon, authenticated;
revoke all on function public.mark_subscription_refund_completed(uuid)
  from public, anon, authenticated;
revoke all on function public.purge_old_failed_subscription_payments()
  from public, anon, authenticated;

grant execute on function public.create_subscription_payment_intent(uuid, text, text)
  to service_role;
grant execute on function public.set_subscription_payment_authority(uuid, uuid, text)
  to service_role;
grant execute on function public.mark_subscription_payment_failed(uuid, text, integer)
  to service_role;
grant execute on function public.mark_subscription_payment_review_required(uuid, text, integer)
  to service_role;
grant execute on function public.complete_subscription_payment(uuid, text, integer, text)
  to service_role;
grant execute on function public.issue_subscription_registration_grant(uuid, uuid, text)
  to service_role;
grant execute on function public.complete_paid_restaurant_registration(uuid, uuid, text, text, text, text)
  to service_role;
grant execute on function public.request_subscription_refund(uuid, uuid, text)
  to service_role;
grant execute on function public.decide_subscription_refund(uuid, uuid, boolean, text)
  to service_role;
grant execute on function public.mark_subscription_refund_completed(uuid)
  to service_role;
grant execute on function public.purge_old_failed_subscription_payments()
  to service_role;
