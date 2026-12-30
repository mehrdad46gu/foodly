-- Enforce active subscription state on staff-management mutations and
-- provide a narrow authenticated permission check for later feature modules.

create or replace function public.current_user_has_permission(
  p_restaurant_id uuid,
  p_permission_key text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_permission(p_restaurant_id, p_permission_key);
$$;

revoke all on function public.current_user_has_permission(uuid, text)
  from public, anon;
grant execute on function public.current_user_has_permission(uuid, text)
  to authenticated;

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
  join public.restaurants r on r.id = rm.restaurant_id
  join public.profiles p on p.id = rm.user_id
  where rm.user_id = auth.uid()
    and rm.role = 'manager'
    and rm.status = 'active'
    and r.status = 'active'
    and p.account_status = 'active'
    and private.current_session_is_active()
  limit 1;

  if v_restaurant_id is null then
    raise exception 'active_manager_permission_required' using errcode = '42501';
  end if;

  insert into public.preparation_stations (restaurant_id, name, slug)
  values (v_restaurant_id, trim(p_name), lower(trim(p_slug)))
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
  join public.restaurants r on r.id = rm.restaurant_id
  join public.profiles p on p.id = rm.user_id
  where rm.user_id = auth.uid()
    and rm.role = 'manager'
    and rm.status = 'active'
    and r.status = 'active'
    and p.account_status = 'active'
    and private.current_session_is_active()
  limit 1;

  if v_restaurant_id is null then
    raise exception 'active_manager_permission_required' using errcode = '42501';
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
  join public.restaurants r on r.id = rm.restaurant_id
  join public.profiles p on p.id = rm.user_id
  where rm.user_id = auth.uid()
    and rm.role = 'manager'
    and rm.status = 'active'
    and r.status = 'active'
    and p.account_status = 'active'
    and private.current_session_is_active()
  limit 1;

  if v_restaurant_id is null then
    raise exception 'active_manager_permission_required' using errcode = '42501';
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
  join public.restaurants r on r.id = rm.restaurant_id
  join public.profiles p on p.id = rm.user_id
  where rm.user_id = auth.uid()
    and rm.role = 'manager'
    and rm.status = 'active'
    and r.status = 'active'
    and p.account_status = 'active'
    and private.current_session_is_active()
  limit 1;

  if v_restaurant_id is null then
    raise exception 'active_manager_permission_required' using errcode = '42501';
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
  where restaurant_id = v_restaurant_id
    and user_id = p_user_id;

  if p_status <> 'active' then
    update public.device_sessions
    set revoked_at = coalesce(revoked_at, now())
    where user_id = p_user_id
      and revoked_at is null;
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
