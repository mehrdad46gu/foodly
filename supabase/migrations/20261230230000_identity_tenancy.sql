-- Foodly identity, tenancy, permissions and device sessions.
-- All tenant access is enforced by PostgreSQL RLS and server-verified auth claims.

create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated, service_role;

create type public.restaurant_status as enum (
  'pending_subscription',
  'active',
  'suspended',
  'deactivated',
  'archived'
);

create type public.member_role as enum ('manager', 'cashier', 'station');
create type public.member_status as enum ('active', 'suspended', 'removed');
create type public.invitation_status as enum ('pending', 'accepted', 'expired', 'revoked');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  phone_e164 text,
  full_name text,
  account_status text not null default 'active'
    check (account_status in ('active', 'deactivated')),
  phone_verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_phone_e164_check
    check (phone_e164 is null or phone_e164 ~ '^\+[1-9][0-9]{7,14}$')
);

create unique index profiles_email_lower_unique
  on public.profiles (lower(email))
  where email is not null;

create unique index profiles_phone_unique
  on public.profiles (phone_e164)
  where phone_e164 is not null;

create table public.restaurants (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null unique references auth.users(id) on delete restrict,
  name text not null check (char_length(trim(name)) between 2 and 100),
  slug text not null unique
    check (slug ~ '^[a-z0-9](?:[a-z0-9-]{1,48}[a-z0-9])?$'),
  status public.restaurant_status not null default 'pending_subscription',
  timezone text not null default 'Asia/Tehran'
    check (timezone = 'Asia/Tehran'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.preparation_stations (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete restrict,
  name text not null check (char_length(trim(name)) between 2 and 60),
  slug text not null check (slug ~ '^[a-z0-9](?:[a-z0-9-]{1,48}[a-z0-9])?$'),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (restaurant_id, id),
  unique (restaurant_id, slug)
);

create table public.restaurant_members (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete restrict,
  role public.member_role not null,
  status public.member_status not null default 'active',
  station_id uuid,
  invited_by uuid references auth.users(id) on delete set null,
  joined_at timestamptz,
  removed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (restaurant_id, user_id),
  -- One Foodly identity can belong to one restaurant only, including after removal.
  unique (user_id),
  constraint restaurant_members_station_fk
    foreign key (restaurant_id, station_id)
    references public.preparation_stations(restaurant_id, id)
    on delete restrict,
  constraint restaurant_members_station_role_check
    check (
      (role = 'station' and station_id is not null)
      or (role <> 'station' and station_id is null)
    )
);

create index restaurant_members_restaurant_status_idx
  on public.restaurant_members (restaurant_id, status);

create index restaurant_members_station_idx
  on public.restaurant_members (restaurant_id, station_id)
  where station_id is not null;

create table public.staff_invitations (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete restrict,
  phone_e164 text not null
    check (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  full_name text not null check (char_length(trim(full_name)) between 2 and 80),
  role public.member_role not null check (role in ('cashier', 'station')),
  station_id uuid,
  status public.invitation_status not null default 'pending',
  invited_by uuid not null references auth.users(id) on delete restrict,
  expires_at timestamptz not null default (now() + interval '24 hours'),
  accepted_by uuid references auth.users(id) on delete restrict,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint staff_invitations_station_fk
    foreign key (restaurant_id, station_id)
    references public.preparation_stations(restaurant_id, id)
    on delete restrict,
  constraint staff_invitations_station_role_check
    check (
      (role = 'station' and station_id is not null)
      or (role = 'cashier' and station_id is null)
    )
);

create unique index staff_invitations_one_pending_phone
  on public.staff_invitations (restaurant_id, phone_e164)
  where status = 'pending';

create index staff_invitations_pending_expiry_idx
  on public.staff_invitations (expires_at)
  where status = 'pending';

-- Only permission keys listed here can be tuned by a manager.
create table public.member_permission_overrides (
  restaurant_id uuid not null,
  user_id uuid not null,
  permission_key text not null check (permission_key in (
    'dashboard.view',
    'orders.view',
    'orders.approve',
    'orders.reject',
    'orders.deliver',
    'orders.customer_info',
    'orders.chat.general',
    'menu.view',
    'menu.manage',
    'tables.view',
    'tables.manage',
    'reservations.manage',
    'inventory.view',
    'inventory.manage',
    'reports.operational',
    'printing.manage',
    'station.orders.view',
    'station.orders.update',
    'station.history.view',
    'station.chat.reply'
  )),
  allowed boolean not null,
  updated_by uuid not null references auth.users(id) on delete restrict,
  updated_at timestamptz not null default now(),
  primary key (restaurant_id, user_id, permission_key),
  foreign key (restaurant_id, user_id)
    references public.restaurant_members(restaurant_id, user_id)
    on delete cascade
);

create table public.device_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null unique,
  device_name text not null check (char_length(device_name) between 1 and 100),
  user_agent text not null default '' check (char_length(user_agent) <= 512),
  created_at timestamptz not null default now(),
  last_activity_at timestamptz not null default now(),
  revoked_at timestamptz
);

create index device_sessions_user_active_idx
  on public.device_sessions (user_id, last_activity_at desc)
  where revoked_at is null;

create table public.security_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  restaurant_id uuid references public.restaurants(id) on delete set null,
  event_type text not null check (char_length(event_type) between 2 and 80),
  details jsonb not null default '{}'::jsonb
    check (octet_length(details::text) <= 4096),
  created_at timestamptz not null default now()
);

create index security_events_user_created_idx
  on public.security_events (user_id, created_at desc);

-- The raw login identifier and IP address are never stored; only server-keyed hashes.
create table public.auth_login_attempts (
  identifier_hash text not null check (identifier_hash ~ '^[a-f0-9]{64}$'),
  source_hash text not null check (source_hash ~ '^[a-f0-9]{64}$'),
  failed_attempts integer not null default 0 check (failed_attempts between 0 and 100),
  window_started_at timestamptz not null default now(),
  otp_required_until timestamptz,
  updated_at timestamptz not null default now(),
  primary key (identifier_hash, source_hash)
);

-- Copy trusted Auth fields into the application profile table.
create or replace function public.handle_auth_user_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (
    id, email, phone_e164, phone_verified_at, created_at, updated_at
  )
  values (
    new.id,
    nullif(lower(trim(new.email)), ''),
    nullif(new.phone, ''),
    new.phone_confirmed_at,
    coalesce(new.created_at, now()),
    now()
  )
  on conflict (id) do update set
    email = excluded.email,
    phone_e164 = excluded.phone_e164,
    phone_verified_at = excluded.phone_verified_at,
    updated_at = now();

  return new;
end;
$$;

revoke all on function public.handle_auth_user_profile() from public, anon, authenticated;

create trigger on_auth_user_profile_created
  after insert or update of email, phone, phone_confirmed_at
  on auth.users
  for each row execute function public.handle_auth_user_profile();

-- Internal permission helpers. This schema is not exposed through the Supabase Data API.
create or replace function private.current_session_is_active()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.device_sessions ds
    join public.profiles p on p.id = ds.user_id
    where ds.user_id = (select auth.uid())
      and ds.session_id = nullif(auth.jwt() ->> 'session_id', '')::uuid
      and ds.revoked_at is null
      and p.account_status = 'active'
  );
$$;

create or replace function private.role_default_permission(
  p_role public.member_role,
  p_permission_key text
)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when p_role = 'manager' then true
    when p_role = 'cashier' then p_permission_key = any (array[
      'dashboard.view',
      'orders.view',
      'orders.approve',
      'orders.reject',
      'orders.deliver',
      'orders.customer_info',
      'orders.chat.general',
      'menu.view',
      'menu.manage',
      'tables.view',
      'tables.manage',
      'reservations.manage',
      'inventory.view',
      'inventory.manage',
      'reports.operational',
      'printing.manage'
    ]::text[])
    when p_role = 'station' then p_permission_key = any (array[
      'station.orders.view',
      'station.orders.update',
      'station.history.view',
      'station.chat.reply'
    ]::text[])
    else false
  end;
$$;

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
    where rm.restaurant_id = p_restaurant_id
      and rm.user_id = (select auth.uid())
      and rm.status = 'active'
      and p.account_status = 'active'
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
    where rm.restaurant_id = p_restaurant_id
      and rm.user_id = (select auth.uid())
      and rm.role = p_role
      and rm.status = 'active'
      and p.account_status = 'active'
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
    left join public.member_permission_overrides mpo
      on mpo.restaurant_id = rm.restaurant_id
      and mpo.user_id = rm.user_id
      and mpo.permission_key = p_permission_key
    where rm.restaurant_id = p_restaurant_id
      and rm.user_id = (select auth.uid())
      and rm.status = 'active'
      and p.account_status = 'active'
      and private.current_session_is_active()
      and coalesce(
        mpo.allowed,
        private.role_default_permission(rm.role, p_permission_key)
      )
  );
$$;

create or replace function private.is_manager(p_restaurant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_role(p_restaurant_id, 'manager'::public.member_role);
$$;

create or replace function private.is_manager_or_cashier(p_restaurant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_role(p_restaurant_id, 'manager'::public.member_role)
      or private.has_role(p_restaurant_id, 'cashier'::public.member_role);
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
    where rm.restaurant_id = p_restaurant_id
      and rm.user_id = (select auth.uid())
      and rm.role = 'station'
      and rm.status = 'active'
      and rm.station_id = p_station_id
      and p.account_status = 'active'
      and private.current_session_is_active()
  );
$$;

revoke all on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;

-- Create the manager membership only from trusted server code after verified subscription payment.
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
declare
  v_restaurant_id uuid;
begin
  if auth.role() <> 'service_role' then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id = p_owner_user_id
      and p.account_status = 'active'
      and p.phone_verified_at is not null
  ) then
    raise exception 'verified_owner_required' using errcode = '23514';
  end if;

  insert into public.restaurants (owner_user_id, name, slug, status)
  values (p_owner_user_id, trim(p_name), lower(trim(p_slug)), 'pending_subscription')
  returning id into v_restaurant_id;

  insert into public.restaurant_members (
    restaurant_id, user_id, role, status, joined_at
  )
  values (v_restaurant_id, p_owner_user_id, 'manager', 'active', now());

  insert into public.security_events (user_id, restaurant_id, event_type, details)
  values (
    p_owner_user_id,
    v_restaurant_id,
    'restaurant_provisioned',
    jsonb_build_object('source', 'verified_subscription_registration')
  );

  return v_restaurant_id;
end;
$$;

revoke all on function public.provision_restaurant_for_paid_manager(uuid, text, text)
  from public, anon, authenticated;
grant execute on function public.provision_restaurant_for_paid_manager(uuid, text, text)
  to service_role;

-- Called after successful password or verified OTP authentication.
create or replace function public.register_current_device(
  p_device_name text,
  p_user_agent text default ''
)
returns table (registered boolean, active_sessions integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_session_id uuid;
  v_count integer;
begin
  if v_user_id is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id = v_user_id and p.account_status = 'active'
  ) then
    raise exception 'account_deactivated' using errcode = '42501';
  end if;

  v_session_id := nullif(auth.jwt() ->> 'session_id', '')::uuid;
  if v_session_id is null then
    raise exception 'session_id_missing' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_user_id::text, 0));

  select count(*)::integer into v_count
  from public.device_sessions ds
  where ds.user_id = v_user_id
    and ds.revoked_at is null
    and ds.session_id <> v_session_id;

  if v_count >= 5 then
    return query select false, v_count;
    return;
  end if;

  insert into public.device_sessions (
    user_id, session_id, device_name, user_agent, created_at, last_activity_at, revoked_at
  )
  values (
    v_user_id,
    v_session_id,
    left(coalesce(nullif(trim(p_device_name), ''), 'دستگاه ناشناس'), 100),
    left(coalesce(p_user_agent, ''), 512),
    now(),
    now(),
    null
  )
  on conflict (session_id) do update set
    user_id = excluded.user_id,
    device_name = excluded.device_name,
    user_agent = excluded.user_agent,
    last_activity_at = now(),
    revoked_at = null;

  select count(*)::integer into v_count
  from public.device_sessions ds
  where ds.user_id = v_user_id and ds.revoked_at is null;

  return query select true, v_count;
end;
$$;

create or replace function public.touch_current_device_session()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session_id uuid;
begin
  if auth.uid() is null then
    return false;
  end if;

  v_session_id := nullif(auth.jwt() ->> 'session_id', '')::uuid;

  update public.device_sessions
  set last_activity_at = now()
  where user_id = auth.uid()
    and session_id = v_session_id
    and revoked_at is null
    and last_activity_at < now() - interval '5 minutes';

  return found;
end;
$$;

create or replace function public.revoke_my_device_session(p_session_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;

  update public.device_sessions
  set revoked_at = now()
  where user_id = auth.uid()
    and session_id = p_session_id
    and revoked_at is null;

  return found;
end;
$$;

create or replace function public.create_staff_invitation(
  p_phone_e164 text,
  p_full_name text,
  p_role public.member_role,
  p_station_id uuid default null
)
returns table (invitation_id uuid, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_restaurant_id uuid;
  v_invitation_id uuid;
  v_expiry timestamptz;
  v_active_count integer;
  v_pending_count integer;
begin
  if auth.uid() is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;

  select rm.restaurant_id into v_restaurant_id
  from public.restaurant_members rm
  join public.profiles p on p.id = rm.user_id
  where rm.user_id = auth.uid()
    and rm.role = 'manager'
    and rm.status = 'active'
    and p.account_status = 'active'
    and private.current_session_is_active()
  limit 1;

  if v_restaurant_id is null then
    raise exception 'manager_permission_required' using errcode = '42501';
  end if;

  if p_role not in ('cashier'::public.member_role, 'station'::public.member_role) then
    raise exception 'invalid_staff_role' using errcode = '22023';
  end if;

  if p_phone_e164 !~ '^\+[1-9][0-9]{7,14}$' then
    raise exception 'invalid_phone_number' using errcode = '22023';
  end if;

  if p_role = 'station' then
    if p_station_id is null or not exists (
      select 1 from public.preparation_stations ps
      where ps.id = p_station_id
        and ps.restaurant_id = v_restaurant_id
        and ps.is_active
    ) then
      raise exception 'active_station_required' using errcode = '23514';
    end if;
  elsif p_station_id is not null then
    raise exception 'cashier_cannot_have_station' using errcode = '23514';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_restaurant_id::text, 0));

  select count(*)::integer into v_active_count
  from public.restaurant_members rm
  where rm.restaurant_id = v_restaurant_id
    and rm.status in ('active', 'suspended');

  select count(*)::integer into v_pending_count
  from public.staff_invitations si
  where si.restaurant_id = v_restaurant_id
    and si.status = 'pending'
    and si.expires_at > now();

  if v_active_count + v_pending_count >= 5 then
    raise exception 'restaurant_member_limit_reached' using errcode = '23514';
  end if;

  if exists (
    select 1 from public.profiles p
    where p.phone_e164 = p_phone_e164
  ) then
    raise exception 'phone_already_registered' using errcode = '23505';
  end if;

  insert into public.staff_invitations (
    restaurant_id, phone_e164, full_name, role, station_id, invited_by
  )
  values (
    v_restaurant_id, p_phone_e164, trim(p_full_name), p_role, p_station_id, auth.uid()
  )
  returning id, staff_invitations.expires_at
  into v_invitation_id, v_expiry;

  insert into public.security_events (user_id, restaurant_id, event_type, details)
  values (
    auth.uid(),
    v_restaurant_id,
    'staff_invitation_created',
    jsonb_build_object('invitation_id', v_invitation_id, 'role', p_role)
  );

  return query select v_invitation_id, v_expiry;
end;
$$;

create or replace function public.cancel_staff_invitation(p_invitation_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_restaurant_id uuid;
begin
  select si.restaurant_id into v_restaurant_id
  from public.staff_invitations si
  where si.id = p_invitation_id
    and si.status = 'pending'
  for update;

  if v_restaurant_id is null or not private.is_manager(v_restaurant_id) then
    raise exception 'manager_permission_required' using errcode = '42501';
  end if;

  update public.staff_invitations
  set status = 'revoked', updated_at = now()
  where id = p_invitation_id and status = 'pending';

  return found;
end;
$$;

create or replace function public.accept_staff_invitation(p_invitation_id uuid)
returns table (restaurant_id uuid, role public.member_role)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_phone text;
  v_restaurant_id uuid;
  v_role public.member_role;
  v_station_id uuid;
  v_active_count integer;
  v_pending_count integer;
begin
  if v_user_id is null or not private.current_session_is_active() then
    raise exception 'active_session_required' using errcode = '42501';
  end if;

  select p.phone_e164 into v_phone
  from public.profiles p
  where p.id = v_user_id
    and p.account_status = 'active'
    and p.phone_verified_at is not null;

  if v_phone is null then
    raise exception 'verified_phone_required' using errcode = '42501';
  end if;

  select si.restaurant_id, si.role, si.station_id
  into v_restaurant_id, v_role, v_station_id
  from public.staff_invitations si
  where si.id = p_invitation_id
    and si.phone_e164 = v_phone
    and si.status = 'pending'
    and si.expires_at > now()
  for update;

  if v_restaurant_id is null then
    raise exception 'invitation_invalid_or_expired' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_restaurant_id::text, 0));

  select count(*)::integer into v_active_count
  from public.restaurant_members rm
  where rm.restaurant_id = v_restaurant_id
    and rm.status in ('active', 'suspended');

  select count(*)::integer into v_pending_count
  from public.staff_invitations si
  where si.restaurant_id = v_restaurant_id
    and si.status = 'pending'
    and si.expires_at > now()
    and si.id <> p_invitation_id;

  if v_active_count + v_pending_count >= 5 then
    raise exception 'restaurant_member_limit_reached' using errcode = '23514';
  end if;

  if exists (
    select 1 from public.restaurant_members rm
    where rm.user_id = v_user_id and rm.restaurant_id <> v_restaurant_id
  ) then
    raise exception 'account_already_belongs_to_restaurant' using errcode = '23505';
  end if;

  insert into public.restaurant_members (
    restaurant_id, user_id, role, status, station_id, invited_by, joined_at
  )
  values (
    v_restaurant_id,
    v_user_id,
    v_role,
    'active',
    v_station_id,
    (select si.invited_by from public.staff_invitations si where si.id = p_invitation_id),
    now()
  )
  on conflict (user_id) do update set
    status = 'active',
    role = excluded.role,
    station_id = excluded.station_id,
    joined_at = now(),
    removed_at = null,
    updated_at = now()
  where public.restaurant_members.restaurant_id = excluded.restaurant_id
    and public.restaurant_members.status = 'removed';

  if not found then
    raise exception 'account_already_linked' using errcode = '23505';
  end if;

  update public.profiles
  set full_name = (
    select si.full_name from public.staff_invitations si where si.id = p_invitation_id
  ),
  updated_at = now()
  where id = v_user_id;

  update public.staff_invitations
  set status = 'accepted',
      accepted_by = v_user_id,
      accepted_at = now(),
      updated_at = now()
  where id = p_invitation_id;

  insert into public.security_events (user_id, restaurant_id, event_type, details)
  values (
    v_user_id,
    v_restaurant_id,
    'staff_invitation_accepted',
    jsonb_build_object('invitation_id', p_invitation_id, 'role', v_role)
  );

  return query select v_restaurant_id, v_role;
end;
$$;

create or replace function public.set_member_permission(
  p_user_id uuid,
  p_permission_key text,
  p_allowed boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_restaurant_id uuid;
  v_target_role public.member_role;
begin
  select rm.restaurant_id into v_restaurant_id
  from public.restaurant_members rm
  where rm.user_id = auth.uid()
    and rm.role = 'manager'
    and rm.status = 'active'
    and private.current_session_is_active()
  limit 1;

  if v_restaurant_id is null then
    raise exception 'manager_permission_required' using errcode = '42501';
  end if;

  select rm.role into v_target_role
  from public.restaurant_members rm
  where rm.restaurant_id = v_restaurant_id
    and rm.user_id = p_user_id
    and rm.status in ('active', 'suspended')
  for update;

  if v_target_role is null or v_target_role = 'manager' then
    raise exception 'target_member_invalid' using errcode = '22023';
  end if;

  if not private.role_default_permission(v_target_role, p_permission_key) then
    raise exception 'permission_outside_role_boundary' using errcode = '42501';
  end if;

  insert into public.member_permission_overrides (
    restaurant_id, user_id, permission_key, allowed, updated_by, updated_at
  )
  values (
    v_restaurant_id, p_user_id, p_permission_key, p_allowed, auth.uid(), now()
  )
  on conflict (restaurant_id, user_id, permission_key) do update set
    allowed = excluded.allowed,
    updated_by = excluded.updated_by,
    updated_at = now();

  insert into public.security_events (user_id, restaurant_id, event_type, details)
  values (
    auth.uid(),
    v_restaurant_id,
    'member_permission_changed',
    jsonb_build_object(
      'target_user_id', p_user_id,
      'permission', p_permission_key,
      'allowed', p_allowed
    )
  );

  return true;
end;
$$;

create or replace function public.set_member_status(
  p_user_id uuid,
  p_status public.member_status
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_restaurant_id uuid;
  v_role public.member_role;
  v_count integer;
begin
  select rm.restaurant_id into v_restaurant_id
  from public.restaurant_members rm
  where rm.user_id = auth.uid()
    and rm.role = 'manager'
    and rm.status = 'active'
    and private.current_session_is_active()
  limit 1;

  if v_restaurant_id is null then
    raise exception 'manager_permission_required' using errcode = '42501';
  end if;

  select rm.role into v_role
  from public.restaurant_members rm
  where rm.restaurant_id = v_restaurant_id
    and rm.user_id = p_user_id
  for update;

  if v_role is null or v_role = 'manager' then
    raise exception 'manager_account_cannot_be_modified_as_staff' using errcode = '42501';
  end if;

  if p_status = 'active' then
    perform pg_advisory_xact_lock(hashtextextended(v_restaurant_id::text, 0));

    select count(*)::integer into v_count
    from public.restaurant_members rm
    where rm.restaurant_id = v_restaurant_id
      and rm.status in ('active', 'suspended')
      and rm.user_id <> p_user_id;

    if v_count >= 5 then
      raise exception 'restaurant_member_limit_reached' using errcode = '23514';
    end if;
  end if;

  update public.restaurant_members
  set status = p_status,
      removed_at = case when p_status = 'removed' then now() else null end,
      updated_at = now()
  where restaurant_id = v_restaurant_id and user_id = p_user_id;

  if p_status <> 'active' then
    update public.device_sessions
    set revoked_at = coalesce(revoked_at, now())
    where user_id = p_user_id and revoked_at is null;
  end if;

  insert into public.security_events (user_id, restaurant_id, event_type, details)
  values (
    auth.uid(),
    v_restaurant_id,
    'member_status_changed',
    jsonb_build_object('target_user_id', p_user_id, 'status', p_status)
  );

  return true;
end;
$$;

-- Server-only login rate-limit functions. Identifiers and IPs are HMACed in the application.
create or replace function public.record_login_failure(
  p_identifier_hash text,
  p_source_hash text
)
returns table (attempt_count integer, otp_required boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_attempts integer;
  v_window timestamptz;
begin
  if auth.role() <> 'service_role' then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  if p_identifier_hash !~ '^[a-f0-9]{64}$'
    or p_source_hash !~ '^[a-f0-9]{64}$' then
    raise exception 'invalid_hash' using errcode = '22023';
  end if;

  insert into public.auth_login_attempts (
    identifier_hash, source_hash, failed_attempts, window_started_at
  )
  values (p_identifier_hash, p_source_hash, 1, now())
  on conflict (identifier_hash, source_hash) do update set
    failed_attempts = case
      when public.auth_login_attempts.window_started_at < now() - interval '15 minutes'
        then 1
      else least(public.auth_login_attempts.failed_attempts + 1, 100)
    end,
    window_started_at = case
      when public.auth_login_attempts.window_started_at < now() - interval '15 minutes'
        then now()
      else public.auth_login_attempts.window_started_at
    end,
    updated_at = now(),
    otp_required_until = case
      when public.auth_login_attempts.window_started_at < now() - interval '15 minutes'
        then null
      when public.auth_login_attempts.failed_attempts + 1 >= 3
        then now() + interval '10 minutes'
      else public.auth_login_attempts.otp_required_until
    end
  returning failed_attempts, window_started_at
  into v_attempts, v_window;

  return query
  select v_attempts,
    exists (
      select 1 from public.auth_login_attempts a
      where a.identifier_hash = p_identifier_hash
        and a.source_hash = p_source_hash
        and a.otp_required_until > now()
    );
end;
$$;

create or replace function public.clear_login_failures(p_identifier_hash text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.role() <> 'service_role' then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  delete from public.auth_login_attempts
  where identifier_hash = p_identifier_hash;
end;
$$;

-- RLS is enabled on every exposed application table.
alter table public.profiles enable row level security;
alter table public.restaurants enable row level security;
alter table public.preparation_stations enable row level security;
alter table public.restaurant_members enable row level security;
alter table public.staff_invitations enable row level security;
alter table public.member_permission_overrides enable row level security;
alter table public.device_sessions enable row level security;
alter table public.security_events enable row level security;
alter table public.auth_login_attempts enable row level security;

-- Remove broad defaults; policies and explicit grants are paired.
revoke all on public.profiles from anon, authenticated;
revoke all on public.restaurants from anon, authenticated;
revoke all on public.preparation_stations from anon, authenticated;
revoke all on public.restaurant_members from anon, authenticated;
revoke all on public.staff_invitations from anon, authenticated;
revoke all on public.member_permission_overrides from anon, authenticated;
revoke all on public.device_sessions from anon, authenticated;
revoke all on public.security_events from anon, authenticated;
revoke all on public.auth_login_attempts from anon, authenticated;

grant select on public.profiles to authenticated;
grant select on public.restaurants to authenticated;
grant select on public.preparation_stations to authenticated;
grant select on public.restaurant_members to authenticated;
grant select on public.staff_invitations to authenticated;
grant select on public.member_permission_overrides to authenticated;
grant select on public.device_sessions to authenticated;
grant select on public.security_events to authenticated;

create policy profiles_select_self
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) and private.current_session_is_active());

create policy restaurants_select_member
  on public.restaurants for select to authenticated
  using (private.is_active_member(id));

create policy stations_select_accessible
  on public.preparation_stations for select to authenticated
  using (
    private.is_manager_or_cashier(restaurant_id)
    or private.is_assigned_station(restaurant_id, id)
  );

create policy restaurant_members_select_self_or_manager
  on public.restaurant_members for select to authenticated
  using (
    (user_id = (select auth.uid()) and private.current_session_is_active())
    or private.is_manager(restaurant_id)
  );

create policy staff_invitations_select_manager
  on public.staff_invitations for select to authenticated
  using (private.is_manager(restaurant_id));

create policy member_permission_overrides_select_manager_or_self
  on public.member_permission_overrides for select to authenticated
  using (
    private.is_manager(restaurant_id)
    or (user_id = (select auth.uid()) and private.is_active_member(restaurant_id))
  );

create policy device_sessions_select_self
  on public.device_sessions for select to authenticated
  using (user_id = (select auth.uid()) and private.current_session_is_active());

create policy security_events_select_own
  on public.security_events for select to authenticated
  using (user_id = (select auth.uid()) and private.current_session_is_active());

-- No direct DML grants are provided for membership, invitations, permissions or devices.
revoke all on function public.register_current_device(text, text) from public, anon;
revoke all on function public.touch_current_device_session() from public, anon;
revoke all on function public.revoke_my_device_session(uuid) from public, anon;
revoke all on function public.create_staff_invitation(text, text, public.member_role, uuid) from public, anon;
revoke all on function public.cancel_staff_invitation(uuid) from public, anon;
revoke all on function public.accept_staff_invitation(uuid) from public, anon;
revoke all on function public.set_member_permission(uuid, text, boolean) from public, anon;
revoke all on function public.set_member_status(uuid, public.member_status) from public, anon;
revoke all on function public.record_login_failure(text, text) from public, anon, authenticated;
revoke all on function public.clear_login_failures(text) from public, anon, authenticated;

grant execute on function public.register_current_device(text, text) to authenticated;
grant execute on function public.touch_current_device_session() to authenticated;
grant execute on function public.revoke_my_device_session(uuid) to authenticated;
grant execute on function public.create_staff_invitation(text, text, public.member_role, uuid) to authenticated;
grant execute on function public.cancel_staff_invitation(uuid) to authenticated;
grant execute on function public.accept_staff_invitation(uuid) to authenticated;
grant execute on function public.set_member_permission(uuid, text, boolean) to authenticated;
grant execute on function public.set_member_status(uuid, public.member_status) to authenticated;
grant execute on function public.record_login_failure(text, text) to service_role;
grant execute on function public.clear_login_failures(text) to service_role;

-- A profile starts only after Supabase Auth creates a user; no public client may write profile identity fields.
