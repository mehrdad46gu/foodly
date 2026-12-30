-- Stage 4 guardrail: one open subscription charge per account at a time.
-- The trigger provides a readable error; the partial unique index is the
-- concurrency-safe final invariant even if two requests race.

create or replace function private.prevent_duplicate_open_subscription_payment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status in ('created', 'gateway_pending', 'review_required')
    and exists (
      select 1
      from public.subscription_payments sp
      where sp.user_id = new.user_id
        and sp.status in ('created', 'gateway_pending', 'review_required')
    ) then
    raise exception 'subscription_payment_in_progress'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

revoke all on function private.prevent_duplicate_open_subscription_payment()
  from public, anon, authenticated;

create trigger subscription_payments_prevent_duplicate_open
  before insert on public.subscription_payments
  for each row execute function private.prevent_duplicate_open_subscription_payment();

create unique index subscription_payments_one_open_per_user_idx
  on public.subscription_payments (user_id)
  where status in ('created', 'gateway_pending', 'review_required');
