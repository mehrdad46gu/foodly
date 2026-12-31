begin;

select plan(25);

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  phone, phone_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data
)
values
(
  '91000000-0000-4000-8000-000000000001',
  '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'notification-manager@foodly.test', 'not-a-real-password-hash',
  now(), '+989150000091', now(), now(), now(), '{}'::jsonb, '{}'::jsonb
),
(
  '91000000-0000-4000-8000-000000000002',
  '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'notification-cashier@foodly.test', 'not-a-real-password-hash',
  now(), '+989150000092', now(), now(), now(), '{}'::jsonb, '{}'::jsonb
),
(
  '91000000-0000-4000-8000-000000000003',
  '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'notification-station-one@foodly.test', 'not-a-real-password-hash',
  now(), '+989150000093', now(), now(), now(), '{}'::jsonb, '{}'::jsonb
),
(
  '91000000-0000-4000-8000-000000000004',
  '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'notification-station-two@foodly.test', 'not-a-real-password-hash',
  now(), '+989150000094', now(), now(), now(), '{}'::jsonb, '{}'::jsonb
);

insert into public.profiles (id, phone_e164, phone_verified_at, account_status)
values
('91000000-0000-4000-8000-000000000001', '+989150000091', now(), 'active'),
('91000000-0000-4000-8000-000000000002', '+989150000092', now(), 'active'),
('91000000-0000-4000-8000-000000000003', '+989150000093', now(), 'active'),
('91000000-0000-4000-8000-000000000004', '+989150000094', now(), 'active')
on conflict (id) do update
set phone_e164 = excluded.phone_e164,
    phone_verified_at = excluded.phone_verified_at,
    account_status = 'active';

insert into public.restaurants (id, owner_user_id, name, slug, status)
values (
  '92000000-0000-4000-8000-000000000001',
  '91000000-0000-4000-8000-000000000001',
  'کافه آزمون اعلان‌ها',
  'notification-center-test',
  'active'
);

insert into public.preparation_stations (id, restaurant_id, name, slug)
values
('93000000-0000-4000-8000-000000000001','92000000-0000-4000-8000-000000000001','ایستگاه گرم','hot-station'),
('93000000-0000-4000-8000-000000000002','92000000-0000-4000-8000-000000000001','ایستگاه سرد','cold-station');

insert into public.restaurant_members (restaurant_id, user_id, role, status, station_id, joined_at)
values
('92000000-0000-4000-8000-000000000001','91000000-0000-4000-8000-000000000001','manager','active',null,now()),
('92000000-0000-4000-8000-000000000001','91000000-0000-4000-8000-000000000002','cashier','active',null,now()),
('92000000-0000-4000-8000-000000000001','91000000-0000-4000-8000-000000000003','station','active','93000000-0000-4000-8000-000000000001',now()),
('92000000-0000-4000-8000-000000000001','91000000-0000-4000-8000-000000000004','station','active','93000000-0000-4000-8000-000000000002',now());

insert into public.member_permission_overrides (
  restaurant_id, user_id, permission_key, allowed, updated_by
)
values (
  '92000000-0000-4000-8000-000000000001',
  '91000000-0000-4000-8000-000000000002',
  'inventory.view',
  false,
  '91000000-0000-4000-8000-000000000001'
);

insert into public.subscriptions (owner_user_id, restaurant_id, status, starts_at, expires_at)
values (
  '91000000-0000-4000-8000-000000000001',
  '92000000-0000-4000-8000-000000000001',
  'active', now() - interval '1 day', now() + interval '30 days'
);

insert into public.trusted_devices (id, user_id, token_hash, device_name, user_agent)
values
('94000000-0000-4000-8000-000000000001','91000000-0000-4000-8000-000000000001',repeat('a',64),'Manager device','pgTAP'),
('94000000-0000-4000-8000-000000000002','91000000-0000-4000-8000-000000000002',repeat('b',64),'Cashier device','pgTAP'),
('94000000-0000-4000-8000-000000000003','91000000-0000-4000-8000-000000000003',repeat('c',64),'Station one device','pgTAP'),
('94000000-0000-4000-8000-000000000004','91000000-0000-4000-8000-000000000004',repeat('d',64),'Station two device','pgTAP');

insert into public.device_sessions (
  user_id, session_id, trusted_device_id, device_name, user_agent
)
values
('91000000-0000-4000-8000-000000000001','95000000-0000-4000-8000-000000000001','94000000-0000-4000-8000-000000000001','Manager device','pgTAP'),
('91000000-0000-4000-8000-000000000002','95000000-0000-4000-8000-000000000002','94000000-0000-4000-8000-000000000002','Cashier device','pgTAP'),
('91000000-0000-4000-8000-000000000003','95000000-0000-4000-8000-000000000003','94000000-0000-4000-8000-000000000003','Station one device','pgTAP'),
('91000000-0000-4000-8000-000000000004','95000000-0000-4000-8000-000000000004','94000000-0000-4000-8000-000000000004','Station two device','pgTAP');

insert into public.menu_categories (id, restaurant_id, name)
values ('96000000-0000-4000-8000-000000000001','92000000-0000-4000-8000-000000000001','غذای آزمون');

insert into public.menu_items (
  id, restaurant_id, category_id, station_id, name, price_toman
)
values (
  '97000000-0000-4000-8000-000000000001',
  '92000000-0000-4000-8000-000000000001',
  '96000000-0000-4000-8000-000000000001',
  '93000000-0000-4000-8000-000000000001',
  'غذای ایستگاه گرم', 100000
);

insert into public.dining_tables (id, restaurant_id, label)
values ('98000000-0000-4000-8000-000000000001','92000000-0000-4000-8000-000000000001','میز اعلان');

update public.restaurant_settings
set table_release_minutes = 60
where restaurant_id = '92000000-0000-4000-8000-000000000001';

insert into public.orders (
  id, restaurant_id, table_id, local_order_date, order_number, status,
  customer_name, customer_phone_e164, customer_access_token_hash,
  idempotency_key, total_toman, created_at, delivered_at
)
values
(
  '99000000-0000-4000-8000-000000000001',
  '92000000-0000-4000-8000-000000000001',
  '98000000-0000-4000-8000-000000000001',
  (now() at time zone 'Asia/Tehran')::date, 1, 'registered',
  'مشتری آزمون', '+989160000091', repeat('a',64),
  '9a000000-0000-4000-8000-000000000001', 100000, now() - interval '2 hours', null
),
(
  '99000000-0000-4000-8000-000000000002',
  '92000000-0000-4000-8000-000000000001',
  '98000000-0000-4000-8000-000000000001',
  (now() at time zone 'Asia/Tehran')::date, 2, 'delivered',
  'مشتری دوم', '+989160000092', repeat('b',64),
  '9a000000-0000-4000-8000-000000000002', 100000, now() - interval '90 minutes', now() - interval '90 minutes'
);

insert into public.order_items (
  id, restaurant_id, order_id, menu_item_id, station_id,
  item_name, unit_price_toman, quantity, line_total_toman, preparation_status
)
values
(
  '9b000000-0000-4000-8000-000000000001',
  '92000000-0000-4000-8000-000000000001',
  '99000000-0000-4000-8000-000000000001',
  '97000000-0000-4000-8000-000000000001',
  '93000000-0000-4000-8000-000000000001',
  'غذای ایستگاه گرم', 100000, 1, 100000, 'waiting'
),
(
  '9b000000-0000-4000-8000-000000000002',
  '92000000-0000-4000-8000-000000000001',
  '99000000-0000-4000-8000-000000000002',
  '97000000-0000-4000-8000-000000000001',
  '93000000-0000-4000-8000-000000000001',
  'غذای ایستگاه گرم', 100000, 1, 100000, 'ready'
);

update public.orders
set status = 'confirmed', confirmed_at = now()
where id = '99000000-0000-4000-8000-000000000001';

update public.order_items
set preparation_status = 'ready', updated_at = now()
where id = '9b000000-0000-4000-8000-000000000001';

update public.orders
set status = 'delivered',
    delivered_at = now() - interval '2 hours',
    resolved_at = now(),
    updated_at = now()
where id = '99000000-0000-4000-8000-000000000001';

insert into public.inventory_ingredients (
  id, restaurant_id, name, unit, on_hand_quantity, reorder_threshold
)
values (
  '9c000000-0000-4000-8000-000000000001',
  '92000000-0000-4000-8000-000000000001',
  'قهوهٔ سبز', 'g', 1, 2
);

insert into public.customer_food_reviews (
  id, restaurant_id, order_id, menu_item_id, menu_item_name,
  customer_display_name, rating, comment
)
values (
  '9d000000-0000-4000-8000-000000000001',
  '92000000-0000-4000-8000-000000000001',
  '99000000-0000-4000-8000-000000000001',
  '97000000-0000-4000-8000-000000000001',
  'غذای ایستگاه گرم', 'مشتری', 5, 'نظر آزمایشی'
);

insert into public.customer_food_review_reports (
  restaurant_id, review_id, reporting_order_id, reason, details
)
values (
  '92000000-0000-4000-8000-000000000001',
  '9d000000-0000-4000-8000-000000000001',
  '99000000-0000-4000-8000-000000000002',
  'spam', 'گزارش آزمایشی'
);

select ok(
  not has_table_privilege('anon', 'public.foodly_notifications', 'SELECT')
  and not has_table_privilege('authenticated', 'public.foodly_notifications', 'SELECT'),
  'Notification rows cannot be read directly through the Data API'
);

select ok(
  not has_table_privilege('anon', 'public.foodly_notifications', 'INSERT')
  and not has_table_privilege('authenticated', 'public.foodly_notifications', 'INSERT')
  and not has_table_privilege('authenticated', 'public.restaurant_notification_preferences', 'UPDATE'),
  'Notification events and preferences cannot be written directly'
);

select ok(
  has_function_privilege('authenticated', 'public.list_my_notifications(integer)', 'EXECUTE')
  and has_function_privilege('authenticated', 'public.set_my_notification_preference(text,boolean,boolean)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.list_my_notifications(integer)', 'EXECUTE'),
  'Only authenticated restaurant members can use notification RPCs'
);

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"91000000-0000-4000-8000-000000000001","role":"authenticated","session_id":"95000000-0000-4000-8000-000000000001"}',true);
select set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claim.role','authenticated',true);

select is(
  public.sync_due_table_release_notifications(),
  2,
  'One due table-release event is created for manager and cashier'
);

select ok(
  (public.list_my_notifications(50) -> 'items') @> jsonb_build_array(jsonb_build_object('category','new_order'))
  and (public.list_my_notifications(50) -> 'items') @> jsonb_build_array(jsonb_build_object('category','all_items_ready')),
  'Manager receives new-order and all-items-ready events'
);

select ok(
  (public.list_my_notifications(50) -> 'items') @> jsonb_build_array(jsonb_build_object('category','low_stock')),
  'Manager receives low-stock events'
);

select ok(
  (public.list_my_notifications(50) -> 'items') @> jsonb_build_array(jsonb_build_object('category','new_review'))
  and (public.list_my_notifications(50) -> 'items') @> jsonb_build_array(jsonb_build_object('category','review_reported')),
  'Manager receives new-review and review-report events'
);

select ok(
  (public.list_my_notifications(50) -> 'items') @> jsonb_build_array(jsonb_build_object('category','table_released')),
  'Manager receives the due table-release event'
);

select is(
  public.sync_due_table_release_notifications(),
  0,
  'Repeated table-release polling does not create duplicate events'
);

select ok(
  (public.list_my_notification_preferences() -> 'categories' -> 'new_order' ->> 'enabled') = 'true'
  and (public.list_my_notification_preferences() -> 'categories' -> 'new_order' ->> 'sound_enabled') = 'true',
  'Notification category and sound preferences default to enabled'
);

select is(
  public.set_my_notification_preference('new_order', false, false),
  true,
  'A user can mute one category and its sound'
);

select ok(
  (public.list_my_notification_preferences() -> 'categories' -> 'new_order' ->> 'enabled') = 'false'
  and (public.list_my_notification_preferences() -> 'categories' -> 'new_order' ->> 'sound_enabled') = 'false',
  'Individual notification preferences are persisted in the database'
);

select is(
  public.set_my_all_notifications_muted(true),
  true,
  'A user can mute all notification popups and sounds'
);

select ok(
  (public.list_my_notification_preferences() ->> 'muted_all') = 'true',
  'The all-muted setting is persisted per user'
);

select set_config(
  'test.manager_notification_id',
  (public.list_my_notifications(50) -> 'items' -> 0 ->> 'id'),
  true
);

select is(
  public.mark_foodly_notification_read(current_setting('test.manager_notification_id')::uuid),
  true,
  'A recipient can mark their own notification as read'
);

select ok(
  public.mark_all_foodly_notifications_read() > 0,
  'A recipient can mark all remaining notifications as read'
);

select is(
  (public.list_my_notifications(50) ->> 'unread_count')::integer,
  0,
  'The unread counter reaches zero after marking all notifications read'
);

select set_config('request.jwt.claims','{"sub":"91000000-0000-4000-8000-000000000002","role":"authenticated","session_id":"95000000-0000-4000-8000-000000000002"}',true);
select set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000002',true);

select ok(
  (public.list_my_notifications(50) -> 'items') @> jsonb_build_array(jsonb_build_object('category','new_order'))
  and not ((public.list_my_notifications(50) -> 'items') @> jsonb_build_array(jsonb_build_object('category','new_review'))),
  'Cashier receives permitted operational events but not manager-only review events'
);

select ok(
  not ((public.list_my_notifications(50) -> 'items') @> jsonb_build_array(jsonb_build_object('category','low_stock'))),
  'A cashier without inventory.view does not receive low-stock notifications'
);

select ok(
  (public.list_my_notification_preferences() -> 'categories' -> 'new_order' ->> 'enabled') = 'true',
  'Notification preferences are isolated per user'
);

select is(
  public.mark_foodly_notification_read(current_setting('test.manager_notification_id')::uuid),
  false,
  'A cashier cannot mark a manager notification as read'
);

select set_config('request.jwt.claims','{"sub":"91000000-0000-4000-8000-000000000003","role":"authenticated","session_id":"95000000-0000-4000-8000-000000000003"}',true);
select set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000003',true);

select ok(
  jsonb_array_length(public.list_my_notifications(50) -> 'items') = 1
  and (public.list_my_notifications(50) -> 'items' -> 0 ->> 'category') = 'station_assignment',
  'A station worker sees only assignments for their own station'
);

select set_config('request.jwt.claims','{"sub":"91000000-0000-4000-8000-000000000004","role":"authenticated","session_id":"95000000-0000-4000-8000-000000000004"}',true);
select set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000004',true);

select is(
  jsonb_array_length(public.list_my_notifications(50) -> 'items'),
  0,
  'A different station cannot see another station employee alerts'
);

select throws_ok(
  $$select public.sync_due_table_release_notifications()$$,
  '42501',
  'table_management_permission_required',
  'Station workers cannot run manager and cashier table-release synchronization'
);

select throws_ok(
  $$select public.set_my_notification_preference('new_order', false, false)$$,
  '22023',
  'invalid_notification_preference',
  'A station worker cannot change a different role notification category'
);

reset role;
select * from finish();
rollback;
