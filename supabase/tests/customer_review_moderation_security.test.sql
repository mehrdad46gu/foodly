begin;

select plan(26);

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  phone, phone_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data
)
values (
  'a1000000-0000-4000-8000-000000000001',
  '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'moderation-owner@foodly.test', 'not-a-real-password-hash',
  now(), '+989150000101', now(), now(), now(), '{}'::jsonb, '{}'::jsonb
);

insert into public.profiles (id, phone_e164, phone_verified_at, account_status)
values (
  'a1000000-0000-4000-8000-000000000001',
  '+989150000101', now(), 'active'
)
on conflict (id) do update
set phone_e164 = excluded.phone_e164,
    phone_verified_at = excluded.phone_verified_at,
    account_status = 'active';

insert into public.restaurants (id, owner_user_id, name, slug, status)
values (
  'a2000000-0000-4000-8000-000000000001',
  'a1000000-0000-4000-8000-000000000001',
  'کافه آزمون رسیدگی',
  'review-moderation-test',
  'active'
);

insert into public.subscriptions (owner_user_id, restaurant_id, status, starts_at, expires_at)
values (
  'a1000000-0000-4000-8000-000000000001',
  'a2000000-0000-4000-8000-000000000001',
  'active', now() - interval '1 day', now() + interval '30 days'
);

insert into public.menu_categories (id, restaurant_id, name)
values (
  'a3000000-0000-4000-8000-000000000001',
  'a2000000-0000-4000-8000-000000000001',
  'غذاهای آزمون'
);

insert into public.menu_items (
  id, restaurant_id, category_id, name, price_toman
)
values (
  'a4000000-0000-4000-8000-000000000001',
  'a2000000-0000-4000-8000-000000000001',
  'a3000000-0000-4000-8000-000000000001',
  'غذای مورد بررسی', 90000
);

insert into public.dining_tables (id, restaurant_id, label)
values (
  'a5000000-0000-4000-8000-000000000001',
  'a2000000-0000-4000-8000-000000000001',
  'میز بررسی'
);

insert into public.orders (
  id, restaurant_id, table_id, local_order_date, order_number, status,
  customer_name, customer_phone_e164, customer_access_token_hash,
  idempotency_key, total_toman, created_at, delivered_at
)
values
(
  'a6000000-0000-4000-8000-000000000001',
  'a2000000-0000-4000-8000-000000000001',
  'a5000000-0000-4000-8000-000000000001',
  (now() at time zone 'Asia/Tehran')::date, 1, 'delivered',
  'مشتری اول', '+989160000101',
  encode(extensions.digest(repeat('a',64),'sha256'),'hex'),
  'a7000000-0000-4000-8000-000000000001', 90000, now(), now()
),
(
  'a6000000-0000-4000-8000-000000000002',
  'a2000000-0000-4000-8000-000000000001',
  'a5000000-0000-4000-8000-000000000001',
  (now() at time zone 'Asia/Tehran')::date, 2, 'delivered',
  'مشتری دوم', '+989160000102',
  encode(extensions.digest(repeat('b',64),'sha256'),'hex'),
  'a7000000-0000-4000-8000-000000000002', 90000, now(), now()
),
(
  'a6000000-0000-4000-8000-000000000003',
  'a2000000-0000-4000-8000-000000000001',
  'a5000000-0000-4000-8000-000000000001',
  (now() at time zone 'Asia/Tehran')::date, 3, 'delivered',
  'مشتری سوم', '+989160000103',
  encode(extensions.digest(repeat('c',64),'sha256'),'hex'),
  'a7000000-0000-4000-8000-000000000003', 90000, now(), now()
);

insert into public.order_items (
  id, restaurant_id, order_id, menu_item_id,
  item_name, unit_price_toman, quantity, line_total_toman, preparation_status
)
values
(
  'a8000000-0000-4000-8000-000000000001',
  'a2000000-0000-4000-8000-000000000001',
  'a6000000-0000-4000-8000-000000000001',
  'a4000000-0000-4000-8000-000000000001',
  'غذای مورد بررسی', 90000, 1, 90000, 'ready'
),
(
  'a8000000-0000-4000-8000-000000000002',
  'a2000000-0000-4000-8000-000000000001',
  'a6000000-0000-4000-8000-000000000002',
  'a4000000-0000-4000-8000-000000000001',
  'غذای مورد بررسی', 90000, 1, 90000, 'ready'
),
(
  'a8000000-0000-4000-8000-000000000003',
  'a2000000-0000-4000-8000-000000000001',
  'a6000000-0000-4000-8000-000000000003',
  'a4000000-0000-4000-8000-000000000001',
  'غذای مورد بررسی', 90000, 1, 90000, 'ready'
);

insert into public.customer_food_reviews (
  id, restaurant_id, order_id, menu_item_id, menu_item_name,
  customer_display_name, rating, comment
)
values (
  'a9000000-0000-4000-8000-000000000001',
  'a2000000-0000-4000-8000-000000000001',
  'a6000000-0000-4000-8000-000000000001',
  'a4000000-0000-4000-8000-000000000001',
  'غذای مورد بررسی', 'مشتری', 2, 'نظر آزمایشی برای بررسی مرکزی'
);

insert into public.customer_food_review_reports (
  restaurant_id, review_id, reporting_order_id, reason, details
)
values (
  'a2000000-0000-4000-8000-000000000001',
  'a9000000-0000-4000-8000-000000000001',
  'a6000000-0000-4000-8000-000000000002',
  'inappropriate', 'گزارش نمونه برای آزمون رسیدگی'
);

select ok(
  not has_table_privilege('anon', 'public.customer_food_review_moderation_actions', 'SELECT')
  and not has_table_privilege('authenticated', 'public.customer_food_review_moderation_actions', 'SELECT')
  and not has_table_privilege('authenticated', 'public.customer_food_review_reports', 'UPDATE'),
  'Moderation audit and report workflow tables are not directly accessible'
);

select ok(
  has_function_privilege('service_role', 'public.resolve_customer_food_review_case(uuid,uuid,text,text)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.resolve_customer_food_review_case(uuid,uuid,text,text)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.resolve_customer_food_review_case(uuid,uuid,text,text)', 'EXECUTE'),
  'Only the server service role can execute central moderation actions'
);

select is(
  (select visibility_status from public.customer_food_reviews where id = 'a9000000-0000-4000-8000-000000000001'),
  'visible',
  'New reviews remain publicly visible by default'
);

select is(
  (select case_status from public.customer_food_review_reports where review_id = 'a9000000-0000-4000-8000-000000000001'),
  'pending',
  'New customer reports start in the pending queue'
);

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a1000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
select set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claim.role','authenticated',true);

select throws_ok(
  $$select public.resolve_customer_food_review_case(
    'a9000000-0000-4000-8000-000000000001',
    'a1000000-0000-4000-8000-000000000001',
    'hide_review',
    'دلیل آزمایش معتبر'
  )$$,
  '42501',
  'permission denied for function resolve_customer_food_review_case',
  'An authenticated user cannot call the central moderation RPC'
);

reset role;
set local role service_role;
select set_config('request.jwt.claims','{"role":"service_role"}',true);
select set_config('request.jwt.claim.role','service_role',true);

select is(
  public.resolve_customer_food_review_case(
    'a9000000-0000-4000-8000-000000000001',
    'a1000000-0000-4000-8000-000000000001',
    'start_review',
    'بررسی اولیه گزارش مشتری'
  ),
  true,
  'The service role can move a pending case into review'
);

select is(
  (select case_status from public.customer_food_review_reports where review_id = 'a9000000-0000-4000-8000-000000000001'),
  'in_review',
  'Starting review updates the report queue state'
);

select is(
  (select action from public.customer_food_review_moderation_actions order by created_at desc limit 1),
  'review_started',
  'Starting review writes an immutable audit action'
);

select is(
  public.resolve_customer_food_review_case(
    'a9000000-0000-4000-8000-000000000001',
    'a1000000-0000-4000-8000-000000000001',
    'hide_review',
    'محتوا با ضوابط انتشار سازگار نیست'
  ),
  true,
  'The central owner can hide a review with a recorded reason'
);

select is(
  (select visibility_status from public.customer_food_reviews where id = 'a9000000-0000-4000-8000-000000000001'),
  'hidden',
  'Hiding changes visibility without deleting the review'
);

select is(
  (select case_status from public.customer_food_review_reports where review_id = 'a9000000-0000-4000-8000-000000000001'),
  'actioned',
  'Open reports are resolved as actioned when the review is hidden'
);

reset role;
set local role anon;
select set_config('request.jwt.claims','{"role":"anon"}',true);
select set_config('request.jwt.claim.role','anon',true);

select is(
  jsonb_array_length(public.get_public_food_reviews('a2000000-0000-4000-8000-000000000001')),
  0,
  'Hidden reviews are excluded from the public menu review feed'
);

select is(
  jsonb_array_length(public.get_customer_order_reviews(
    'a6000000-0000-4000-8000-000000000001', repeat('a',64)
  ) -> 'public_reviews'),
  0,
  'Hidden reviews are excluded from other customers public order review feed'
);

select is(
  jsonb_array_length(public.get_customer_order_reviews(
    'a6000000-0000-4000-8000-000000000001', repeat('a',64)
  ) -> 'own_reviews'),
  1,
  'The author can still see their own review in private order history'
);

reset role;
set local role anon;
select set_config('request.jwt.claims','{"role":"anon"}',true);
select set_config('request.jwt.claim.role','anon',true);

select throws_ok(
  $$select public.report_customer_food_review(
    'a6000000-0000-4000-8000-000000000003',
    repeat('c',64),
    'a9000000-0000-4000-8000-000000000001',
    'spam',
    'گزارش پس از پنهان‌شدن نظر'
  )$$,
  '42501',
  'customer_review_not_reportable',
  'Customers cannot file new reports against a hidden review'
);

select is(
  public.get_public_food_reviews('a2000000-0000-4000-8000-000000000001')::text,
  '[]',
  'Hidden content stays absent from public aggregation for anonymous visitors'
);

select throws_ok(
  $$select public.resolve_customer_food_review_case(
    'a9000000-0000-4000-8000-000000000001',
    'a1000000-0000-4000-8000-000000000001',
    'restore_review',
    'پس از بازبینی دوباره قابل انتشار است'
  )$$,
  '42501',
  'permission denied for function resolve_customer_food_review_case',
  'Anonymous callers cannot invoke central moderation'
);

reset role;
set local role service_role;
select set_config('request.jwt.claims','{"role":"service_role"}',true);
select set_config('request.jwt.claim.role','service_role',true);

select is(
  public.resolve_customer_food_review_case(
    'a9000000-0000-4000-8000-000000000001',
    'a1000000-0000-4000-8000-000000000001',
    'restore_review',
    'پس از بازبینی دوباره قابل انتشار است'
  ),
  true,
  'The central owner can restore a previously hidden review'
);

select is(
  (select visibility_status from public.customer_food_reviews where id = 'a9000000-0000-4000-8000-000000000001'),
  'visible',
  'Restoring returns the review to public visibility'
);

select is(
  jsonb_array_length(public.get_public_food_reviews('a2000000-0000-4000-8000-000000000001') -> 0 -> 'reviews'),
  1,
  'Restored reviews are returned to the public review feed'
);

reset role;
set local role anon;
select set_config('request.jwt.claims','{"role":"anon"}',true);
select set_config('request.jwt.claim.role','anon',true);

select is(
  public.report_customer_food_review(
    'a6000000-0000-4000-8000-000000000003',
    repeat('c',64),
    'a9000000-0000-4000-8000-000000000001',
    'false_information',
    'گزارش دوم پس از بررسی'
  ),
  true,
  'A new verified buyer may file another report after restoration'
);

reset role;
set local role service_role;
select set_config('request.jwt.claims','{"role":"service_role"}',true);
select set_config('request.jwt.claim.role','service_role',true);

select is(
  public.resolve_customer_food_review_case(
    'a9000000-0000-4000-8000-000000000001',
    'a1000000-0000-4000-8000-000000000001',
    'dismiss_reports',
    'شواهد کافی برای نقض قواعد انتشار وجود ندارد'
  ),
  true,
  'The central owner can dismiss open reports with a recorded reason'
);

select is(
  (select case_status from public.customer_food_review_reports
   where review_id = 'a9000000-0000-4000-8000-000000000001'
     and reporting_order_id = 'a6000000-0000-4000-8000-000000000003'),
  'dismissed',
  'Dismissal records a terminal status on the new report'
);

select is(
  (select count(*)::integer from public.customer_food_review_moderation_actions where review_id = 'a9000000-0000-4000-8000-000000000001'),
  4,
  'Start, hide, restore and dismissal decisions are preserved in audit history'
);

reset role;

select throws_ok(
  $update$update public.customer_food_review_moderation_actions
    set reason = 'تغییر غیرمجاز تاریخچه'
    where id = (
      select id from public.customer_food_review_moderation_actions
      where review_id = 'a9000000-0000-4000-8000-000000000001'
      order by created_at desc limit 1
    )$update$,
  '55000',
  'review_moderation_audit_is_append_only',
  'An UPDATE attempt is rejected by the append-only audit trigger'
);

select throws_ok(
  $truncate$truncate table public.customer_food_review_moderation_actions$truncate$,
  '55000',
  'review_moderation_audit_is_append_only',
  'The audit table cannot be cleared with TRUNCATE'
);
select * from finish();
rollback;
