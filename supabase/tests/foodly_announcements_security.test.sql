begin;

select plan(34);

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  phone, phone_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data
)
values
(
  'b1000000-0000-4000-8000-000000000001',
  '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'announce-manager-a@foodly.test', 'not-a-real-password-hash',
  now(), '+989170000101', now(), now(), now(), '{}'::jsonb, '{}'::jsonb
),
(
  'b1000000-0000-4000-8000-000000000002',
  '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'announce-manager-b@foodly.test', 'not-a-real-password-hash',
  now(), '+989170000102', now(), now(), now(), '{}'::jsonb, '{}'::jsonb
),
(
  'b1000000-0000-4000-8000-000000000003',
  '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'announce-manager-c@foodly.test', 'not-a-real-password-hash',
  now(), '+989170000103', now(), now(), now(), '{}'::jsonb, '{}'::jsonb
),
(
  'b1000000-0000-4000-8000-000000000004',
  '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'announce-manager-d@foodly.test', 'not-a-real-password-hash',
  now(), '+989170000104', now(), now(), now(), '{}'::jsonb, '{}'::jsonb
),
(
  'b1000000-0000-4000-8000-000000000005',
  '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'announce-station@foodly.test', 'not-a-real-password-hash',
  now(), '+989170000105', now(), now(), now(), '{}'::jsonb, '{}'::jsonb
);

insert into public.profiles (id, phone_e164, phone_verified_at, account_status)
values
('b1000000-0000-4000-8000-000000000001', '+989170000101', now(), 'active'),
('b1000000-0000-4000-8000-000000000002', '+989170000102', now(), 'active'),
('b1000000-0000-4000-8000-000000000003', '+989170000103', now(), 'active'),
('b1000000-0000-4000-8000-000000000004', '+989170000104', now(), 'active'),
('b1000000-0000-4000-8000-000000000005', '+989170000105', now(), 'active')
on conflict (id) do update
set phone_e164 = excluded.phone_e164,
    phone_verified_at = excluded.phone_verified_at,
    account_status = 'active';

insert into public.restaurants (id, owner_user_id, name, slug, status)
values
('b2000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000001', 'کافه اطلاعیه الف', 'announce-test-a', 'active'),
('b2000000-0000-4000-8000-000000000002', 'b1000000-0000-4000-8000-000000000002', 'کافه اطلاعیه ب', 'announce-test-b', 'suspended'),
('b2000000-0000-4000-8000-000000000003', 'b1000000-0000-4000-8000-000000000003', 'کافه اطلاعیه پ', 'announce-test-c', 'active'),
('b2000000-0000-4000-8000-000000000004', 'b1000000-0000-4000-8000-000000000004', 'کافه اطلاعیه ت', 'announce-test-d', 'active');

insert into public.subscriptions (owner_user_id, restaurant_id, status, starts_at, expires_at)
values
('b1000000-0000-4000-8000-000000000001', 'b2000000-0000-4000-8000-000000000001', 'active', now() - interval '1 day', now() + interval '30 days'),
('b1000000-0000-4000-8000-000000000002', 'b2000000-0000-4000-8000-000000000002', 'active', now() - interval '1 day', now() + interval '30 days'),
('b1000000-0000-4000-8000-000000000003', 'b2000000-0000-4000-8000-000000000003', 'active', now() - interval '31 days', now() - interval '1 day'),
('b1000000-0000-4000-8000-000000000004', 'b2000000-0000-4000-8000-000000000004', 'active', now() - interval '1 day', now() + interval '30 days');

insert into public.restaurant_members (restaurant_id, user_id, role, status, joined_at)
values
('b2000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000001', 'manager', 'active', now()),
('b2000000-0000-4000-8000-000000000002', 'b1000000-0000-4000-8000-000000000002', 'manager', 'active', now()),
('b2000000-0000-4000-8000-000000000003', 'b1000000-0000-4000-8000-000000000003', 'manager', 'active', now()),
('b2000000-0000-4000-8000-000000000004', 'b1000000-0000-4000-8000-000000000004', 'manager', 'active', now());

insert into public.preparation_stations (id, restaurant_id, name, slug)
values (
  'b3000000-0000-4000-8000-000000000001',
  'b2000000-0000-4000-8000-000000000001',
  'ایستگاه آزمون',
  'announce-test-station'
);

insert into public.restaurant_members (
  restaurant_id, user_id, role, status, station_id, joined_at
)
values (
  'b2000000-0000-4000-8000-000000000001',
  'b1000000-0000-4000-8000-000000000005',
  'station',
  'active',
  'b3000000-0000-4000-8000-000000000001',
  now()
);

insert into public.trusted_devices (id, user_id, token_hash, device_name, user_agent)
values
('b4000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000001', repeat('a',64), 'Manager A', 'Foodly test'),
('b4000000-0000-4000-8000-000000000004', 'b1000000-0000-4000-8000-000000000004', repeat('d',64), 'Manager D', 'Foodly test'),
('b4000000-0000-4000-8000-000000000005', 'b1000000-0000-4000-8000-000000000005', repeat('e',64), 'Station E', 'Foodly test');

insert into public.device_sessions (
  user_id, session_id, trusted_device_id, device_name, user_agent
)
values
('b1000000-0000-4000-8000-000000000001', 'b5000000-0000-4000-8000-000000000001', 'b4000000-0000-4000-8000-000000000001', 'Manager A', 'Foodly test'),
('b1000000-0000-4000-8000-000000000004', 'b5000000-0000-4000-8000-000000000004', 'b4000000-0000-4000-8000-000000000004', 'Manager D', 'Foodly test'),
('b1000000-0000-4000-8000-000000000005', 'b5000000-0000-4000-8000-000000000005', 'b4000000-0000-4000-8000-000000000005', 'Station E', 'Foodly test');

select ok(
  not has_table_privilege('anon', 'public.foodly_announcements', 'SELECT')
  and not has_table_privilege('authenticated', 'public.foodly_announcements', 'SELECT')
  and not has_table_privilege('authenticated', 'public.foodly_announcement_recipients', 'SELECT')
  and not has_table_privilege('authenticated', 'public.foodly_announcement_audit', 'SELECT'),
  'Announcement, recipient and audit tables are not directly readable by client roles'
);

select ok(
  has_function_privilege('service_role', 'public.save_foodly_announcement(uuid,uuid,text,text,text,timestamp with time zone)', 'EXECUTE')
  and has_function_privilege('service_role', 'public.publish_foodly_announcement_now(uuid,uuid)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.save_foodly_announcement(uuid,uuid,text,text,text,timestamp with time zone)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.publish_foodly_announcement_now(uuid,uuid)', 'EXECUTE'),
  'Only the trusted service role can create and publish central announcements'
);

select ok(
  has_function_privilege('authenticated', 'public.list_my_foodly_announcements(integer)', 'EXECUTE')
  and has_function_privilege('authenticated', 'public.mark_my_foodly_announcement_read(uuid)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.list_my_foodly_announcements(integer)', 'EXECUTE'),
  'Only authenticated users can call the manager inbox functions'
);

set local role service_role;
select set_config('request.jwt.claims','{"role":"service_role"}',true);
select set_config('request.jwt.claim.role','service_role',true);

select ok(
  public.save_foodly_announcement(
    null,
    'b1000000-0000-4000-8000-000000000001',
    'اطلاعیه سراسری آزمایش',
    'متن نمونه برای آزمون ثبت و انتشار اطلاعیه مرکزی Foodly.',
    'all_restaurants',
    null
  ) is not null,
  'The owner service can create a draft announcement'
);

select is(
  (select status from public.foodly_announcements where title = 'اطلاعیه سراسری آزمایش'),
  'draft',
  'A new announcement is saved as a draft by default'
);

select is(
  (select count(*)::integer from public.foodly_announcement_audit
   where announcement_id = (select id from public.foodly_announcements where title = 'اطلاعیه سراسری آزمایش')
     and event_type = 'created'),
  1,
  'Creating a draft writes an audit event'
);

select is(
  public.publish_foodly_announcement_now(
    (select id from public.foodly_announcements where title = 'اطلاعیه سراسری آزمایش'),
    'b1000000-0000-4000-8000-000000000001'
  ),
  true,
  'The owner service can publish a draft immediately'
);

select is(
  (select count(*)::integer from public.foodly_announcement_recipients
   where announcement_id = (select id from public.foodly_announcements where title = 'اطلاعیه سراسری آزمایش')),
  4,
  'The all-restaurants audience is snapshotted across all non-archived restaurant managers'
);

select throws_ok(
  $$select public.publish_foodly_announcement_now(
    (select id from public.foodly_announcements where title = 'اطلاعیه سراسری آزمایش'),
    'b1000000-0000-4000-8000-000000000001'
  )$$,
  '55000',
  'foodly_announcement_not_publishable',
  'A published announcement cannot be published twice'
);

select ok(
  public.save_foodly_announcement(
    null,
    'b1000000-0000-4000-8000-000000000001',
    'اطلاعیه کافه‌های فعال',
    'این متن فقط برای رستوران‌هایی با وضعیت فعال در نظر گرفته شده است.',
    'active_restaurants',
    null
  ) is not null,
  'The owner service can create an active-restaurants draft'
);

select is(
  public.publish_foodly_announcement_now(
    (select id from public.foodly_announcements where title = 'اطلاعیه کافه‌های فعال'),
    'b1000000-0000-4000-8000-000000000001'
  ),
  true,
  'The active-restaurants announcement publishes'
);

select is(
  (select count(*)::integer from public.foodly_announcement_recipients
   where announcement_id = (select id from public.foodly_announcements where title = 'اطلاعیه کافه‌های فعال')),
  3,
  'The active-restaurants audience excludes a suspended restaurant'
);

select ok(
  public.save_foodly_announcement(
    null,
    'b1000000-0000-4000-8000-000000000001',
    'اطلاعیه اشتراک‌های معتبر',
    'این متن فقط برای اشتراک‌های فعال و منقضی‌نشده منتشر می‌شود.',
    'active_subscriptions',
    null
  ) is not null,
  'The owner service can create an active-subscriptions draft'
);

select is(
  public.publish_foodly_announcement_now(
    (select id from public.foodly_announcements where title = 'اطلاعیه اشتراک‌های معتبر'),
    'b1000000-0000-4000-8000-000000000001'
  ),
  true,
  'The active-subscriptions announcement publishes'
);

select is(
  (select count(*)::integer from public.foodly_announcement_recipients
   where announcement_id = (select id from public.foodly_announcements where title = 'اطلاعیه اشتراک‌های معتبر')),
  2,
  'The active-subscriptions audience excludes the expired subscription'
);

select ok(
  public.save_foodly_announcement(
    null,
    'b1000000-0000-4000-8000-000000000001',
    'اطلاعیه زمان‌بندی‌شده',
    'این اطلاعیه باید پس از رسیدن زمان انتشار در صندوق مدیران قرار بگیرد.',
    'active_subscriptions',
    now() + interval '1 hour'
  ) is not null,
  'The owner service can schedule an announcement'
);

select is(
  (select status from public.foodly_announcements where title = 'اطلاعیه زمان‌بندی‌شده'),
  'scheduled',
  'A future announcement is marked scheduled'
);

select is(
  (select count(*)::integer from public.foodly_announcement_recipients
   where announcement_id = (select id from public.foodly_announcements where title = 'اطلاعیه زمان‌بندی‌شده')),
  0,
  'Scheduled recipients are not materialized before publication time'
);

update public.foodly_announcements
set scheduled_for = now() - interval '1 second'
where title = 'اطلاعیه زمان‌بندی‌شده';

select is(
  public.publish_due_foodly_announcements(50),
  1,
  'The due-announcement processor publishes one scheduled announcement'
);

select is(
  (select status from public.foodly_announcements where title = 'اطلاعیه زمان‌بندی‌شده'),
  'published',
  'A due scheduled announcement transitions to published'
);

select is(
  (select count(*)::integer from public.foodly_announcement_recipients
   where announcement_id = (select id from public.foodly_announcements where title = 'اطلاعیه زمان‌بندی‌شده')),
  2,
  'Scheduled audience is snapshotted at publication time'
);

select is(
  public.publish_due_foodly_announcements(50),
  0,
  'A second scheduled-release pass does not duplicate or republish completed notices'
);

select ok(
  public.save_foodly_announcement(
    null,
    'b1000000-0000-4000-8000-000000000001',
    'اطلاعیه لغوشدنی',
    'این پیش‌نویس برای آزمون لغو زمان‌بندی استفاده می‌شود.',
    'all_restaurants',
    now() + interval '1 hour'
  ) is not null,
  'The owner service can create another scheduled announcement'
);

select is(
  public.cancel_foodly_announcement(
    (select id from public.foodly_announcements where title = 'اطلاعیه لغوشدنی'),
    'b1000000-0000-4000-8000-000000000001',
    'تغییر برنامه انتشار'
  ),
  true,
  'The owner service can cancel a scheduled announcement with a reason'
);

select is(
  (select status from public.foodly_announcements where title = 'اطلاعیه لغوشدنی'),
  'cancelled',
  'Cancellation is persisted as a terminal state'
);

select is(
  (select count(*)::integer from public.foodly_announcement_recipients
   where announcement_id = (select id from public.foodly_announcements where title = 'اطلاعیه لغوشدنی')),
  0,
  'A cancelled scheduled notice never creates inbox recipients'
);

-- Capture IDs while running as service_role. Authenticated managers must not
-- need direct SELECT access to the recipient table to use their inbox.
select set_config(
  'test.own_announcement_recipient',
  (
    select recipient.id::text
    from public.foodly_announcement_recipients recipient
    join public.foodly_announcements announcement on announcement.id = recipient.announcement_id
    where recipient.recipient_user_id = 'b1000000-0000-4000-8000-000000000001'
      and announcement.title = 'اطلاعیه سراسری آزمایش'
  ),
  true
);
select set_config(
  'test.other_announcement_recipient',
  (
    select recipient.id::text
    from public.foodly_announcement_recipients recipient
    join public.foodly_announcements announcement on announcement.id = recipient.announcement_id
    where recipient.recipient_user_id = 'b1000000-0000-4000-8000-000000000004'
      and announcement.title = 'اطلاعیه سراسری آزمایش'
  ),
  true
);
select set_config(
  'test.announcement_id',
  (
    select announcement.id::text
    from public.foodly_announcements announcement
    where announcement.title = 'اطلاعیه سراسری آزمایش'
  ),
  true
);

reset role;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"b1000000-0000-4000-8000-000000000001","role":"authenticated","session_id":"b5000000-0000-4000-8000-000000000001"}',
  true
);
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claim.role','authenticated',true);

select throws_ok(
  $$select * from public.foodly_announcements$$,
  '42501',
  'permission denied for table foodly_announcements',
  'A restaurant manager cannot read the central authoring table directly'
);

select is(
  (select count(*)::integer from public.list_my_foodly_announcements(100)),
  4,
  'A manager receives the published announcements targeted to their restaurant'
);

select is(
  public.mark_my_foodly_announcement_read(
    current_setting('test.own_announcement_recipient')::uuid
  ),
  true,
  'A manager can mark their own announcement as read'
);

select ok(
  (
    select inbox.read_at is not null
    from public.list_my_foodly_announcements(100) inbox
    where inbox.announcement_id = current_setting('test.announcement_id')::uuid
  ),
  'Read state is persisted and visible through the manager inbox RPC'
);

select is(
  public.mark_my_foodly_announcement_read(
    current_setting('test.other_announcement_recipient')::uuid
  ),
  false,
  'A manager cannot mark another restaurant manager recipient as read'
);

reset role;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"b1000000-0000-4000-8000-000000000004","role":"authenticated","session_id":"b5000000-0000-4000-8000-000000000004"}',
  true
);
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000004',true);
select set_config('request.jwt.claim.role','authenticated',true);

select is(
  (select count(*)::integer from public.list_my_foodly_announcements(100)),
  4,
  'A second manager receives the same central notices only through their own recipient snapshot'
);

reset role;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"b1000000-0000-4000-8000-000000000005","role":"authenticated","session_id":"b5000000-0000-4000-8000-000000000005"}',
  true
);
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000005',true);
select set_config('request.jwt.claim.role','authenticated',true);

select throws_ok(
  $$select * from public.list_my_foodly_announcements(100)$$,
  '42501',
  'active_restaurant_manager_required',
  'A station worker cannot access the manager announcement inbox'
);

reset role;
set local role service_role;
select set_config('request.jwt.claims','{"role":"service_role"}',true);
select set_config('request.jwt.claim.role','service_role',true);

select throws_ok(
  $audit$update public.foodly_announcement_audit
    set details = '{"tampered":true}'::jsonb
    where announcement_id = (
      select id from public.foodly_announcements
      where title = 'اطلاعیه سراسری آزمایش'
    )$audit$,
  '55000',
  'foodly_announcement_audit_is_append_only',
  'Central announcement audit rows cannot be modified'
);

reset role;
select * from finish();
rollback;
