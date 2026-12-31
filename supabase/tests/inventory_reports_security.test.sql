begin;

select plan(25);

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  phone, phone_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data
)
values
(
  '71000000-0000-4000-8000-000000000001',
  '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'inventory-manager@foodly.test', 'not-a-real-password-hash',
  now(), '+989150000001', now(), now(), now(), '{}'::jsonb, '{}'::jsonb
),
(
  '71000000-0000-4000-8000-000000000002',
  '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'inventory-cashier@foodly.test', 'not-a-real-password-hash',
  now(), '+989150000002', now(), now(), now(), '{}'::jsonb, '{}'::jsonb
);

insert into public.profiles (id, phone_e164, phone_verified_at, account_status)
values
('71000000-0000-4000-8000-000000000001', '+989150000001', now(), 'active'),
('71000000-0000-4000-8000-000000000002', '+989150000002', now(), 'active')
on conflict (id) do update
set phone_e164 = excluded.phone_e164,
    phone_verified_at = excluded.phone_verified_at,
    account_status = 'active';

insert into public.restaurants (id, owner_user_id, name, slug, status)
values (
  '72000000-0000-4000-8000-000000000001',
  '71000000-0000-4000-8000-000000000001',
  'کافه آزمون انبار',
  'inventory-report-test',
  'active'
);

insert into public.restaurant_members (restaurant_id, user_id, role, status, joined_at)
values
(
  '72000000-0000-4000-8000-000000000001',
  '71000000-0000-4000-8000-000000000001',
  'manager', 'active', now()
),
(
  '72000000-0000-4000-8000-000000000001',
  '71000000-0000-4000-8000-000000000002',
  'cashier', 'active', now()
);

insert into public.subscriptions (owner_user_id, restaurant_id, status, starts_at, expires_at)
values (
  '71000000-0000-4000-8000-000000000001',
  '72000000-0000-4000-8000-000000000001',
  'active', now() - interval '1 day', now() + interval '30 days'
);

insert into public.trusted_devices (id, user_id, token_hash, device_name, user_agent)
values
('73000000-0000-4000-8000-000000000001','71000000-0000-4000-8000-000000000001',repeat('a',64),'Manager device','pgTAP'),
('73000000-0000-4000-8000-000000000002','71000000-0000-4000-8000-000000000002',repeat('b',64),'Cashier device','pgTAP');

insert into public.device_sessions (
  user_id, session_id, trusted_device_id, device_name, user_agent
)
values
('71000000-0000-4000-8000-000000000001','74000000-0000-4000-8000-000000000001','73000000-0000-4000-8000-000000000001','Manager device','pgTAP'),
('71000000-0000-4000-8000-000000000002','74000000-0000-4000-8000-000000000002','73000000-0000-4000-8000-000000000002','Cashier device','pgTAP');

insert into public.menu_categories (id, restaurant_id, name)
values ('75000000-0000-4000-8000-000000000001','72000000-0000-4000-8000-000000000001','نوشیدنی');

insert into public.menu_items (
  id, restaurant_id, category_id, name, price_toman, is_available
)
values (
  '76000000-0000-4000-8000-000000000001',
  '72000000-0000-4000-8000-000000000001',
  '75000000-0000-4000-8000-000000000001',
  'قهوهٔ آزمون', 100000, true
);

insert into public.dining_tables (id, restaurant_id, label)
values ('77000000-0000-4000-8000-000000000001','72000000-0000-4000-8000-000000000001','میز آزمون');

insert into public.orders (
  id, restaurant_id, table_id, local_order_date, order_number, status,
  customer_name, customer_phone_e164, customer_access_token_hash,
  idempotency_key, total_toman, created_at
)
values
(
  '78000000-0000-4000-8000-000000000001',
  '72000000-0000-4000-8000-000000000001',
  '77000000-0000-4000-8000-000000000001',
  (now() at time zone 'Asia/Tehran')::date, 1, 'registered',
  'مشتری اول', '+989160000001', repeat('c',64),
  '79000000-0000-4000-8000-000000000001', 300000, now()
),
(
  '78000000-0000-4000-8000-000000000002',
  '72000000-0000-4000-8000-000000000001',
  '77000000-0000-4000-8000-000000000001',
  (now() at time zone 'Asia/Tehran')::date, 2, 'registered',
  'مشتری دوم', '+989160000002', repeat('d',64),
  '79000000-0000-4000-8000-000000000002', 100000, now()
);

insert into public.order_items (
  id, restaurant_id, order_id, menu_item_id,
  item_name, unit_price_toman, quantity, line_total_toman,
  preparation_status
)
values
(
  '7a000000-0000-4000-8000-000000000001',
  '72000000-0000-4000-8000-000000000001',
  '78000000-0000-4000-8000-000000000001',
  '76000000-0000-4000-8000-000000000001',
  'قهوهٔ آزمون', 100000, 3, 300000, 'waiting'
),
(
  '7a000000-0000-4000-8000-000000000002',
  '72000000-0000-4000-8000-000000000001',
  '78000000-0000-4000-8000-000000000002',
  '76000000-0000-4000-8000-000000000001',
  'قهوهٔ آزمون', 100000, 1, 100000, 'waiting'
);

select ok(
  not has_table_privilege('anon', 'public.inventory_ingredients', 'SELECT')
  and not has_table_privilege('authenticated', 'public.inventory_ingredients', 'SELECT'),
  'Inventory ingredients cannot be read directly through the Data API'
);

select ok(
  not has_table_privilege('authenticated', 'public.inventory_movements', 'INSERT')
  and not has_table_privilege('authenticated', 'public.restaurant_expenses', 'SELECT'),
  'Stock ledger and financial expenses cannot be directly accessed'
);

select ok(
  has_function_privilege('authenticated', 'public.get_operational_reports(date,date)', 'EXECUTE'),
  'Authenticated restaurant operators can call operational reports'
);

select ok(
  not has_function_privilege('anon', 'public.list_inventory_ingredients()', 'EXECUTE'),
  'Anonymous clients cannot execute inventory RPCs'
);

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"71000000-0000-4000-8000-000000000001","role":"authenticated","session_id":"74000000-0000-4000-8000-000000000001"}',true);
select set_config('request.jwt.claim.sub','71000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claim.role','authenticated',true);

select set_config(
  'test.ingredient_id',
  public.create_inventory_ingredient('قهوهٔ سبز','g',2,6,10000)::text,
  true
);

select is(
  (public.list_inventory_ingredients() -> 0 ->> 'on_hand_quantity')::numeric,
  6::numeric,
  'Manager can create ingredients with opening inventory'
);

select is(
  public.save_menu_item_recipe(
    '76000000-0000-4000-8000-000000000001',
    current_setting('test.ingredient_id')::uuid,
    3
  ),
  true,
  'Manager can define recipe quantity per menu item'
);

select throws_ok(
  $$select public.confirm_restaurant_order('78000000-0000-4000-8000-000000000001')$$,
  '23514',
  'insufficient_inventory',
  'Order confirmation is blocked when recipe ingredients are insufficient'
);

select is(
  (public.list_inventory_ingredients() -> 0 ->> 'on_hand_quantity')::numeric,
  6::numeric,
  'Failed confirmation does not change ingredient balance'
);

select is(
  public.record_inventory_purchase(
    current_setting('test.ingredient_id')::uuid,
    6,
    120000,
    'خرید آزمون'
  ),
  true,
  'Manager can record a purchase and weighted average cost'
);

select is(
  public.confirm_restaurant_order('78000000-0000-4000-8000-000000000001'),
  true,
  'Order confirmation consumes recipe stock'
);

select is(
  (public.list_inventory_ingredients() -> 0 ->> 'on_hand_quantity')::numeric,
  3::numeric,
  'Stock balance decreases by recipe quantity multiplied by order quantity'
);

select is(
  public.deliver_restaurant_order('78000000-0000-4000-8000-000000000001'),
  true,
  'Order with ready items can be delivered'
);

select is(
  (select sales_count from public.menu_items where id = '76000000-0000-4000-8000-000000000001'),
  3::bigint,
  'Popularity count increases after delivery'
);

select is(
  ((public.get_operational_reports(
    (now() at time zone 'Asia/Tehran')::date,
    (now() at time zone 'Asia/Tehran')::date
  ) -> 'summary' ->> 'delivered_orders')::integer),
  1,
  'Operational reports count delivered orders only'
);

select is(
  ((public.get_operational_reports(
    (now() at time zone 'Asia/Tehran')::date,
    (now() at time zone 'Asia/Tehran')::date
  ) -> 'summary' ->> 'sales_toman')::bigint),
  300000::bigint,
  'Operational sales exclude registered and non-delivered orders'
);

select ok(
  (public.list_inventory_movements(
    current_setting('test.ingredient_id')::uuid, 20
  ) @> jsonb_build_array(jsonb_build_object('movement_type','order_consumption'))),
  'Inventory history records order consumption'
);

select is(
  public.confirm_restaurant_order('78000000-0000-4000-8000-000000000002'),
  true,
  'A second order can consume the remaining recipe quantity'
);

select is(
  (public.list_inventory_ingredients() -> 0 ->> 'on_hand_quantity')::numeric,
  0::numeric,
  'Second order can consume stock down to zero without going negative'
);

select is(
  public.cancel_restaurant_order('78000000-0000-4000-8000-000000000002','لغو آزمون'),
  true,
  'Manager cancellation is accepted for a confirmed order'
);

select is(
  (public.list_inventory_ingredients() -> 0 ->> 'on_hand_quantity')::numeric,
  3::numeric,
  'Manager cancellation restores stock through a compensating movement'
);

select set_config(
  'test.expense_id',
  public.record_restaurant_expense(
    (now() at time zone 'Asia/Tehran')::date,
    'supplies',
    'هزینهٔ آزمایشی',
    20000
  )::text,
  true
);

select is(
  (public.get_financial_reports(
    (now() at time zone 'Asia/Tehran')::date,
    (now() at time zone 'Asia/Tehran')::date
  ) ->> 'sales_toman')::bigint,
  300000::bigint,
  'Financial revenue uses delivered orders only'
);

select is(
  (public.get_financial_reports(
    (now() at time zone 'Asia/Tehran')::date,
    (now() at time zone 'Asia/Tehran')::date
  ) ->> 'cost_of_goods_toman')::numeric,
  135000::numeric,
  'Cost of goods uses the weighted ingredient cost captured at consumption time'
);

select is(
  (public.get_financial_reports(
    (now() at time zone 'Asia/Tehran')::date,
    (now() at time zone 'Asia/Tehran')::date
  ) ->> 'estimated_profit_toman')::numeric,
  145000::numeric,
  'Estimated profit subtracts delivered-order ingredient cost and recorded expenses'
);

select set_config('request.jwt.claims','{"sub":"71000000-0000-4000-8000-000000000002","role":"authenticated","session_id":"74000000-0000-4000-8000-000000000002"}',true);
select set_config('request.jwt.claim.sub','71000000-0000-4000-8000-000000000002',true);

select ok(
  jsonb_typeof(public.get_operational_reports(
    (now() at time zone 'Asia/Tehran')::date,
    (now() at time zone 'Asia/Tehran')::date
  )) = 'object',
  'Cashier can view operational reports by default'
);

select throws_ok(
  $$select public.get_financial_reports((now() at time zone 'Asia/Tehran')::date,(now() at time zone 'Asia/Tehran')::date)$$,
  '42501',
  'manager_permission_required',
  'Cashier cannot access confidential financial reports'
);

reset role;
select * from finish();
rollback;
