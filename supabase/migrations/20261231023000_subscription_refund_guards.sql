-- Refund a single full charge at a time: only the latest verified
-- subscription payment can be submitted for refund review.

create or replace function private.prevent_nonlatest_subscription_refund()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_paid_at timestamptz;
  v_user_id uuid;
begin
  select sp.paid_at, sp.user_id
  into v_paid_at, v_user_id
  from public.subscription_payments sp
  where sp.id = new.payment_id
    and sp.subscription_id = new.subscription_id
    and sp.status = 'verified';

  if v_paid_at is null or v_user_id <> new.user_id then
    raise exception 'verified_subscription_payment_required'
      using errcode = '23514';
  end if;

  if exists (
    select 1
    from public.subscription_payments sp
    where sp.subscription_id = new.subscription_id
      and sp.status = 'verified'
      and (sp.paid_at, sp.id) > (v_paid_at, new.payment_id)
  ) then
    raise exception 'only_latest_subscription_payment_refundable'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

revoke all on function private.prevent_nonlatest_subscription_refund()
  from public, anon, authenticated;

create trigger subscription_refunds_only_latest_payment
  before insert on public.subscription_refund_requests
  for each row execute function private.prevent_nonlatest_subscription_refund();

create or replace function private.prevent_payment_during_refund_review()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1
    from public.subscriptions s
    join public.subscription_refund_requests rr
      on rr.subscription_id = s.id
    where s.owner_user_id = new.user_id
      and rr.status in ('pending', 'approved')
  ) then
    raise exception 'subscription_refund_review_in_progress'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

revoke all on function private.prevent_payment_during_refund_review()
  from public, anon, authenticated;

create trigger subscription_payments_blocked_during_refund_review
  before insert on public.subscription_payments
  for each row execute function private.prevent_payment_during_refund_review();
