-- Final identity-stage constraints and device-management helpers.

drop index if exists public.staff_invitations_one_pending_phone;
create unique index staff_invitations_one_pending_phone_global
  on public.staff_invitations (phone_e164)
  where status = 'pending';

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

  return exists (
    select 1
    from public.device_sessions ds
    join public.profiles p on p.id = ds.user_id
    where ds.user_id = auth.uid()
      and ds.session_id = v_session_id
      and ds.revoked_at is null
      and p.account_status = 'active'
  );
end;
$$;

create or replace function public.revoke_my_device_session_by_id(p_device_id uuid)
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
  set revoked_at = coalesce(revoked_at, now())
  where id = p_device_id
    and user_id = auth.uid()
    and revoked_at is null;

  return found;
end;
$$;

revoke all on function public.revoke_my_device_session_by_id(uuid)
  from public, anon;
grant execute on function public.revoke_my_device_session_by_id(uuid)
  to authenticated;
