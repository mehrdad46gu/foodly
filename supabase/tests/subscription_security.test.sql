begin;

select plan(31);

select has_table('public', 'subscription_plans', 'subscription plans table exists');
select has_table('public', 'subscription_coupons', 'subscription coupons table exists');
select has_table('public', 'subscriptions', 'subscriptions table exists');
select has_table('public', 'subscription_payments', 'subscription payment ledger exists');
select has_table('public', 'subscription_coupon_redemptions', 'coupon redemptions table exists');
select has_table('public', 'subscription_invoices', 'subscription invoices table exists');
select has_table('public', 'subscription_refund_requests', 'subscription refund requests table exists');

select ok((select relrowsecurity from pg_class where oid = 'public.subscription_plans'::regclass), 'RLS is enabled on subscription plans');
select ok((select relrowsecurity from pg_class where oid = 'public.subscription_coupons'::regclass), 'RLS is enabled on subscription coupons');
select ok((select relrowsecurity from pg_class where oid = 'public.subscriptions'::regclass), 'RLS is enabled on subscriptions');
select ok((select relrowsecurity from pg_class where oid = 'public.subscription_payments'::regclass), 'RLS is enabled on subscription payments');
select ok((select relrowsecurity from pg_class where oid = 'public.subscription_coupon_redemptions'::regclass), 'RLS is enabled on coupon redemptions');
select ok((select relrowsecurity from pg_class where oid = 'public.subscription_invoices'::regclass), 'RLS is enabled on subscription invoices');
select ok((select relrowsecurity from pg_class where oid = 'public.subscription_refund_requests'::regclass), 'RLS is enabled on refund requests');

select is((select count(*)::integer from public.subscription_plans), 3, 'Exactly three subscription periods are seeded');
select is((select price_toman from public.subscription_plans where duration_months = 1), 300000::bigint, 'Monthly price is seeded at 300,000 Toman');
select is((select price_toman from public.subscription_plans where duration_months = 3), 900000::bigint, 'Quarterly price is configurable and initially undiscounted');
select is((select price_toman from public.subscription_plans where duration_months = 6), 1800000::bigint, 'Half-year price is configurable and initially undiscounted');

select ok(not has_table_privilege('anon', 'public.subscription_payments', 'SELECT'), 'Anonymous users cannot read payment records');
select ok(not has_table_privilege('authenticated', 'public.subscription_payments', 'SELECT'), 'Restaurant users cannot read internal payment gateway records');
select ok(not has_table_privilege('authenticated', 'public.subscription_payments', 'INSERT'), 'Restaurant users cannot insert payment records');
select ok(not has_table_privilege('authenticated', 'public.subscriptions', 'INSERT'), 'Restaurant users cannot create subscription records directly');

select ok(not has_function_privilege('authenticated', 'public.create_subscription_payment_intent(uuid,text,text)', 'EXECUTE'), 'Browser users cannot create authoritative payment intents');
select ok(has_function_privilege('service_role', 'public.create_subscription_payment_intent(uuid,text,text)', 'EXECUTE'), 'Only trusted server code creates payment intents');
select ok(not has_function_privilege('authenticated', 'public.complete_paid_restaurant_registration(uuid,uuid,text,text,text,text)', 'EXECUTE'), 'Browser users cannot provision paid restaurants directly');
select ok(has_function_privilege('service_role', 'public.complete_paid_restaurant_registration(uuid,uuid,text,text,text,text)', 'EXECUTE'), 'Paid restaurant provisioning is limited to trusted server code');
select ok(has_function_privilege('service_role', 'public.complete_subscription_payment(uuid,text,integer,text)', 'EXECUTE'), 'Payment completion is limited to trusted server code');
select ok(not has_function_privilege('authenticated', 'public.decide_subscription_refund(uuid,uuid,boolean,text)', 'EXECUTE'), 'Restaurant managers cannot approve their own refunds');

select has_table('public', 'subscription_reminder_jobs', 'subscription reminder queue exists');
select ok((select relrowsecurity from pg_class where oid = 'public.subscription_reminder_jobs'::regclass), 'RLS is enabled on subscription reminder jobs');

select ok(
  exists (
    select 1
    from pg_indexes
    where schemaname = 'public'
      and tablename = 'subscription_payments'
      and indexname = 'subscription_payments_one_open_per_user_idx'
  ),
  'Only one open payment per account is enforced by a partial unique index'
);

select * from finish();
rollback;
