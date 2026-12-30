-- Stage 4: block duplicate charges while a payment needs manual review,
-- and expire abandoned payment requests while preserving the 30-day audit window.

create or replace function private.prevent_payment_during_manual_review()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1
    from public.subscription_payments sp
    where sp.user_id = new.user_id
      and sp.status = 'review_required'
  ) then
    raise exception 'subscription_payment_review_in_progress'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

revoke all on function private.prevent_payment_during_manual_review()
  from public, anon, authenticated;

create trigger subscription_payments_blocked_during_manual_review
  before insert on public.subscription_payments
  for each row execute function private.prevent_payment_during_manual_review();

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

  update public.subscription_payments sp
  set status = 'failed',
      updated_at = now()
  where sp.status in ('created', 'gateway_pending')
    and sp.created_at < now() - interval '24 hours';

  update public.subscription_coupon_redemptions scr
  set status = 'released',
      reserved_until = null,
      updated_at = now()
  where scr.status = 'reserved'
    and exists (
      select 1
      from public.subscription_payments sp
      where sp.id = scr.payment_id
        and sp.status = 'failed'
    );

  delete from public.subscription_payments sp
  where sp.status = 'failed'
    and sp.created_at < now() - interval '30 days';

  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke all on function public.purge_old_failed_subscription_payments()
  from public, anon, authenticated;
grant execute on function public.purge_old_failed_subscription_payments()
  to service_role;
