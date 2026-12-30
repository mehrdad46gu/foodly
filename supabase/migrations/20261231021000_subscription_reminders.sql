-- Stage 4 follow-up: retry cleanup and scheduled subscription reminders.

alter table public.subscription_plans
  drop constraint if exists subscription_plans_discount_percent_check;
alter table public.subscription_plans
  add constraint subscription_plans_discount_percent_check
  check (discount_percent between 0 and 99);

alter table public.subscription_coupons
  drop constraint if exists subscription_coupons_discount_value_check;
alter table public.subscription_coupons
  add constraint subscription_coupons_discount_value_check
  check (
    (discount_type = 'percent' and discount_value between 1 and 99)
    or (discount_type = 'fixed_toman' and discount_value > 0)
  );

create or replace function public.mark_subscription_payment_intent_failed(
  p_user_id uuid,
  p_payment_id uuid,
  p_gateway_code integer default null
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

  update public.subscription_payments
  set status = 'failed',
      gateway_code = p_gateway_code,
      updated_at = now()
  where id = p_payment_id
    and user_id = p_user_id
    and status = 'created';

  if not found then
    return false;
  end if;

  update public.subscription_coupon_redemptions
  set status = 'released',
      reserved_until = null,
      updated_at = now()
  where payment_id = p_payment_id
    and status = 'reserved';

  return true;
end;
$$;

create table public.subscription_reminder_jobs (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.subscriptions(id) on delete cascade,
  owner_user_id uuid not null references auth.users(id) on delete restrict,
  reminder_type text not null check (reminder_type in ('three_days', 'one_hour')),
  subscription_expires_at timestamptz not null,
  scheduled_for timestamptz not null,
  status text not null default 'pending'
    check (status in ('pending', 'processing', 'sent', 'failed', 'cancelled')),
  attempts smallint not null default 0 check (attempts between 0 and 10),
  last_error text check (last_error is null or char_length(last_error) <= 500),
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (subscription_id, reminder_type, subscription_expires_at)
);

create index subscription_reminder_jobs_due_idx
  on public.subscription_reminder_jobs (scheduled_for, created_at)
  where status = 'pending';

alter table public.subscription_reminder_jobs enable row level security;
revoke all on public.subscription_reminder_jobs from public, anon, authenticated;

create or replace function private.sync_subscription_reminder_jobs()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if old.expires_at is distinct from new.expires_at
      or old.status is distinct from new.status then
      update public.subscription_reminder_jobs
      set status = 'cancelled',
          updated_at = now()
      where subscription_id = new.id
        and status in ('pending', 'processing')
        and subscription_expires_at is distinct from new.expires_at;
    end if;
  end if;

  if new.status = 'active' then
    insert into public.subscription_reminder_jobs (
      subscription_id, owner_user_id, reminder_type,
      subscription_expires_at, scheduled_for
    )
    values
      (new.id, new.owner_user_id, 'three_days', new.expires_at, new.expires_at - interval '3 days'),
      (new.id, new.owner_user_id, 'one_hour', new.expires_at, new.expires_at - interval '1 hour')
    on conflict (subscription_id, reminder_type, subscription_expires_at) do nothing;
  else
    update public.subscription_reminder_jobs
    set status = 'cancelled', updated_at = now()
    where subscription_id = new.id
      and status in ('pending', 'processing');
  end if;

  return new;
end;
$$;

revoke all on function private.sync_subscription_reminder_jobs() from public, anon, authenticated;

create trigger subscriptions_sync_reminders
  after insert or update of expires_at, status
  on public.subscriptions
  for each row execute function private.sync_subscription_reminder_jobs();

create or replace function public.claim_due_subscription_reminder_jobs(
  p_limit integer default 50
)
returns table (
  job_id uuid,
  subscription_id uuid,
  owner_user_id uuid,
  reminder_type text,
  subscription_expires_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.role() <> 'service_role' then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  if p_limit is null or p_limit < 1 or p_limit > 200 then
    raise exception 'invalid_batch_size' using errcode = '22023';
  end if;

  return query
  with due as (
    select j.id
    from public.subscription_reminder_jobs j
    join public.subscriptions s on s.id = j.subscription_id
    where j.status = 'pending'
      and j.scheduled_for <= now()
      and j.subscription_expires_at = s.expires_at
      and s.status = 'active'
      and s.expires_at > now()
      and j.attempts < 10
    order by j.scheduled_for, j.created_at
    for update of j skip locked
    limit p_limit
  )
  update public.subscription_reminder_jobs j
  set status = 'processing',
      attempts = attempts + 1,
      updated_at = now()
  from due
  where j.id = due.id
  returning j.id, j.subscription_id, j.owner_user_id, j.reminder_type, j.subscription_expires_at;
end;
$$;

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
      last_error = case when p_sent then null else left(coalesce(p_error, 'send_failed'), 500) end,
      sent_at = case when p_sent then now() else null end,
      updated_at = now()
  where id = p_job_id
    and status = 'processing';

  return found;
end;
$$;

revoke all on function public.mark_subscription_payment_intent_failed(uuid, uuid, integer)
  from public, anon, authenticated;
revoke all on function public.claim_due_subscription_reminder_jobs(integer)
  from public, anon, authenticated;
revoke all on function public.finish_subscription_reminder_job(uuid, boolean, text)
  from public, anon, authenticated;

grant execute on function public.mark_subscription_payment_intent_failed(uuid, uuid, integer)
  to service_role;
grant execute on function public.claim_due_subscription_reminder_jobs(integer)
  to service_role;
grant execute on function public.finish_subscription_reminder_job(uuid, boolean, text)
  to service_role;
