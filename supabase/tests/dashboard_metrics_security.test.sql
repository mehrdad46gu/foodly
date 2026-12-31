begin;

select plan(8);

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  phone, phone_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data
)
values
(
  '81000000-0000-4000-8000-000000000001',
  '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'dashboard-manager@foodly.test', 'not-a-real-password-hash',
  now(), '+989150000101', now(), now(), now(), '{}'::jsonb, '{}'::jsonb
),
(
  '81000000-0000-4000-8000-000000000002',
  '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'dashboard-cashier@foodly.test', 'not-a-real-password-hash',
  now(), '+989150000102', now(), now(), now(), '{}'::jsonb, '{}'::jsonb
);

insert into public.profiles (id, phone_e164, phone_verified_at, account_status)
values
('81000000-0000-4000-8000-000000000001', '+989150000101', now(), 'active'),
('81000000-0000-4000-8000-000000000002', '+989150000102', now(), 'active')
on conflict (id) do update
set phone_e164 = excluded.phone_e164,
    phone_verified_at = excluded.phone_verified_at,
    account_status = 'active';

insert into public.restaurants (id, owner_user_id, name, slug, status)
values (
  '82000000-0000-4000-8000-000000000001',
  '81000000-0000-4000-8000-000000000001',
  'کافه آزمون داشبورد',
  'dashboard-metrics-test',
  'active'
);

insert into public.restaurant_members (restaurant_id, user_id, role, status, joined_at)
values
('82000000-0000-4000-8000-000000000001','81000000-0000-4000-8000-000000000001','manager','active',now()),
('82000000-0000-4000-8000-000000000001','81000000-0000-4000-8000-000000000002','cashier','active',now());

-- Mirror the active subscription required by the real restaurant workspace.
insert into public.subscriptions (owner_user_id, restaurant_id, status, starts_at, expires_at)
values (
  '81000000-0000-4000-8000-000000000001',
  '82000000-0000-4000-8000-000000000001',
  'active', now() - interval '1 day', now() + interval '30 days'
);

insert into public.trusted_devices (id, user_id, token_hash, device_name, user_agent)
values
('83000000-0000-4000-8000-000000000001','81000000-0000-4000-8000-000000000001',repeat('a',64),'Manager device','pgTAP'),
('83000000-0000-4000-8000-000000000002','81000000-0000-4000-8000-000000000002',repeat('b',64),'Cashier device','pgTAP');

insert into public.device_sessions (
  user_id, session_id, trusted_device_id, device_name, user_agent
)
values
('81000000-0000-4000-8000-000000000001','84000000-0000-4000-8000-000000000001','83000000-0000-4000-8000-000000000001','Manager device','pgTAP'),
('81000000-0000-4000-8000-000000000002','84000000-0000-4000-8000-000000000002','83000000-0000-4000-8000-000000000002','Cashier device','pgTAP');

insert into public.menu_categories (id, restaurant_id, name)
values ('85000000-0000-4000-8000-000000000001','82000000-0000-4000-8000-000000000001','نوشیدنی');

insert into public.menu_items (
  id, restaurant_id, category_id, name, price_toman, is_available
)
values (
  '86000000-0000-4000-8000-000000000001',
  '82000000-0000-4000-8000-000000000001',
  '85000000-0000-4000-8000-000000000001',
  'قهوهٔ آزمون', 100000, true
);

insert into public.dining_tables (id, restaurant_id, label)
values ('87000000-0000-4000-8000-000000000001','82000000-0000-4000-8000-000000000001','میز آزمون');

insert into public.orders (
  id, restaurant_id, table_id, local_order_date, order_number, status,
  customer_name, customer_phone_e164, customer_access_token_hash,
  idempotency_key, total_toman, created_at
)
values
(
  '88000000-0000-4000-8000-000000000001',
  '82000000-0000-4000-8000-000000000001',
  '87000000-0000-4000-8000-000000000001',
  (now() at time zone 'Asia/Tehran')::date, 1, 'registered',
  'مشتری اول', '+989160000101', repeat('c',64),
  '89000000-0000-4000-8000-000000000001', 300000, now()
),
(
  '88000000-0000-4000-8000-000000000002',
  '82000000-0000-4000-8000-000000000001',
  '87000000-0000-4000-8000-000000000001',
  (now() at time zone 'Asia/Tehran')::date, 2, 'confirmed',
  'مشتری دوم', '+989160000102', repeat('d',64),
  '89000000-0000-4000-8000-000000000002', 100000, now()
);

insert into public.inventory_ingredients (
  id, restaurant_id, name, unit, on_hand_quantity, reorder_threshold, average_unit_cost_toman
)
values
('8a000000-0000-4000-8000-000000000001','82000000-0000-4000-8000-000000000001','قهوه سبز','g',1,2,10000),
('8a000000-0000-4000-8000-000000000002','82000000-0000-4000-8000-000000000001','شیر','ml',10,2,500);

insert into public.member_permission_overrides (
  restaurant_id, user_id, permission_key, allowed, updated_by
)
values
('82000000-0000-4000-8000-000000000001','81000000-0000-4000-8000-000000000002','menu.view',false,'81000000-0000-4000-8000-000000000001'),
('82000000-0000-4000-8000-000000000001','81000000-0000-4000-8000-000000000002','orders.view',false,'81000000-0000-4000-8000-000000000001'),
('82000000-0000-4000-8000-000000000001','81000000-0000-4000-8000-000000000002','inventory.view',false,'81000000-0000-4000-8000-000000000001');

select ok(
  not has_function_privilege('anon', 'public.get_restaurant_dashboard_metrics()', 'EXECUTE'),
  'Anonymous users cannot execute dashboard metrics'
);

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"81000000-0000-4000-8000-000000000001","role":"authenticated","session_id":"84000000-0000-4000-8000-000000000001"}',true);
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claim.role','authenticated',true);

-- Diagnostic context for the permission gate; kept visible in CI test output.
select
  auth.uid() as debug_user_id,
  auth.jwt() ->> 'session_id' as debug_session_id,
  (select rm.restaurant_id from public.restaurant_members rm
   where rm.user_id = auth.uid() and rm.status = 'active' limit 1) as debug_restaurant_id,
  private.current_session_is_active() as debug_session_active,
  private.has_permission('82000000-0000-4000-8000-000000000001', 'dashboard.view')
    as debug_dashboard_permission;

select is(
  (public.get_restaurant_dashboard_metrics() ->> 'categories_count')::bigint,
  1::bigint,
  'Dashboard returns the category count'
);
select is(
  (public.get_restaurant_dashboard_metrics() ->> 'items_count')::bigint,
  1::bigint,
  'Dashboard returns the item count'
);
select is(
  (public.get_restaurant_dashboard_metrics() ->> 'active_tables_count')::bigint,
  1::bigint,
  'Dashboard returns active tables only'
);
select is(
  (public.get_restaurant_dashboard_metrics() ->> 'active_orders_count')::bigint,
  2::bigint,
  'Dashboard counts all active orders without a recent-order list limit'
);
select is(
  (public.get_restaurant_dashboard_metrics() ->> 'low_stock_count')::bigint,
  1::bigint,
  'Dashboard counts active ingredients at or below their reorder threshold'
);
select ok(
  not (public.get_restaurant_dashboard_metrics() ? 'customer_phone_e164'),
  'Aggregate dashboard response does not expose customer contact fields'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"81000000-0000-4000-8000-000000000002","role":"authenticated","session_id":"84000000-0000-4000-8000-000000000002"}',true);
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claim.role','authenticated',true);

select ok(
  public.get_restaurant_dashboard_metrics() -> 'categories_count' = 'null'::jsonb
  and public.get_restaurant_dashboard_metrics() -> 'items_count' = 'null'::jsonb
  and public.get_restaurant_dashboard_metrics() -> 'active_orders_count' = 'null'::jsonb
  and public.get_restaurant_dashboard_metrics() -> 'low_stock_count' = 'null'::jsonb
  and public.get_restaurant_dashboard_metrics() ->> 'active_tables_count' = '1',
  'Permission overrides hide restricted counters while preserving permitted metrics'
);

reset role;
select * from finish();
rollback;
