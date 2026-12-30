-- Stable trusted-device records: a new browser/device must complete SMS OTP
-- before it becomes trusted. Password login is limited to already trusted devices.

create table public.trusted_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  token_hash text not null check (token_hash ~ '^[a-f0-9]{64}$'),
  device_name text not null check (char_length(device_name) between 1 and 100),
  user_agent text not null default '' check (char_length(user_agent) <= 512),
  created_at timestamptz not null default now(),
  last_activity_at timestamptz not null default now(),
  revoked_at timestamptz,
  unique (user_id, id),
  unique (token_hash)
);

create index trusted_devices_user_active_idx
  on public.trusted_devices (user_id, last_activity_at desc)
  where revoked_at is null;

alter table public.device_sessions
  add column trusted_device_id uuid;

alter table public.device_sessions
  add constraint device_sessions_trusted_device_fk
  foreign key (user_id, trusted_device_id)
  references public.trusted_devices(user_id, id)
  on delete cascade;

create index device_sessions_trusted_device_active_idx
  on public.device_sessions (trusted_device_id, last_activity_at desc)
  where revoked_at is null;

alter table public.trusted_devices enable row level security;
revoke all on public.trusted_devices from anon, authenticated;
grant select on public.trusted_devices to authenticated;

create policy trusted_devices_select_self
  on public.trusted_devices for select to authenticated
  using (
    user_id = (select auth.uid())
    and private.current_session_is_active()
  );

-- Every valid app session must belong to a non-revoked trusted device.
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
    join public.trusted_devices td
      on td.id = ds.trusted_device_id
      and td.user_id = ds.user_id
    join public.profiles p on p.id = ds.user_id
    where ds.user_id = (select auth.uid())
      and ds.session_id = nullif(auth.jwt() ->> 'session_id', '')::uuid
      and ds.revoked_at is null
      and td.revoked_at is null
      and p.account_status = 'active'
  );
$$;

-- Server-only: called after the app has verified the Supabase Auth JWT.
create or replace function public.register_trusted_device_session(
  p_user_id uuid,
  p_session_id uuid,
  p_token_hash text,
  p_device_name text,
  p_user_agent text default ''
)
returns table (registered boolean, active_devices integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_device_id uuid;
  v_count integer;
begin
  if auth.role() <> 'service_role' then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  if p_user_id is null or p_session_id is null
    or p_token_hash is null
    or p_token_hash !~ '^[a-f0-9]{64}$' then
    raise exception 'invalid_device_registration' using errcode = '22023';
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

  -- A revoked session ID can never be reactivated. A fresh Auth login has a fresh ID.
  if exists (
    select 1 from public.device_sessions ds
    where ds.user_id = p_user_id
      and ds.session_id = p_session_id
      and ds.revoked_at is not null
  ) then
    select count(*)::integer into v_count
    from public.trusted_devices td
    where td.user_id = p_user_id and td.revoked_at is null;
    return query select false, v_count;
    return;
  end if;

  select td.id into v_device_id
  from public.trusted_devices td
  where td.user_id = p_user_id
    and td.token_hash = p_token_hash
  for update;

  if v_device_id is null then
    select count(*)::integer into v_count
    from public.trusted_devices td
    where td.user_id = p_user_id
      and td.revoked_at is null;

    if v_count >= 5 then
      return query select false, v_count;
      return;
    end if;

    insert into public.trusted_devices (
      user_id, token_hash, device_name, user_agent
    )
    values (
      p_user_id,
      p_token_hash,
      left(coalesce(nullif(trim(p_device_name), ''), 'دستگاه ناشناس'), 100),
      left(coalesce(p_user_agent, ''), 512)
    )
    returning id into v_device_id;
  else
    if exists (
      select 1 from public.trusted_devices td
      where td.id = v_device_id and td.revoked_at is not null
    ) then
      select count(*)::integer into v_count
      from public.trusted_devices td
      where td.user_id = p_user_id
        and td.revoked_at is null;

      if v_count >= 5 then
        return query select false, v_count;
        return;
      end if;
    end if;

    update public.trusted_devices
    set revoked_at = null,
        device_name = left(coalesce(nullif(trim(p_device_name), ''), device_name), 100),
        user_agent = left(coalesce(p_user_agent, user_agent), 512),
        last_activity_at = now()
    where id = v_device_id;
  end if;

  -- One active Auth session per trusted browser/device.
  update public.device_sessions
  set revoked_at = coalesce(revoked_at, now())
  where trusted_device_id = v_device_id
    and session_id <> p_session_id
    and revoked_at is null;

  insert into public.device_sessions (
    user_id,
    session_id,
    trusted_device_id,
    device_name,
    user_agent,
    created_at,
    last_activity_at,
    revoked_at
  )
  values (
    p_user_id,
    p_session_id,
    v_device_id,
    left(coalesce(nullif(trim(p_device_name), ''), 'دستگاه ناشناس'), 100),
    left(coalesce(p_user_agent, ''), 512),
    now(),
    now(),
    null
  )
  on conflict (session_id) do update set
    trusted_device_id = excluded.trusted_device_id,
    device_name = excluded.device_name,
    user_agent = excluded.user_agent,
    last_activity_at = now()
  where public.device_sessions.revoked_at is null;

  if not found then
    select count(*)::integer into v_count
    from public.trusted_devices td
    where td.user_id = p_user_id and td.revoked_at is null;
    return query select false, v_count;
    return;
  end if;

  update public.trusted_devices
  set last_activity_at = now()
  where id = v_device_id;

  select count(*)::integer into v_count
  from public.trusted_devices td
  where td.user_id = p_user_id
    and td.revoked_at is null;

  return query select true, v_count;
end;
$$;

revoke all on function public.register_trusted_device_session(uuid, uuid, text, text, text)
  from public, anon, authenticated;
grant execute on function public.register_trusted_device_session(uuid, uuid, text, text, text)
  to service_role;

-- The previous authenticated session-registration RPC is retired.
revoke all on function public.register_current_device(text, text)
  from public, anon, authenticated;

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

  update public.trusted_devices td
  set last_activity_at = now()
  from public.device_sessions ds
  where ds.user_id = auth.uid()
    and ds.session_id = v_session_id
    and ds.trusted_device_id = td.id
    and ds.revoked_at is null
    and td.revoked_at is null
    and td.last_activity_at < now() - interval '5 minutes';

  return exists (
    select 1
    from public.device_sessions ds
    join public.trusted_devices td
      on td.id = ds.trusted_device_id
      and td.user_id = ds.user_id
    join public.profiles p on p.id = ds.user_id
    where ds.user_id = auth.uid()
      and ds.session_id = v_session_id
      and ds.revoked_at is null
      and td.revoked_at is null
      and p.account_status = 'active'
  );
end;
$$;

create or replace function public.revoke_my_trusted_device(p_trusted_device_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.current_session_is_active() then
    raise exception 'active_session_required' using errcode = '42501';
  end if;

  update public.trusted_devices
  set revoked_at = coalesce(revoked_at, now())
  where id = p_trusted_device_id
    and user_id = auth.uid()
    and revoked_at is null;

  if not found then
    return false;
  end if;

  update public.device_sessions
  set revoked_at = coalesce(revoked_at, now())
  where trusted_device_id = p_trusted_device_id
    and user_id = auth.uid()
    and revoked_at is null;

  insert into public.security_events (user_id, event_type, details)
  values (
    auth.uid(),
    'trusted_device_revoked',
    jsonb_build_object('trusted_device_id', p_trusted_device_id)
  );

  return true;
end;
$$;

revoke all on function public.revoke_my_trusted_device(uuid)
  from public, anon;
grant execute on function public.revoke_my_trusted_device(uuid)
  to authenticated;
