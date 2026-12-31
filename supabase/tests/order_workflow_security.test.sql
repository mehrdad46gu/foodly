begin;

select plan(85);

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  phone, phone_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data
)
values
(
  '60000000-0000-4000-8000-000000000001',
  '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'order-manager@foodly.test', 'not-a-real-password-hash',
  now(), '+989130000001', now(), now(), now(), '{}'::jsonb, '{}'::jsonb
),
(
  '60000000-0000-4000-8000-000000000002',
  '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'station-a@foodly.test', 'not-a-real-password-hash',
  now(), '+989130000002', now(), now(), now(), '{}'::jsonb, '{}'::jsonb
),
(
  '60000000-0000-4000-8000-000000000003',
  '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'station-b@foodly.test', 'not-a-real-password-hash',
  now(), '+989130000003', now(), now(), now(), '{}'::jsonb, '{}'::jsonb
),
(
  '60000000-0000-4000-8000-000000000004',
  '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'order-cashier@foodly.test', 'not-a-real-password-hash',
  now(), '+989130000004', now(), now(), now(), '{}'::jsonb, '{}'::jsonb
);

insert into public.restaurants (id, owner_user_id, name, slug, status)
values (
  '61000000-0000-4000-8000-000000000001',
  '60000000-0000-4000-8000-000000000001',
  'کافه آزمون سفارش',
  'order-flow-test',
  'active'
);

insert into public.preparation_stations (id, restaurant_id, name, slug)
values
('63000000-0000-4000-8000-000000000001','61000000-0000-4000-8000-000000000001','آشپزخانه الف','kitchen-a'),
('63000000-0000-4000-8000-000000000002','61000000-0000-4000-8000-000000000001','آشپزخانه ب','kitchen-b');

insert into public.restaurant_members (restaurant_id, user_id, role, status, station_id, joined_at)
values
(
  '61000000-0000-4000-8000-000000000001',
  '60000000-0000-4000-8000-000000000001',
  'manager', 'active', null, now()
),
(
  '61000000-0000-4000-8000-000000000001',
  '60000000-0000-4000-8000-000000000002',
  'station', 'active', '63000000-0000-4000-8000-000000000001', now()
),
(
  '61000000-0000-4000-8000-000000000001',
  '60000000-0000-4000-8000-000000000003',
  'station', 'active', '63000000-0000-4000-8000-000000000002', now()
),
(
  '61000000-0000-4000-8000-000000000001',
  '60000000-0000-4000-8000-000000000004',
  'cashier', 'active', null, now()
);

insert into public.subscriptions (owner_user_id, restaurant_id, status, starts_at, expires_at)
values (
  '60000000-0000-4000-8000-000000000001',
  '61000000-0000-4000-8000-000000000001',
  'active', now() - interval '1 day', now() + interval '30 days'
);

insert into public.trusted_devices (id, user_id, token_hash, device_name, user_agent)
values
('62500000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001',repeat('a',64),'manager device','test'),
('62500000-0000-4000-8000-000000000002','60000000-0000-4000-8000-000000000002',repeat('b',64),'station A device','test'),
('62500000-0000-4000-8000-000000000003','60000000-0000-4000-8000-000000000003',repeat('c',64),'station B device','test'),
('62500000-0000-4000-8000-000000000004','60000000-0000-4000-8000-000000000004',repeat('f',64),'cashier device','test');

insert into public.device_sessions (user_id, session_id, trusted_device_id, device_name, user_agent)
values
('60000000-0000-4000-8000-000000000001','62000000-0000-4000-8000-000000000001','62500000-0000-4000-8000-000000000001','manager device','test'),
('60000000-0000-4000-8000-000000000002','62000000-0000-4000-8000-000000000002','62500000-0000-4000-8000-000000000002','station A device','test'),
('60000000-0000-4000-8000-000000000003','62000000-0000-4000-8000-000000000003','62500000-0000-4000-8000-000000000003','station B device','test'),
('60000000-0000-4000-8000-000000000004','62000000-0000-4000-8000-000000000004','62500000-0000-4000-8000-000000000004','cashier device','test');

insert into public.restaurant_settings (restaurant_id, ordering_enabled, public_menu_enabled)
values ('61000000-0000-4000-8000-000000000001', true, true)
on conflict (restaurant_id) do update
set ordering_enabled = true, public_menu_enabled = true;

update public.restaurant_business_hours
set is_closed = false, opens_at = '00:00', closes_at = '23:59'
where restaurant_id = '61000000-0000-4000-8000-000000000001';

insert into public.menu_categories (id, restaurant_id, name)
values ('64000000-0000-4000-8000-000000000001','61000000-0000-4000-8000-000000000001','غذا');

insert into public.menu_items (
  id, restaurant_id, category_id, station_id, name, price_toman, is_available
)
values
('65000000-0000-4000-8000-000000000001','61000000-0000-4000-8000-000000000001','64000000-0000-4000-8000-000000000001','63000000-0000-4000-8000-000000000001','ساندویچ آزمون',100000,true),
('65000000-0000-4000-8000-000000000002','61000000-0000-4000-8000-000000000001','64000000-0000-4000-8000-000000000001','63000000-0000-4000-8000-000000000002','نوشیدنی آزمون',50000,true);

insert into public.dining_tables (id, restaurant_id, label)
values ('66000000-0000-4000-8000-000000000001','61000000-0000-4000-8000-000000000001','میز آزمون');

insert into public.table_qr_codes (id, restaurant_id, table_id, token)
values (
  '67000000-0000-4000-8000-000000000001',
  '61000000-0000-4000-8000-000000000001',
  '66000000-0000-4000-8000-000000000001',
  repeat('d', 48)
);

select ok(
  has_function_privilege('anon', 'public.submit_public_order(text,uuid,text,text,text,jsonb,text)', 'EXECUTE'),
  'Anonymous customers can execute only the public order intake RPC'
);
select ok(
  not has_table_privilege('anon', 'public.orders', 'SELECT')
  and not has_table_privilege('authenticated', 'public.orders', 'SELECT'),
  'Order tables are not directly readable by anonymous or authenticated clients'
);

select is(
  public.submit_public_order(
    repeat('d',48),
    '68000000-0000-4000-8000-000000000001',
    repeat('e',64),
    'مشتری آزمون',
    '+989140000001',
    jsonb_build_array(
      jsonb_build_object('menu_item_id','65000000-0000-4000-8000-000000000001','quantity',2,'note','بدون خیار'),
      jsonb_build_object('menu_item_id','65000000-0000-4000-8000-000000000002','quantity',1,'note','')
    ),
    'یادداشت کلی'
  ) ->> 'status',
  'registered',
  'A valid QR customer can register a table order'
);

select is(
  (public.submit_public_order(
    repeat('d',48),
    '68000000-0000-4000-8000-000000000001',
    repeat('e',64),
    'مشتری آزمون',
    '+989140000001',
    jsonb_build_array(
      jsonb_build_object('menu_item_id','65000000-0000-4000-8000-000000000001','quantity',2,'note','بدون خیار'),
      jsonb_build_object('menu_item_id','65000000-0000-4000-8000-000000000002','quantity',1,'note','')
    ),
    'یادداشت کلی'
  ) ->> 'order_id'),
  (select id::text from public.orders where idempotency_key = '68000000-0000-4000-8000-000000000001'),
  'Repeating an identical idempotency key returns the original order'
);

select is(
  (select order_number from public.orders where idempotency_key = '68000000-0000-4000-8000-000000000001'),
  1,
  'Daily restaurant order numbers start at one'
);

select is(
  (select total_toman from public.orders where idempotency_key = '68000000-0000-4000-8000-000000000001'),
  250000::bigint,
  'Order total uses server-side menu prices and quantities'
);

select set_config(
  'test.order_id',
  (select id::text from public.orders where idempotency_key = '68000000-0000-4000-8000-000000000001'),
  true
);
select set_config(
  'test.order_item_a',
  (select id::text from public.order_items where menu_item_id = '65000000-0000-4000-8000-000000000001' limit 1),
  true
);
select set_config(
  'test.order_item_b',
  (select id::text from public.order_items where menu_item_id = '65000000-0000-4000-8000-000000000002' limit 1),
  true
);

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"60000000-0000-4000-8000-000000000001","role":"authenticated","session_id":"62000000-0000-4000-8000-000000000001"}',true);
select set_config('request.jwt.claim.sub','60000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claim.role','authenticated',true);

select diag(format(
  'order-test auth.uid=%s; jwt_session=%s; profile=%s; session_active=%s; manager=%s; approve=%s',
  coalesce(auth.uid()::text, 'null'),
  coalesce(auth.jwt() ->> 'session_id', 'null'),
  coalesce((select p.account_status from public.profiles p where p.id = auth.uid()), 'missing'),
  private.current_session_is_active()::text,
  private.is_manager('61000000-0000-4000-8000-000000000001')::text,
  private.has_permission('61000000-0000-4000-8000-000000000001', 'orders.approve')::text
));

select is(
  public.confirm_restaurant_order(current_setting('test.order_id')::uuid),
  true,
  'Manager can confirm an order'
);

select is(
  (
    select occupancy_status
    from public.list_dining_table_occupancy()
    where table_id = '66000000-0000-4000-8000-000000000001'
  ),
  'occupied',
  'An order awaiting cashier confirmation occupies its table'
);

select ok(
  (public.list_restaurant_orders(20) -> 0) ? 'customer_phone_e164',
  'Manager order view contains customer contact information'
);

select set_config('request.jwt.claims','{"sub":"60000000-0000-4000-8000-000000000004","role":"authenticated","session_id":"62000000-0000-4000-8000-000000000004"}',true);
select set_config('request.jwt.claim.sub','60000000-0000-4000-8000-000000000004',true);

select is(
  jsonb_array_length(public.get_order_chat(current_setting('test.order_id')::uuid, null) -> 'items'),
  2,
  'Cashier can see all item-specific conversations'
);

select is(
  (
    public.send_order_chat_message(
      current_setting('test.order_id')::uuid,
      null,
      null,
      '81000000-0000-4000-8000-000000000009',
      'صندوق در حال بررسی پیام شماست.'
    ) ->> 'sender_role'
  ),
  'cashier',
  'Cashier can reply in the general conversation'
);

select is(
  (
    public.send_order_chat_message(
      current_setting('test.order_id')::uuid,
      null,
      current_setting('test.order_item_b')::uuid,
      '81000000-0000-4000-8000-000000000010',
      'صندوق پیام شما را به آشپزخانه منتقل کرد.'
    ) ->> 'sender_role'
  ),
  'cashier',
  'Cashier can reply in a food-specific conversation'
);

select set_config('request.jwt.claims','{"sub":"60000000-0000-4000-8000-000000000002","role":"authenticated","session_id":"62000000-0000-4000-8000-000000000002"}',true);
select set_config('request.jwt.claim.sub','60000000-0000-4000-8000-000000000002',true);

select is(
  jsonb_array_length(public.list_station_orders(20) -> 0 -> 'items'),
  1,
  'Station A receives only the food assigned to station A'
);

select ok(
  not ((public.list_station_orders(20) -> 0) ? 'customer_name')
  and not ((public.list_station_orders(20) -> 0) ? 'customer_phone_e164'),
  'Station order view does not expose customer identity or phone'
);

select is(
  private.is_assigned_station(
    '61000000-0000-4000-8000-000000000001',
    '63000000-0000-4000-8000-000000000002'
  ),
  false,
  'Station A is not authorized for station B'
);

select is(
  public.update_station_order_item(
    ((public.list_station_orders(20) -> 0 -> 'items' -> 0) ->> 'id')::uuid,
    'ready'
  ),
  true,
  'Station A can mark its own assigned item ready'
);

select set_config('request.jwt.claims','{"sub":"60000000-0000-4000-8000-000000000003","role":"authenticated","session_id":"62000000-0000-4000-8000-000000000003"}',true);
select set_config('request.jwt.claim.sub','60000000-0000-4000-8000-000000000003',true);

select is(
  public.update_station_order_item(
    ((public.list_station_orders(20) -> 0 -> 'items' -> 0) ->> 'id')::uuid,
    'ready'
  ),
  true,
  'Station B can mark its own assigned item ready'
);

select is(
  public.update_station_order_item(
    ((public.list_station_orders(20) -> 0 -> 'items' -> 0) ->> 'id')::uuid,
    'ready'
  ),
  true,
  'Repeating a ready action remains idempotent'
);

select set_config('request.jwt.claims','{"sub":"60000000-0000-4000-8000-000000000001","role":"authenticated","session_id":"62000000-0000-4000-8000-000000000001"}',true);
select set_config('request.jwt.claim.sub','60000000-0000-4000-8000-000000000001',true);

select is(
  public.deliver_restaurant_order(current_setting('test.order_id')::uuid),
  true,
  'Cashier/manager can deliver after every station item is ready'
);

select is(
  (
    select occupancy_status
    from public.list_dining_table_occupancy()
    where table_id = '66000000-0000-4000-8000-000000000001'
  ),
  'cooling',
  'A delivered order starts the configured table release period'
);

-- Reservation fixtures are created with the service role; the assertions below
-- continue under the authenticated manager session.
set local role service_role;
insert into public.table_reservations (
  id, restaurant_id, table_id, customer_name, phone_e164,
  starts_at, ends_at, created_by
)
values (
  '69000000-0000-4000-8000-000000000001',
  '61000000-0000-4000-8000-000000000001',
  '66000000-0000-4000-8000-000000000001',
  'رزرو آزمون',
  '+989140000002',
  now(),
  now() + interval '1 hour',
  '60000000-0000-4000-8000-000000000001'
);
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"60000000-0000-4000-8000-000000000001","role":"authenticated","session_id":"62000000-0000-4000-8000-000000000001"}',true);
select set_config('request.jwt.claim.sub','60000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claim.role','authenticated',true);

select is(
  (
    select occupancy_status
    from public.list_dining_table_occupancy()
    where table_id = '66000000-0000-4000-8000-000000000001'
  ),
  'reserved',
  'A not-yet-arrived active reservation marks the table as reserved'
);

set local role service_role;
update public.table_reservations
set arrived_at = now()
where id = '69000000-0000-4000-8000-000000000001';
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"60000000-0000-4000-8000-000000000001","role":"authenticated","session_id":"62000000-0000-4000-8000-000000000001"}',true);
select set_config('request.jwt.claim.sub','60000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claim.role','authenticated',true);

select is(
  (
    select occupancy_status
    from public.list_dining_table_occupancy()
    where table_id = '66000000-0000-4000-8000-000000000001'
  ),
  'occupied',
  'An arrived reservation occupies the table'
);

set local role service_role;
update public.table_reservations
set status = 'cancelled', updated_at = now()
where id = '69000000-0000-4000-8000-000000000001';
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"60000000-0000-4000-8000-000000000001","role":"authenticated","session_id":"62000000-0000-4000-8000-000000000001"}',true);
select set_config('request.jwt.claim.sub','60000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claim.role','authenticated',true);

select is(
  (
    select occupancy_status
    from public.list_dining_table_occupancy()
    where table_id = '66000000-0000-4000-8000-000000000001'
  ),
  'cooling',
  'After a reservation ends, the delivered-order release period remains in force'
);

select is(
  (public.list_restaurant_orders(20) -> 0 ->> 'status'),
  'delivered',
  'Delivered order enters the final delivered state'
);

select is(
  (select sales_count from public.menu_items where id = '65000000-0000-4000-8000-000000000001'),
  2::bigint,
  'Popular-food counter increases only after delivery'
);

select is(
  (public.get_customer_order(
    current_setting('test.order_id')::uuid,
    repeat('e',64)
  ) ->> 'status'),
  'delivered',
  'Customer tracking token can retrieve only its order status'
);

select ok(
  has_function_privilege('anon', 'public.get_order_chat(uuid,text)', 'EXECUTE')
  and has_function_privilege('anon', 'public.send_order_chat_message(uuid,text,uuid,uuid,text)', 'EXECUTE'),
  'Customer chat RPCs are callable without an account'
);

select ok(
  not has_table_privilege('anon', 'public.order_messages', 'SELECT')
  and not has_table_privilege('authenticated', 'public.order_messages', 'SELECT')
  and not has_table_privilege('anon', 'public.order_messages', 'INSERT')
  and not has_table_privilege('authenticated', 'public.order_messages', 'INSERT')
  and not has_table_privilege('authenticated', 'public.order_messages', 'UPDATE'),
  'Order messages cannot be read or changed directly through the Data API'
);

select set_config(
  'test.general_message_id',
  (
    public.send_order_chat_message(
      current_setting('test.order_id')::uuid,
      repeat('e',64),
      null,
      '81000000-0000-4000-8000-000000000001',
      'سلام، وضعیت سفارش من چیست؟'
    ) ->> 'id'
  ),
  true
);

select is(
  (
    public.send_order_chat_message(
      current_setting('test.order_id')::uuid,
      repeat('e',64),
      null,
      '81000000-0000-4000-8000-000000000001',
      'سلام، وضعیت سفارش من چیست؟'
    ) ->> 'sender_role'
  ),
  'customer',
  'Customer can send a general message to the cashier'
);

select set_config(
  'test.item_message_id',
  (
    public.send_order_chat_message(
      current_setting('test.order_id')::uuid,
      repeat('e',64),
      current_setting('test.order_item_a')::uuid,
      '81000000-0000-4000-8000-000000000002',
      'لطفاً این غذا را بدون سس آماده کنید.'
    ) ->> 'id'
  ),
  true
);

select is(
  (
    public.send_order_chat_message(
      current_setting('test.order_id')::uuid,
      repeat('e',64),
      current_setting('test.order_item_a')::uuid,
      '81000000-0000-4000-8000-000000000002',
      'لطفاً این غذا را بدون سس آماده کنید.'
    ) ->> 'id'
  ),
  current_setting('test.item_message_id'),
  'Retrying a message with the same client UUID does not create a duplicate'
);

select is(
  (
    public.send_order_chat_message(
      current_setting('test.order_id')::uuid,
      repeat('e',64),
      current_setting('test.order_item_a')::uuid,
      '81000000-0000-4000-8000-000000000002',
      'لطفاً این غذا را بدون سس آماده کنید.'
    ) ->> 'sender_role'
  ),
  'customer',
  'Customer can message the cook assigned to a specific food'
);

select ok(
  exists (
    select 1
    from jsonb_array_elements(
      public.get_order_chat(current_setting('test.order_id')::uuid, repeat('e',64)) -> 'general'
    ) as message
    where message ->> 'id' = current_setting('test.general_message_id')
  ),
  'Customer can read the private cashier conversation for the same order'
);

select ok(
  exists (
    select 1
    from jsonb_array_elements(
      public.get_order_chat(current_setting('test.order_id')::uuid, repeat('e',64)) -> 'items'
    ) as thread
    cross join lateral jsonb_array_elements(thread -> 'messages') as message
    where thread ->> 'order_item_id' = current_setting('test.order_item_a')
      and message ->> 'id' = current_setting('test.item_message_id')
  ),
  'Customer can read the separate conversation for the selected food'
);

select is(
  jsonb_array_length(
    public.get_order_chat(current_setting('test.order_id')::uuid, null) -> 'items'
  ),
  2,
  'Manager can see all food-specific conversations for the order'
);

select is(
  (
    public.send_order_chat_message(
      current_setting('test.order_id')::uuid,
      null,
      null,
      '81000000-0000-4000-8000-000000000003',
      'صندوق پیام شما را دریافت کرد.'
    ) ->> 'sender_role'
  ),
  'manager',
  'Manager can reply in the general cashier conversation'
);

select is(
  (
    public.send_order_chat_message(
      current_setting('test.order_id')::uuid,
      null,
      current_setting('test.order_item_b')::uuid,
      '81000000-0000-4000-8000-000000000004',
      'آشپزخانه پیام مربوط به این غذا را دریافت کرد.'
    ) ->> 'sender_role'
  ),
  'manager',
  'Manager can reply in a food-specific cook conversation'
);

select set_config('request.jwt.claims','{"sub":"60000000-0000-4000-8000-000000000002","role":"authenticated","session_id":"62000000-0000-4000-8000-000000000002"}',true);
select set_config('request.jwt.claim.sub','60000000-0000-4000-8000-000000000002',true);

select is(
  jsonb_array_length(
    public.get_order_chat(current_setting('test.order_id')::uuid, null) -> 'general'
  ),
  0,
  'Station worker cannot read the general cashier conversation'
);

select is(
  (
    public.get_order_chat(current_setting('test.order_id')::uuid, null)
      -> 'items' -> 0 ->> 'order_item_id'
  ),
  current_setting('test.order_item_a'),
  'Station A sees only its own food conversation'
);

select ok(
  not (public.get_order_chat(current_setting('test.order_id')::uuid, null) ? 'customer_name')
  and not (public.get_order_chat(current_setting('test.order_id')::uuid, null) ? 'customer_phone_e164'),
  'Station chat payload does not contain customer identity or phone'
);

select is(
  (
    public.send_order_chat_message(
      current_setting('test.order_id')::uuid,
      null,
      current_setting('test.order_item_a')::uuid,
      '81000000-0000-4000-8000-000000000005',
      'آماده‌سازی این غذا شروع شد.'
    ) ->> 'sender_role'
  ),
  'station',
  'Station A can reply in its own food conversation'
);

select throws_ok(
  format(
    'select public.send_order_chat_message(%L::uuid, null, %L::uuid, %L::uuid, %L)',
    current_setting('test.order_id'),
    current_setting('test.order_item_b'),
    '81000000-0000-4000-8000-000000000006',
    'پیام ایستگاه الف'
  ),
  '42501',
  'order_chat_access_denied',
  'Station A cannot send messages in Station B food conversation'
);

select throws_ok(
  format(
    'select public.send_order_chat_message(%L::uuid, null, null, %L::uuid, %L)',
    current_setting('test.order_id'),
    '81000000-0000-4000-8000-000000000007',
    'پیام به صندوق'
  ),
  '42501',
  'order_chat_access_denied',
  'Station A cannot send messages in the cashier conversation'
);

select set_config('request.jwt.claims','{"sub":"60000000-0000-4000-8000-000000000003","role":"authenticated","session_id":"62000000-0000-4000-8000-000000000003"}',true);
select set_config('request.jwt.claim.sub','60000000-0000-4000-8000-000000000003',true);

select is(
  (
    public.get_order_chat(current_setting('test.order_id')::uuid, null)
      -> 'items' -> 0 ->> 'order_item_id'
  ),
  current_setting('test.order_item_b'),
  'Station B sees only its own food conversation'
);

select set_config('request.jwt.claims','{"sub":"60000000-0000-4000-8000-000000000001","role":"authenticated","session_id":"62000000-0000-4000-8000-000000000001"}',true);
select set_config('request.jwt.claim.sub','60000000-0000-4000-8000-000000000001',true);

reset role;

update public.orders
set delivered_at = now() - interval '25 hours'
where id = current_setting('test.order_id')::uuid;

select is(
  (
    select occupancy_status
    from public.list_dining_table_occupancy()
    where table_id = '66000000-0000-4000-8000-000000000001'
  ),
  'available',
  'The table becomes available automatically after the configured release deadline'
);

select is(
  (public.get_order_chat(current_setting('test.order_id')::uuid, repeat('e',64)) ->> 'can_send'),
  'false',
  'Chat becomes read-only 24 hours after delivery'
);

select ok(
  exists (
    select 1
    from jsonb_array_elements(
      public.get_order_chat(current_setting('test.order_id')::uuid, repeat('e',64)) -> 'general'
    ) as message
    where message ->> 'id' = current_setting('test.general_message_id')
  ),
  'Existing chat history remains available after the send window closes'
);

select throws_ok(
  format(
    'select public.send_order_chat_message(%L::uuid, %L, null, %L::uuid, %L)',
    current_setting('test.order_id'),
    repeat('e',64),
    '81000000-0000-4000-8000-000000000008',
    'پیام پس از پایان مهلت'
  ),
  '55000',
  'order_chat_closed',
  'Customer cannot send a new message after the 24-hour delivery window'
);

select throws_ok(
  format(
    'select public.get_order_chat(%L::uuid, %L)',
    current_setting('test.order_id'),
    repeat('f',64)
  ),
  '42501',
  'order_chat_access_denied',
  'A wrong customer token cannot open the conversations'
);

select set_config('test.recovery_challenge_id','71000000-0000-4000-8000-000000000001',true);
set local role service_role;
select set_config('request.jwt.claims','{"role":"service_role"}',true);
select set_config('request.jwt.claim.role','service_role',true);

select is(
  (select count(*)::integer from public.sms_outbox
   where order_id = current_setting('test.order_id')::uuid and event_type = 'order_ready'),
  1,
  'Ready SMS is queued once after the final station marks its item ready'
);
select is(
  (select count(*)::integer from public.sms_outbox
   where order_id = current_setting('test.order_id')::uuid
     and event_type = 'order_ready'
     and event_key = 'order:' || current_setting('test.order_id') || ':ready'),
  1,
  'The unique event key prevents duplicate ready SMS records'
);
select is(
  (select status from public.sms_outbox
   where order_id = current_setting('test.order_id')::uuid and event_type = 'order_ready'),
  'suppressed',
  'Ready SMS remains suppressed until the customer phone is verified'
);

select is(
  public.create_customer_order_recovery_challenge(
    current_setting('test.recovery_challenge_id')::uuid,
    '+989140000001',
    repeat('a',64),
    repeat('b',64),
    repeat('c',64)
  )::text,
  current_setting('test.recovery_challenge_id'),
  'Service role can create a short-lived customer recovery challenge'
);

select set_config(
  'test.recovery_result',
  public.verify_customer_order_recovery_challenge(
    current_setting('test.recovery_challenge_id')::uuid,
    repeat('b',64)
  )::text,
  true
);

select is(
  current_setting('test.recovery_result')::jsonb ->> 'valid',
  'true',
  'A matching one-time code verifies successfully'
);

select is(
  jsonb_array_length(current_setting('test.recovery_result')::jsonb -> 'orders'),
  1,
  'Verified recovery returns the matching customer order history'
);

select set_config(
  'test.recovered_token',
  current_setting('test.recovery_result')::jsonb -> 'orders' -> 0 ->> 'access_token',
  true
);

select is(
  length(current_setting('test.recovered_token')),
  64,
  'Recovered order access tokens contain 256 bits of random material'
);

select is(
  (
    public.get_customer_order(
      current_setting('test.order_id')::uuid,
      current_setting('test.recovered_token')
    ) ->> 'status'
  ),
  'delivered',
  'The newly issued token can access the recovered order'
);

select is(
  jsonb_array_length(
    public.get_customer_order_history(
      jsonb_build_array(jsonb_build_object(
        'order_id', current_setting('test.order_id'),
        'customer_access_token', current_setting('test.recovered_token')
      ))
    )
  ),
  1,
  'Same-browser history returns only orders whose individual access tokens are valid'
);

select ok(
  public.get_customer_order(
    current_setting('test.order_id')::uuid,
    repeat('e',64)
  ) is null,
  'Recovery rotates the previous browser token'
);

select is(
  public.verify_customer_order_recovery_challenge(
    current_setting('test.recovery_challenge_id')::uuid,
    repeat('b',64)
  ) ->> 'valid',
  'false',
  'A successful recovery challenge cannot be reused'
);

select is(
  public.create_customer_order_recovery_challenge(
    '71000000-0000-4000-8000-000000000002',
    '+989140000001',
    repeat('a',64),
    repeat('b',64),
    repeat('d',64)
  )::text,
  '71000000-0000-4000-8000-000000000002',
  'A new recovery challenge can be issued within the configured rate limit'
);

select is(
  public.verify_customer_order_recovery_challenge(
    '71000000-0000-4000-8000-000000000002',
    repeat('f',64)
  ) ->> 'valid',
  'false',
  'An incorrect one-time code is rejected'
);

select ok(
  not has_function_privilege(
    'anon',
    'public.create_customer_order_recovery_challenge(uuid,text,text,text,text)',
    'EXECUTE'
  )
  and not has_function_privilege(
    'authenticated',
    'public.verify_customer_order_recovery_challenge(uuid,text)',
    'EXECUTE'
  )
  and has_function_privilege(
    'service_role',
    'public.verify_customer_order_recovery_challenge(uuid,text)',
    'EXECUTE'
  ),
  'OTP challenge functions are executable only by the service role'
);

select public.verify_customer_order_recovery_challenge(
  '71000000-0000-4000-8000-000000000002', repeat('f',64)
);
select public.verify_customer_order_recovery_challenge(
  '71000000-0000-4000-8000-000000000002', repeat('f',64)
);
select public.verify_customer_order_recovery_challenge(
  '71000000-0000-4000-8000-000000000002', repeat('f',64)
);
select public.verify_customer_order_recovery_challenge(
  '71000000-0000-4000-8000-000000000002', repeat('f',64)
);

select is(
  (
    select attempt_count::integer
    from public.customer_order_recovery_challenges
    where id = '71000000-0000-4000-8000-000000000002'
  ),
  5,
  'Five incorrect attempts lock the OTP challenge'
);

select is(
  (
    public.verify_customer_order_recovery_challenge(
      '71000000-0000-4000-8000-000000000002', repeat('b',64)
    ) ->> 'valid'
  ),
  'false',
  'A correct code cannot unlock a challenge after the attempt limit is reached'
);

select is(
  public.create_customer_order_recovery_challenge(
    '71000000-0000-4000-8000-000000000003',
    '+989140000001',
    repeat('a',64),
    repeat('b',64),
    repeat('e',64)
  )::text,
  '71000000-0000-4000-8000-000000000003',
  'The third OTP request in an hour is still permitted'
);

select is(
  public.create_customer_order_recovery_challenge(
    '71000000-0000-4000-8000-000000000004',
    '+989140000001',
    repeat('a',64),
    repeat('b',64),
    repeat('f',64)
  )::text,
  null,
  'A fourth OTP request for the same phone in an hour is rate limited'
);

select has_table('public', 'sms_outbox', 'Transactional SMS outbox exists');
select ok(
  (select relrowsecurity from pg_class where oid = 'public.sms_outbox'::regclass),
  'RLS is enabled on the transactional SMS outbox'
);
select ok(
  not has_table_privilege('anon', 'public.sms_outbox', 'SELECT')
  and not has_table_privilege('authenticated', 'public.sms_outbox', 'SELECT'),
  'Customer and restaurant roles cannot read transactional SMS recipients or payloads'
);
select ok(
  not has_function_privilege('anon', 'public.claim_due_sms_outbox_jobs(integer)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.finish_sms_outbox_job(uuid,uuid,boolean,boolean,text,text)', 'EXECUTE')
  and has_function_privilege('service_role', 'public.claim_due_sms_outbox_jobs(integer)', 'EXECUTE')
  and has_function_privilege('service_role', 'public.finish_sms_outbox_job(uuid,uuid,boolean,boolean,text,text)', 'EXECUTE'),
  'Only trusted server code can claim and complete SMS outbox jobs'
);
select is(
  (select count(*)::integer from public.sms_outbox
   where event_type in ('subscription_three_days', 'subscription_one_hour')
     and recipient_user_id = '60000000-0000-4000-8000-000000000001'),
  2,
  'An active subscription creates both scheduled reminder messages'
);
select ok(
  exists (
    select 1
    from public.sms_outbox o
    join public.subscription_reminder_jobs j on j.id = o.subscription_reminder_job_id
    where o.event_type = 'subscription_three_days'
      and o.scheduled_for = j.subscription_expires_at - interval '3 days'
  )
  and exists (
    select 1
    from public.sms_outbox o
    join public.subscription_reminder_jobs j on j.id = o.subscription_reminder_job_id
    where o.event_type = 'subscription_one_hour'
      and o.scheduled_for = j.subscription_expires_at - interval '1 hour'
  ),
  'Subscription SMS schedules are exactly three days and one hour before expiry'
);
select is(
  (select count(*)::integer from public.sms_outbox
   where order_id = current_setting('test.order_id')::uuid and event_type = 'order_confirmed'),
  1,
  'A successful order confirmation queues exactly one customer SMS'
);

select is(
  (select status from public.sms_outbox
   where order_id = current_setting('test.order_id')::uuid and event_type = 'order_confirmed'),
  'suppressed',
  'Order confirmation SMS stays suppressed while the customer phone is unverified'
);
select is(
  (select status from public.sms_outbox
   where order_id = current_setting('test.order_id')::uuid and event_type = 'order_ready'),
  'suppressed',
  'Ready SMS stays suppressed while the customer phone is unverified'
);

update public.orders
set customer_phone_verified_at = now()
where id = current_setting('test.order_id')::uuid;

select is(
  (select count(*)::integer from public.sms_outbox
   where order_id = current_setting('test.order_id')::uuid
     and event_type in ('order_confirmed', 'order_ready')
     and status = 'pending'),
  2,
  'Verifying the customer phone releases both eligible order messages to the queue'
);
select ok(
  (select bool_and(recipient_phone_e164 = '+989130000001')
   from public.sms_outbox
   where order_id = current_setting('test.order_id')::uuid
     and event_type in ('order_confirmed', 'order_ready')),
  'The verified order phone is assigned to the queued order messages'
);

select set_config(
  'test.sms_claimed',
  coalesce((
    select jsonb_agg(jsonb_build_object(
      'job_id', job_id,
      'lock_token', lock_token,
      'event_type', event_type
    ))::text
    from public.claim_due_sms_outbox_jobs(10)
  ), '[]'),
  true
);
select is(
  jsonb_array_length(current_setting('test.sms_claimed')::jsonb),
  2,
  'The worker atomically claims the two due order events'
);
select is(
  (select count(*)::integer from public.claim_due_sms_outbox_jobs(10)),
  0,
  'A claimed SMS cannot be claimed a second time while its lease is active'
);
select set_config(
  'test.sms_sent_id',
  (
    select item ->> 'job_id'
    from jsonb_array_elements(current_setting('test.sms_claimed')::jsonb) item
    where item ->> 'event_type' = 'order_confirmed'
  ),
  true
);
select set_config(
  'test.sms_sent_token',
  (
    select item ->> 'lock_token'
    from jsonb_array_elements(current_setting('test.sms_claimed')::jsonb) item
    where item ->> 'event_type' = 'order_confirmed'
  ),
  true
);
select set_config(
  'test.sms_retry_id',
  (
    select item ->> 'job_id'
    from jsonb_array_elements(current_setting('test.sms_claimed')::jsonb) item
    where item ->> 'event_type' = 'order_ready'
  ),
  true
);
select set_config(
  'test.sms_retry_token',
  (
    select item ->> 'lock_token'
    from jsonb_array_elements(current_setting('test.sms_claimed')::jsonb) item
    where item ->> 'event_type' = 'order_ready'
  ),
  true
);
select is(
  public.finish_sms_outbox_job(
    current_setting('test.sms_sent_id')::uuid,
    current_setting('test.sms_sent_token')::uuid,
    true,
    false,
    'provider-message-1',
    null
  ),
  true,
  'A worker can mark an SMS accepted by its provider as sent'
);
select is(
  (select status from public.sms_outbox where id = current_setting('test.sms_sent_id')::uuid),
  'sent',
  'Successful SMS delivery is terminal and records a sent status'
);
select is(
  public.finish_sms_outbox_job(
    current_setting('test.sms_retry_id')::uuid,
    current_setting('test.sms_retry_token')::uuid,
    false,
    true,
    null,
    'provider_timeout'
  ),
  true,
  'A transient provider error is accepted as a retryable result'
);
select ok(
  exists (
    select 1 from public.sms_outbox
    where id = current_setting('test.sms_retry_id')::uuid
      and status = 'pending'
      and attempts = 1
      and available_at > now()
      and last_error_code = 'provider_timeout'
  ),
  'Retryable failures return to pending with backoff and an error code'
);
select is(
  (select count(*)::integer from public.claim_due_sms_outbox_jobs(10)),
  0,
  'Retry backoff prevents immediate re-claiming'
);
select is(
  public.finish_sms_outbox_job(
    current_setting('test.sms_retry_id')::uuid,
    current_setting('test.sms_retry_token')::uuid,
    true,
    false,
    'late-message',
    null
  ),
  false,
  'A stale worker lock cannot overwrite a completed attempt'
);

reset role;
select * from finish();
rollback;
