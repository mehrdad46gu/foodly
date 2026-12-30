-- First-login invite acceptance must allow the just-verified session
-- to enroll its first device after membership is created.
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
  v_invited_by uuid;
  v_active_count integer;
  v_pending_count integer;
begin
  if v_user_id is null or nullif(auth.jwt() ->> 'session_id', '') is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;

  select p.phone_e164 into v_phone
  from public.profiles p
  where p.id = v_user_id
    and p.account_status = 'active'
    and p.phone_verified_at is not null;

  if v_phone is null then
    raise exception 'verified_phone_required' using errcode = '42501';
  end if;

  select si.restaurant_id, si.role, si.station_id, si.invited_by
  into v_restaurant_id, v_role, v_station_id, v_invited_by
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

  update public.staff_invitations
  set status = 'expired', updated_at = now()
  where restaurant_id = v_restaurant_id
    and status = 'pending'
    and expires_at <= now();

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
    v_restaurant_id, v_user_id, v_role, 'active', v_station_id, v_invited_by, now()
  )
  on conflict (user_id) do update set
    status = 'active',
    role = excluded.role,
    station_id = excluded.station_id,
    invited_by = excluded.invited_by,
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

-- Expired invitations stop reserving one of the five restaurant seats.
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
  join public.restaurants r on r.id = rm.restaurant_id
  where rm.user_id = auth.uid()
    and rm.role = 'manager'
    and rm.status = 'active'
    and p.account_status = 'active'
    and r.status = 'active'
    and private.current_session_is_active()
  limit 1;

  if v_restaurant_id is null then
    raise exception 'active_manager_permission_required' using errcode = '42501';
  end if;

  if p_role not in ('cashier'::public.member_role, 'station'::public.member_role) then
    raise exception 'invalid_staff_role' using errcode = '22023';
  end if;

  if p_phone_e164 is null or p_phone_e164 !~ '^\+[1-9][0-9]{7,14}$' then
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

  update public.staff_invitations
  set status = 'expired', updated_at = now()
  where restaurant_id = v_restaurant_id
    and status = 'pending'
    and expires_at <= now();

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
    select 1 from public.profiles p where p.phone_e164 = p_phone_e164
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
