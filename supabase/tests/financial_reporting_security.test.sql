begin;

select plan(26);

select has_table('public', 'subscription_payment_status_events', 'payment status event ledger exists');
select ok(
  not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'subscription_payment_status_events'
      and column_name = 'user_id'
  ),
  'The event ledger does not store a payer identifier'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.subscription_payment_status_events'::regclass),
  'RLS is enabled on the payment status ledger'
);
select ok(
  not has_table_privilege('anon', 'public.subscription_payment_status_events', 'SELECT'),
  'Anonymous clients cannot read payment status events'
);
select ok(
  not has_table_privilege('authenticated', 'public.subscription_payment_status_events', 'SELECT'),
  'Restaurant accounts cannot read central payment status events'
);
select ok(
  not has_table_privilege('authenticated', 'public.subscription_payment_status_events', 'INSERT'),
  'Restaurant accounts cannot forge payment status events'
);
select has_function(
  'public',
  'foodly_owner_financial_report',
  array['timestamp with time zone', 'timestamp with time zone'],
  'central financial report RPC exists'
);
select ok(
  not has_function_privilege('anon', 'public.foodly_owner_financial_report(timestamp with time zone,timestamp with time zone)', 'EXECUTE'),
  'Anonymous clients cannot call the financial report'
);
select ok(
  not has_function_privilege('authenticated', 'public.foodly_owner_financial_report(timestamp with time zone,timestamp with time zone)', 'EXECUTE'),
  'Authenticated restaurant accounts cannot call the financial report'
);
select ok(
  has_function_privilege('service_role', 'public.foodly_owner_financial_report(timestamp with time zone,timestamp with time zone)', 'EXECUTE'),
  'Only trusted server code can call the financial report'
);
select ok(
  exists (
    select 1 from pg_indexes
    where schemaname = 'public'
      and tablename = 'subscription_payment_status_events'
      and indexname = 'subscription_payment_status_events_time_status_idx'
  ),
  'Payment status events are indexed by event time and status'
);
select ok(
  exists (
    select 1 from pg_trigger
    where tgname = 'subscription_payment_status_events_capture'
      and tgrelid = 'public.subscription_payments'::regclass
      and not tgisinternal
  ),
  'Payment status changes are captured automatically'
);
select ok(
  exists (
    select 1 from pg_trigger
    where tgname = 'subscription_payment_status_events_no_update_delete'
      and tgrelid = 'public.subscription_payment_status_events'::regclass
      and not tgisinternal
  ),
  'Payment status history blocks row updates and deletes'
);
select ok(
  exists (
    select 1 from pg_trigger
    where tgname = 'subscription_payment_status_events_no_truncate'
      and tgrelid = 'public.subscription_payment_status_events'::regclass
      and not tgisinternal
  ),
  'Payment status history blocks truncate'
);

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  phone, phone_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data
)
values (
  'f1000000-0000-4000-8000-000000000001',
  '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'financial-report@foodly.test', 'not-a-real-password-hash',
  now(), '+989190000001', now(), now(), now(), '{}'::jsonb, '{}'::jsonb
);

insert into public.subscriptions (
  id, owner_user_id, restaurant_id, status, starts_at, expires_at
)
values (
  'f2000000-0000-4000-8000-000000000001',
  'f1000000-0000-4000-8000-000000000001',
  null,
  'active',
  now() - interval '1 day',
  now() + interval '30 days'
);

insert into public.subscription_payments (
  id, user_id, plan_id, subscription_id, plan_code_snapshot, plan_title_snapshot,
  duration_months, base_amount_toman, payable_amount_toman, amount_rial,
  status, paid_at
)
select
  'f3000000-0000-4000-8000-000000000001',
  'f1000000-0000-4000-8000-000000000001',
  sp.id,
  null,
  sp.code,
  sp.title,
  1,
  300000,
  300000,
  3000000,
  'failed',
  null
from public.subscription_plans sp
where sp.code = 'monthly';

insert into public.subscription_payments (
  id, user_id, plan_id, subscription_id, plan_code_snapshot, plan_title_snapshot,
  duration_months, base_amount_toman, payable_amount_toman, amount_rial,
  status, paid_at
)
select
  'f3000000-0000-4000-8000-000000000002',
  'f1000000-0000-4000-8000-000000000001',
  sp.id,
  'f2000000-0000-4000-8000-000000000001',
  sp.code,
  sp.title,
  1,
  300000,
  300000,
  3000000,
  'verified',
  now() - interval '1 hour'
from public.subscription_plans sp
where sp.code = 'monthly';

insert into public.subscription_payments (
  id, user_id, plan_id, subscription_id, plan_code_snapshot, plan_title_snapshot,
  duration_months, base_amount_toman, payable_amount_toman, amount_rial,
  status, paid_at
)
select
  'f3000000-0000-4000-8000-000000000003',
  'f1000000-0000-4000-8000-000000000001',
  sp.id,
  'f2000000-0000-4000-8000-000000000001',
  sp.code,
  sp.title,
  1,
  300000,
  300000,
  3000000,
  'verified',
  now()
from public.subscription_plans sp
where sp.code = 'monthly';

insert into public.subscription_refund_requests (
  user_id, subscription_id, payment_id, amount_toman, reason, status, reviewed_at, completed_at
)
values (
  'f1000000-0000-4000-8000-000000000001',
  'f2000000-0000-4000-8000-000000000001',
  'f3000000-0000-4000-8000-000000000003',
  300000,
  'درخواست بازپرداخت آزمایشی برای گزارش مالی',
  'completed',
  now(),
  now()
);

update public.subscription_payments
set status = 'refunded', updated_at = now()
where id = 'f3000000-0000-4000-8000-000000000003';

set local role service_role;
select set_config('request.jwt.claims','{"role":"service_role"}',true);
select set_config('request.jwt.claim.role','service_role',true);

select is(
  public.foodly_owner_financial_report(now() - interval '1 day', now() + interval '1 hour')->>'gross_received_toman',
  '600000',
  'Gross amount includes both verified payments even after a later refund'
);
select is(
  public.foodly_owner_financial_report(now() - interval '1 day', now() + interval '1 hour')->>'completed_refunds_toman',
  '300000',
  'Only completed refunds are counted as cash outflow'
);
select is(
  public.foodly_owner_financial_report(now() - interval '1 day', now() + interval '1 hour')->>'net_cash_flow_toman',
  '300000',
  'Net flow is gross verified payments less completed refunds'
);
select is(
  (public.foodly_owner_financial_report(now() - interval '1 day', now() + interval '1 hour')->>'successful_payment_count')::bigint,
  2::bigint,
  'Successful payment count includes verified and later-refunded payments'
);
select is(
  (public.foodly_owner_financial_report(now() - interval '1 day', now() + interval '1 hour')->>'repeat_payment_count')::bigint,
  1::bigint,
  'A later successful payment for the same payer is counted as repeat/renewal'
);
select is(
  (public.foodly_owner_financial_report(now() - interval '1 day', now() + interval '1 hour')->>'failed_payment_count')::bigint,
  1::bigint,
  'Failed payments are measured from the durable status event ledger'
);
select is(
  public.foodly_owner_financial_report(now() - interval '1 day', now() + interval '1 hour')->>'failed_payment_amount_toman',
  '300000',
  'Failed payment amount is preserved in the status event ledger'
);
select ok(
  not (
    public.foodly_owner_financial_report(now() - interval '1 day', now() + interval '1 hour') ? 'user_id'
  )
  and not (
    public.foodly_owner_financial_report(now() - interval '1 day', now() + interval '1 hour') ? 'payment_id'
  ),
  'Financial report returns aggregates without user or payment identifiers'
);

delete from public.subscription_payments
where id = 'f3000000-0000-4000-8000-000000000001';

select is(
  (
    select count(*)::bigint
    from public.subscription_payment_status_events
    where payment_id = 'f3000000-0000-4000-8000-000000000001'
      and to_status = 'failed'
  ),
  1::bigint,
  'A failed payment event remains after the old payment row is purged'
);

select throws_ok(
  $$update public.subscription_payment_status_events
    set amount_toman = 1
    where payment_id = 'f3000000-0000-4000-8000-000000000002'$$,
  '42501',
  'subscription_payment_status_events_are_append_only',
  'Payment status history cannot be rewritten'
);
select throws_ok(
  $$truncate table public.subscription_payment_status_events$$,
  '42501',
  'subscription_payment_status_events_are_append_only',
  'Payment status history cannot be truncated'
);

select throws_ok(
  $q$select public.foodly_owner_financial_report(now(), now() - interval '1 day')$q$,
  '22023',
  'invalid_financial_report_range',
  'Invalid financial report date ranges are rejected'
);

reset role;
select * from finish();
rollback;
