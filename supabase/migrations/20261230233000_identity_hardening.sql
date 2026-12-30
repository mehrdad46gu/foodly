-- Hardening and operational helpers for the identity/tenancy foundation.

-- Profile details are visible to the manager of the same restaurant only.
create policy profiles_select_manager_team
  on public.profiles for select to authenticated
  using (
    private.current_session_is_active()
    and exists (
      select 1
      from public.restaurant_members rm
      where rm.user_id = profiles.id
        and private.is_manager(rm.restaurant_id)
    )
  );

-- Device slots are reserved only by verified phone identities. A revoked
-- session cannot re-register itself; the account must authenticate again.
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
    select 1
    from public.profiles p
    where p.id = v_user_id
      and p.account_status = 'active'
      and p.phone_verified_at is not null
  ) then
    raise exception 'verified_active_account_required' using errcode = '42501';
  end if;

  v_session_id := nullif(auth.jwt() ->> 'session_id', '')::uuid;
  if v_session_id is null then
    raise exception 'session_id_missing' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_user_id::text, 0));

  if exists (
    select 1
    from public.device_sessions ds
    where ds.user_id = v_user_id
      and ds.session_id = v_session_id
      and ds.revoked_at is not null
  ) then
    return query
    select false,
      (
        select count(*)::integer
        from public.device_sessions active_ds
        where active_ds.user_id = v_user_id
          and active_ds.revoked_at is null
      );
    return;
  end if;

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
    device_name = excluded.device_name,
    user_agent = excluded.user_agent,
    last_activity_at = now()
  where public.device_sessions.revoked_at is null;

  if not found then
    return query select false, v_count;
    return;
  end if;

  select count(*)::integer into v_count
  from public.device_sessions ds
  where ds.user_id = v_user_id and ds.revoked_at is null;

  return query select true, v_count;
end;
$$;

-- Once the third password attempt fails, an SMS challenge is required
-- for ten minutes, even if the next password entry would be correct.
create or replace function public.login_requires_otp(
  p_identifier_hash text,
  p_source_hash text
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

  if p_identifier_hash !~ '^[a-f0-9]{64}$'
    or p_source_hash !~ '^[a-f0-9]{64}$' then
    raise exception 'invalid_hash' using errcode = '22023';
  end if;

  return exists (
    select 1
    from public.auth_login_attempts a
    where a.identifier_hash = p_identifier_hash
      and a.source_hash = p_source_hash
      and a.otp_required_until > now()
  );
end;
$$;

-- Managers may create station records. Station definitions are tenant-owned
-- and cannot be inserted/updated directly through the public Data API.
create or replace function public.create_preparation_station(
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
  v_station_id uuid;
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

  insert into public.preparation_stations (restaurant_id, name, slug)
  values (
    v_restaurant_id,
    trim(p_name),
    lower(trim(p_slug))
  )
  returning id into v_station_id;

  insert into public.security_events (user_id, restaurant_id, event_type, details)
  values (
    auth.uid(),
    v_restaurant_id,
    'preparation_station_created',
    jsonb_build_object('station_id', v_station_id)
  );

  return v_station_id;
end;
$$;

create or replace function public.set_preparation_station_active(
  p_station_id uuid,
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

  update public.preparation_stations
  set is_active = p_is_active,
      updated_at = now()
  where id = p_station_id
    and restaurant_id = v_restaurant_id;

  if not found then
    raise exception 'station_not_found' using errcode = 'P0002';
  end if;

  insert into public.security_events (user_id, restaurant_id, event_type, details)
  values (
    auth.uid(),
    v_restaurant_id,
    'preparation_station_status_changed',
    jsonb_build_object('station_id', p_station_id, 'is_active', p_is_active)
  );

  return true;
end;
$$;

revoke all on function public.login_requires_otp(text, text)
  from public, anon, authenticated;
grant execute on function public.login_requires_otp(text, text)
  to service_role;

revoke all on function public.create_preparation_station(text, text)
  from public, anon;
revoke all on function public.set_preparation_station_active(uuid, boolean)
  from public, anon;

grant execute on function public.create_preparation_station(text, text)
  to authenticated;
grant execute on function public.set_preparation_station_active(uuid, boolean)
  to authenticated;
