-- Stage 9.5: durable payment status history and owner-only financial aggregates.
-- All money values remain canonical Toman. Gateway confirmation is not bank settlement.

create table public.subscription_payment_status_events (
  id bigint generated always as identity primary key,
  payment_id uuid not null,
  user_id uuid not null,
  from_status public.subscription_payment_status,
  to_status public.subscription_payment_status not null,
  amount_toman bigint not null check (amount_toman > 0),
  occurred_at timestamptz not null default now()
);

create index subscription_payment_status_events_time_status_idx
  on public.subscription_payment_status_events (occurred_at desc, to_status);

create index subscription_payment_status_events_payment_idx
  on public.subscription_payment_status_events (payment_id, occurred_at);

alter table public.subscription_payment_status_events enable row level security;

revoke all on public.subscription_payment_status_events from public, anon, authenticated;
grant all on public.subscription_payment_status_events to service_role;
grant usage, select on sequence public.subscription_payment_status_events_id_seq to service_role;

-- Preserve the latest status that still exists for payments already in the system.
-- Failed rows deleted by the existing 30-day cleanup cannot be reconstructed.
insert into public.subscription_payment_status_events (
  payment_id, user_id, from_status, to_status, amount_toman, occurred_at
)
select
  sp.id,
  sp.user_id,
  null,
  sp.status,
  sp.payable_amount_toman,
  case
    when sp.status in ('verified', 'refund_approved', 'refunded')
      then coalesce(sp.paid_at, sp.updated_at, sp.created_at)
    when sp.status = 'failed'
      then coalesce(sp.updated_at, sp.created_at)
    else coalesce(sp.created_at, now())
  end
from public.subscription_payments sp;

create or replace function private.capture_subscription_payment_status_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and old.status is not distinct from new.status then
    return new;
  end if;

  insert into public.subscription_payment_status_events (
    payment_id,
    user_id,
    from_status,
    to_status,
    amount_toman,
    occurred_at
  )
  values (
    new.id,
    new.user_id,
    case when tg_op = 'INSERT' then null else old.status end,
    new.status,
    new.payable_amount_toman,
    case
      when tg_op = 'INSERT' then coalesce(new.created_at, now())
      when new.status in ('verified', 'refund_approved', 'refunded')
        then coalesce(new.paid_at, clock_timestamp())
      else clock_timestamp()
    end
  );

  return new;
end;
$$;

revoke all on function private.capture_subscription_payment_status_event()
  from public, anon, authenticated;

create trigger subscription_payment_status_events_capture
  after insert or update of status on public.subscription_payments
  for each row execute function private.capture_subscription_payment_status_event();

create or replace function private.reject_subscription_payment_status_event_mutation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  raise exception 'subscription_payment_status_events_are_append_only'
    using errcode = '42501';
end;
$$;

revoke all on function private.reject_subscription_payment_status_event_mutation()
  from public, anon, authenticated;

create trigger subscription_payment_status_events_no_update_delete
  before update or delete on public.subscription_payment_status_events
  for each row execute function private.reject_subscription_payment_status_event_mutation();

create trigger subscription_payment_status_events_no_truncate
  before truncate on public.subscription_payment_status_events
  for each statement execute function private.reject_subscription_payment_status_event_mutation();

create or replace function public.foodly_owner_financial_report(
  p_from timestamptz,
  p_to timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_previous_from timestamptz;
  v_report jsonb;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  if p_from is null
    or p_to is null
    or p_from >= p_to
    or p_to > now() + interval '1 day'
    or p_to - p_from > interval '366 days' then
    raise exception 'invalid_financial_report_range' using errcode = '22023';
  end if;

  v_previous_from := p_from - (p_to - p_from);

  select jsonb_build_object(
    'gross_received_toman',
    (
      select coalesce(sum(sp.payable_amount_toman), 0)::text
      from public.subscription_payments sp
      where sp.paid_at >= p_from
        and sp.paid_at < p_to
        and sp.status in ('verified', 'refund_approved', 'refunded')
    ),
    'completed_refunds_toman',
    (
      select coalesce(sum(rr.amount_toman), 0)::text
      from public.subscription_refund_requests rr
      where rr.status = 'completed'
        and rr.completed_at >= p_from
        and rr.completed_at < p_to
    ),
    'net_cash_flow_toman',
    (
      coalesce((
        select sum(sp.payable_amount_toman)
        from public.subscription_payments sp
        where sp.paid_at >= p_from
          and sp.paid_at < p_to
          and sp.status in ('verified', 'refund_approved', 'refunded')
      ), 0)
      -
      coalesce((
        select sum(rr.amount_toman)
        from public.subscription_refund_requests rr
        where rr.status = 'completed'
          and rr.completed_at >= p_from
          and rr.completed_at < p_to
      ), 0)
    )::text,
    'successful_payment_count',
    (
      select count(*)::bigint
      from public.subscription_payments sp
      where sp.paid_at >= p_from
        and sp.paid_at < p_to
        and sp.status in ('verified', 'refund_approved', 'refunded')
    ),
    'repeat_payment_count',
    (
      select count(*)::bigint
      from public.subscription_payments sp
      where sp.paid_at >= p_from
        and sp.paid_at < p_to
        and sp.status in ('verified', 'refund_approved', 'refunded')
        and exists (
          select 1
          from public.subscription_payments prior
          where prior.user_id = sp.user_id
            and prior.paid_at is not null
            and (prior.paid_at, prior.id) < (sp.paid_at, sp.id)
            and prior.status in ('verified', 'refund_approved', 'refunded')
        )
    ),
    'failed_payment_count',
    (
      select count(*)::bigint
      from (
        select pse.payment_id
        from public.subscription_payment_status_events pse
        where pse.to_status = 'failed'
          and pse.occurred_at >= p_from
          and pse.occurred_at < p_to
        group by pse.payment_id
      ) failed_payments
    ),
    'failed_payment_amount_toman',
    (
      select coalesce(sum(failed_payments.amount_toman), 0)::text
      from (
        select pse.payment_id, max(pse.amount_toman) as amount_toman
        from public.subscription_payment_status_events pse
        where pse.to_status = 'failed'
          and pse.occurred_at >= p_from
          and pse.occurred_at < p_to
        group by pse.payment_id
      ) failed_payments
    ),
    'pending_refund_count',
    (
      select count(*)::bigint
      from public.subscription_refund_requests rr
      where rr.status = 'pending'
    ),
    'pending_refund_amount_toman',
    (
      select coalesce(sum(rr.amount_toman), 0)::text
      from public.subscription_refund_requests rr
      where rr.status = 'pending'
    ),
    'approved_refund_count',
    (
      select count(*)::bigint
      from public.subscription_refund_requests rr
      where rr.status = 'approved'
    ),
    'approved_refund_amount_toman',
    (
      select coalesce(sum(rr.amount_toman), 0)::text
      from public.subscription_refund_requests rr
      where rr.status = 'approved'
    ),
    'previous',
    jsonb_build_object(
      'gross_received_toman',
      (
        select coalesce(sum(sp.payable_amount_toman), 0)::text
        from public.subscription_payments sp
        where sp.paid_at >= v_previous_from
          and sp.paid_at < p_from
          and sp.status in ('verified', 'refund_approved', 'refunded')
      ),
      'completed_refunds_toman',
      (
        select coalesce(sum(rr.amount_toman), 0)::text
        from public.subscription_refund_requests rr
        where rr.status = 'completed'
          and rr.completed_at >= v_previous_from
          and rr.completed_at < p_from
      ),
      'net_cash_flow_toman',
      (
        coalesce((
          select sum(sp.payable_amount_toman)
          from public.subscription_payments sp
          where sp.paid_at >= v_previous_from
            and sp.paid_at < p_from
            and sp.status in ('verified', 'refund_approved', 'refunded')
        ), 0)
        -
        coalesce((
          select sum(rr.amount_toman)
          from public.subscription_refund_requests rr
          where rr.status = 'completed'
            and rr.completed_at >= v_previous_from
            and rr.completed_at < p_from
        ), 0)
      )::text,
      'successful_payment_count',
      (
        select count(*)::bigint
        from public.subscription_payments sp
        where sp.paid_at >= v_previous_from
          and sp.paid_at < p_from
          and sp.status in ('verified', 'refund_approved', 'refunded')
      ),
      'repeat_payment_count',
      (
        select count(*)::bigint
        from public.subscription_payments sp
        where sp.paid_at >= v_previous_from
          and sp.paid_at < p_from
          and sp.status in ('verified', 'refund_approved', 'refunded')
          and exists (
            select 1
            from public.subscription_payments prior
            where prior.user_id = sp.user_id
              and prior.paid_at is not null
              and (prior.paid_at, prior.id) < (sp.paid_at, sp.id)
              and prior.status in ('verified', 'refund_approved', 'refunded')
          )
      ),
      'failed_payment_count',
      (
        select count(*)::bigint
        from (
          select pse.payment_id
          from public.subscription_payment_status_events pse
          where pse.to_status = 'failed'
            and pse.occurred_at >= v_previous_from
            and pse.occurred_at < p_from
          group by pse.payment_id
        ) failed_payments
      )
    ),
    'daily',
    coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'date', to_char(day_rows.day, 'YYYY-MM-DD'),
          'gross_toman', day_rows.gross_toman::text,
          'refunds_toman', day_rows.refunds_toman::text
        )
        order by day_rows.day
      )
      from (
        select
          days.day::date as day,
          coalesce((
            select sum(sp.payable_amount_toman)
            from public.subscription_payments sp
            where sp.paid_at >= (days.day at time zone 'Asia/Tehran')
              and sp.paid_at < ((days.day + interval '1 day') at time zone 'Asia/Tehran')
              and sp.status in ('verified', 'refund_approved', 'refunded')
          ), 0)::bigint as gross_toman,
          coalesce((
            select sum(rr.amount_toman)
            from public.subscription_refund_requests rr
            where rr.status = 'completed'
              and rr.completed_at >= (days.day at time zone 'Asia/Tehran')
              and rr.completed_at < ((days.day + interval '1 day') at time zone 'Asia/Tehran')
          ), 0)::bigint as refunds_toman
        from generate_series(
          ((p_from at time zone 'Asia/Tehran')::date)::timestamp,
          (((p_to - interval '1 microsecond') at time zone 'Asia/Tehran')::date)::timestamp,
          interval '1 day'
        ) as days(day)
      ) day_rows
    ), '[]'::jsonb),
    'plan_breakdown',
    coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'duration_months', plan_rows.duration_months,
          'title', plan_rows.title,
          'payment_count', plan_rows.payment_count,
          'gross_toman', plan_rows.gross_toman::text
        )
        order by plan_rows.duration_months
      )
      from (
        select
          sp.duration_months,
          max(sp.plan_title_snapshot) as title,
          count(*)::bigint as payment_count,
          sum(sp.payable_amount_toman)::bigint as gross_toman
        from public.subscription_payments sp
        where sp.paid_at >= p_from
          and sp.paid_at < p_to
          and sp.status in ('verified', 'refund_approved', 'refunded')
        group by sp.duration_months
      ) plan_rows
    ), '[]'::jsonb)
  )
  into v_report;

  return v_report;
end;
$$;

revoke all on function public.foodly_owner_financial_report(timestamptz, timestamptz)
  from public, anon, authenticated;
grant execute on function public.foodly_owner_financial_report(timestamptz, timestamptz)
  to service_role;
