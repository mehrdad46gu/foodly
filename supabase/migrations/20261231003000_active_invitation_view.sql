-- A security-invoker view exposes only invitations which still reserve a seat.
create or replace view public.active_staff_invitations
with (security_invoker = true)
as
select
  id,
  restaurant_id,
  phone_e164,
  full_name,
  role,
  station_id,
  status,
  expires_at,
  created_at
from public.staff_invitations
where status = 'pending'
  and expires_at > now();

revoke all on public.active_staff_invitations from anon, authenticated;
grant select on public.active_staff_invitations to authenticated;
