begin;

select plan(22);

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  phone, phone_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data
)
values
(
  '81000000-0000-4000-8000-000000000001',
  '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'reviews-manager@foodly.test', 'not-a-real-password-hash',
  now(), '+989150000011', now(), now(), now(), '{}'::jsonb, '{}'::jsonb
),
(
  '81000000-0000-4000-8000-000000000002',
  '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'reviews-cashier@foodly.test', 'not-a-real-password-hash',
  now(), '+989150000012', now(), now(), now(), '{}'::jsonb, '{}'::jsonb
);

insert into public.profiles (id, phone_e164, phone_verified_at, account_status)
values
('81000000-0000-4000-8000-000000000001', '+989150000011', now(), 'active'),
('81000000-0000-4000-8000-000000000002', '+989150000012', now(), 'active')
on conflict (id) do update
set phone_e164 = excluded.phone_e164,
    phone_verified_at = excluded.phone_verified_at,
    account_status = 'active';

insert into public.restaurants (id, owner_user_id, name, slug, status)
values (
  '82000000-0000-4000-8000-000000000001',
  '81000000-0000-4000-8000-000000000001',
  'کافه آزمون نظرها',
  'customer-review-test',
  'active'
);

insert into public.restaurant_members (restaurant_id, user_id, role, status, joined_at)
values
(
  '82000000-0000-4000-8000-000000000001',
  '81000000-0000-4000-8000-000000000001',
  'manager', 'active', now()
),
(
  '82000000-0000-4000-8000-000000000001',
  '81000000-0000-4000-8000-000000000002',
  'cashier', 'active', now()
);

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
values
(
  '86000000-0000-4000-8000-000000000001',
  '82000000-0000-4000-8000-000000000001',
  '85000000-0000-4000-8000-000000000001',
  'قهوه آزمون', 100000, true
),
(
  '86000000-0000-4000-8000-000000000002',
  '82000000-0000-4000-8000-000000000001',
  '85000000-0000-4000-8000-000000000001',
  'چای آزمون', 50000, true
);

insert into public.dining_tables (id, restaurant_id, label)
values ('87000000-0000-4000-8000-000000000001','82000000-0000-4000-8000-000000000001','میز آزمون');

insert into public.orders (
  id, restaurant_id, table_id, local_order_date, order_number, status,
  customer_name, customer_phone_e164, customer_access_token_hash,
  idempotency_key, total_toman, created_at, delivered_at
)
values
(
  '88000000-0000-4000-8000-000000000001',
  '82000000-0000-4000-8000-000000000001',
  '87000000-0000-4000-8000-000000000001',
  (now() at time zone 'Asia/Tehran')::date, 1, 'delivered',
  'مشتری اول', '+989160000011',
  encode(extensions.digest(repeat('a',64),'sha256'),'hex'),
  '89000000-0000-4000-8000-000000000001', 100000, now(), now()
),
(
  '88000000-0000-4000-8000-000000000002',
  '82000000-0000-4000-8000-000000000001',
  '87000000-0000-4000-8000-000000000001',
  (now() at time zone 'Asia/Tehran')::date, 2, 'delivered',
  'مشتری دوم', '+989160000012',
  encode(extensions.digest(repeat('b',64),'sha256'),'hex'),
  '89000000-0000-4000-8000-000000000002', 100000, now(), now()
),
(
  '88000000-0000-4000-8000-000000000003',
  '82000000-0000-4000-8000-000000000001',
  '87000000-0000-4000-8000-000000000001',
  (now() at time zone 'Asia/Tehran')::date, 3, 'registered',
  'مشتری سوم', '+989160000013',
  encode(extensions.digest(repeat('c',64),'sha256'),'hex'),
  '89000000-0000-4000-8000-000000000003', 100000, now(), null
),
(
  '88000000-0000-4000-8000-000000000004',
  '82000000-0000-4000-8000-000000000001',
  '87000000-0000-4000-8000-000000000001',
  (now() at time zone 'Asia/Tehran')::date, 4, 'delivered',
  'مشتری چهارم', '+989160000014',
  encode(extensions.digest(repeat('d',64),'sha256'),'hex'),
  '89000000-0000-4000-8000-000000000004', 50000, now(), now()
);

insert into public.order_items (
  id, restaurant_id, order_id, menu_item_id,
  item_name, unit_price_toman, quantity, line_total_toman, preparation_status
)
values
(
  '8a000000-0000-4000-8000-000000000001',
  '82000000-0000-4000-8000-000000000001',
  '88000000-0000-4000-8000-000000000001',
  '86000000-0000-4000-8000-000000000001',
  'قهوه آزمون', 100000, 1, 100000, 'ready'
),
(
  '8a000000-0000-4000-8000-000000000002',
  '82000000-0000-4000-8000-000000000001',
  '88000000-0000-4000-8000-000000000002',
  '86000000-0000-4000-8000-000000000001',
  'قهوه آزمون', 100000, 1, 100000, 'ready'
),
(
  '8a000000-0000-4000-8000-000000000003',
  '82000000-0000-4000-8000-000000000001',
  '88000000-0000-4000-8000-000000000003',
  '86000000-0000-4000-8000-000000000001',
  'قهوه آزمون', 100000, 1, 100000, 'waiting'
),
(
  '8a000000-0000-4000-8000-000000000004',
  '82000000-0000-4000-8000-000000000001',
  '88000000-0000-4000-8000-000000000004',
  '86000000-0000-4000-8000-000000000002',
  'چای آزمون', 50000, 1, 50000, 'ready'
);

select ok(
  not has_table_privilege('anon', 'public.customer_food_reviews', 'SELECT')
  and not has_table_privilege('authenticated', 'public.customer_food_reviews', 'SELECT')
  and not has_table_privilege('authenticated', 'public.customer_food_review_reports', 'INSERT'),
  'Review and report tables are not directly accessible through the Data API'
);

select ok(
  has_function_privilege('anon', 'public.get_public_food_reviews(uuid)', 'EXECUTE')
  and has_function_privilege('anon', 'public.save_customer_food_review(uuid,text,uuid,smallint,text)', 'EXECUTE'),
  'Public reviews and token-bound customer review actions have explicit RPC grants'
);

set local role anon;

select throws_ok(
  $$select public.save_customer_food_review(
    '88000000-0000-4000-8000-000000000003', repeat('c',64),
    '86000000-0000-4000-8000-000000000001', 5::smallint, 'نظر پیش از تحویل'
  )$$,
  '55000',
  'customer_review_order_not_delivered',
  'A customer cannot review an order that has not been delivered'
);

select throws_ok(
  $$select public.save_customer_food_review(
    '88000000-0000-4000-8000-000000000001', repeat('a',64),
    '86000000-0000-4000-8000-000000000002', 5::smallint, 'غذای سفارش‌داده‌نشده'
  )$$,
  '42501',
  'customer_review_item_not_ordered',
  'A customer cannot review a menu item absent from their order'
);

select set_config(
  'test.review_id',
  (public.save_customer_food_review(
    '88000000-0000-4000-8000-000000000001', repeat('a',64),
    '86000000-0000-4000-8000-000000000001', 5::smallint, 'قهوه بسیار خوب بود'
  ) ->> 'id'),
  true
);

select is(
  (public.get_customer_order_reviews('88000000-0000-4000-8000-000000000001', repeat('a',64))
    -> 'own_reviews' -> 0 ->> 'customer_display_name'),
  'مشتری',
  'Public-facing author identity contains only the first name token'
);

select is(
  (public.save_customer_food_review(
    '88000000-0000-4000-8000-000000000001', repeat('a',64),
    '86000000-0000-4000-8000-000000000001', 4::smallint, 'نظر ویرایش‌شده'
  ) ->> 'id'),
  current_setting('test.review_id'),
  'Saving again within the edit period updates the same review'
);

select is(
  jsonb_array_length(public.get_customer_order_reviews(
    '88000000-0000-4000-8000-000000000001', repeat('a',64)
  ) -> 'own_reviews'),
  1,
  'One customer can create at most one review per food in an order'
);

select is(
  jsonb_array_length(public.get_customer_order_reviews(
    '88000000-0000-4000-8000-000000000001', repeat('a',64)
  ) -> 'own_reviews'),
  1,
  'The verified customer can retrieve their own review'
);

select is(
  public.report_customer_food_review(
    '88000000-0000-4000-8000-000000000002', repeat('b',64),
    current_setting('test.review_id')::uuid, 'spam', 'گزارش آزمایشی'
  ),
  true,
  'A different customer who ordered the same food can report the review'
);

select is(
  public.report_customer_food_review(
    '88000000-0000-4000-8000-000000000002', repeat('b',64),
    current_setting('test.review_id')::uuid, 'spam', 'گزارش تکراری'
  ),
  true,
  'Repeating a report from the same order is idempotent'
);

reset role;

insert into public.customer_food_reviews (
  id, restaurant_id, order_id, menu_item_id, menu_item_name,
  customer_display_name, rating, comment, created_at, updated_at
) values (
  '8b000000-0000-4000-8000-000000000001',
  '82000000-0000-4000-8000-000000000001',
  '88000000-0000-4000-8000-000000000002',
  '86000000-0000-4000-8000-000000000001',
  'قهوه آزمون', 'مشتری', 3, 'نظر قدیمی',
  now() - interval '25 hours', now() - interval '25 hours'
);

set local role anon;

select throws_ok(
  $test$select public.save_customer_food_review(
    '88000000-0000-4000-8000-000000000002', repeat('b',64),
    '86000000-0000-4000-8000-000000000001', 4::smallint, 'ویرایش دیرهنگام'
  )$test$,
  '55000',
  'customer_review_edit_window_closed',
  'A customer cannot edit a review after 24 hours'
);

select throws_ok(
  $test$select public.delete_customer_food_review(
    '88000000-0000-4000-8000-000000000002', repeat('b',64),
    '8b000000-0000-4000-8000-000000000001'
  )$test$,
  '55000',
  'customer_review_edit_window_closed',
  'A customer cannot delete a review after 24 hours'
);

reset role;

update public.customer_food_reviews
set deleted_at = now(), updated_at = now()
where id = '8b000000-0000-4000-8000-000000000001';

select is(
  (select count(*)::integer from public.customer_food_review_reports
    where review_id = current_setting('test.review_id')::uuid),
  1,
  'Duplicate reports from one order are stored only once'
);

select ok(
  not (public.get_public_food_reviews('82000000-0000-4000-8000-000000000001')::text
    like '%customer_phone_e164%')
  and not (public.get_public_food_reviews('82000000-0000-4000-8000-000000000001')::text
    like '%+989160000011%'),
  'Public review payloads do not contain customer phone numbers'
);

select set_config(
  'test.deletable_review_id',
  (public.save_customer_food_review(
    '88000000-0000-4000-8000-000000000004', repeat('d',64),
    '86000000-0000-4000-8000-000000000002', 3::smallint, 'نظر قابل حذف'
  ) ->> 'id'),
  true
);

set local role anon;

select is(
  public.delete_customer_food_review(
    '88000000-0000-4000-8000-000000000004',
    repeat('d',64),
    current_setting('test.deletable_review_id')::uuid
  ),
  true,
  'The customer can delete their own review within 24 hours'
);

reset role;

select is(
  (select count(*)::integer from public.customer_food_reviews
    where id = current_setting('test.deletable_review_id')::uuid and deleted_at is not null),
  1,
  'Customer deletion is recorded as a soft delete'
);

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"81000000-0000-4000-8000-000000000001","role":"authenticated","session_id":"84000000-0000-4000-8000-000000000001"}',true);
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claim.role','authenticated',true);

select is(
  jsonb_array_length(public.list_restaurant_food_reviews(100)),
  1,
  'Only active manager can list non-deleted reviews for their restaurant'
);

select is(
  public.respond_to_customer_food_review(current_setting('test.review_id')::uuid, 'از بازخورد شما سپاسگزاریم.'),
  true,
  'Manager can publish a single response to a customer review'
);

select ok(
  (public.get_public_food_reviews('82000000-0000-4000-8000-000000000001')::text
    like '%از بازخورد شما سپاسگزاریم.%'),
  'Manager response is displayed in the public review payload'
);

select throws_ok(
  $$select public.respond_to_customer_food_review(
    current_setting('test.review_id')::uuid, 'پاسخ دوم'
  )$$,
  '55000',
  'customer_review_already_answered',
  'A review cannot receive a second manager response'
);

select set_config('request.jwt.claims','{"sub":"81000000-0000-4000-8000-000000000002","role":"authenticated","session_id":"84000000-0000-4000-8000-000000000002"}',true);
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000002',true);

select throws_ok(
  $$select public.list_restaurant_food_reviews(100)$$,
  '42501',
  'manager_permission_required',
  'Cashier cannot access the manager review inbox'
);

reset role;

select throws_ok(
  $$select public.save_customer_food_review(
    '88000000-0000-4000-8000-000000000001', repeat('f',64),
    '86000000-0000-4000-8000-000000000001', 5::smallint, 'توکن اشتباه'
  )$$,
  'P0002',
  'customer_review_order_not_found',
  'A wrong order bearer token cannot create or access a review'
);

select * from finish();
rollback;
