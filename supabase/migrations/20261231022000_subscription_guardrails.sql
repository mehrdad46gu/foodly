-- Stage 4 guardrails: subscription purchases are only for restaurant owners
-- or new manager accounts, never for a staff identity already linked elsewhere.

create or replace function private.prevent_staff_subscription_purchase()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1
    from public.restaurant_members rm
    join public.restaurants r on r.id = rm.restaurant_id
    where rm.user_id = new.user_id
      and r.owner_user_id <> new.user_id
  ) then
    raise exception 'staff_account_cannot_purchase_subscription'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function private.prevent_staff_subscription_purchase()
  from public, anon, authenticated;

create trigger subscription_payments_prevent_staff_purchase
  before insert on public.subscription_payments
  for each row execute function private.prevent_staff_subscription_purchase();

create or replace function public.finish_subscription_reminder_job(
  p_job_id uuid,
  p_sent boolean,
  p_error text default null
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

  update public.subscription_reminder_jobs
  set status = case
        when p_sent then 'sent'
        when attempts >= 10 then 'failed'
        else 'pending'
      end,
      scheduled_for = case
        when p_sent or attempts >= 10 then scheduled_for
        else now() + interval '15 minutes'
      end,
      last_error = case when p_sent then null else left(coalesce(p_error, 'send_failed'), 500) end,
      sent_at = case when p_sent then now() else null end,
      updated_at = now()
  where id = p_job_id
    and status = 'processing';

  return found;
end;
$$;

revoke all on function public.finish_subscription_reminder_job(uuid, boolean, text)
  from public, anon, authenticated;
grant execute on function public.finish_subscription_reminder_job(uuid, boolean, text)
  to service_role;
