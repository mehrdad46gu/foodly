begin;

select plan(15);

insert into auth.users (
  id,
  instance_id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  phone,
  phone_confirmed_at,
  created_at,
  updated_at,
  raw_app_meta_data,
  raw_user_meta_data
)
values
(
  '10000000-0000-4000-8000-000000000001',
  '00000000-0000-0000-0000-000000000000',
  'authenticated',
  'authenticated',
  'manager-a@foodly.test',
  'not-a-real-password-hash',
  now(),
  '+989120000001',
  now(),
  now(),
  now(),
  '{}'::jsonb,
  '{}'::jsonb
),
(
  '10000000-0000-4000-8000-000000000002',
  '00000000-0000-0000-0000-000000000000',
  'authenticated',
  'authenticated',
  'manager-b@foodly.test',
  'not-a-real-password-hash',
  now(),
  '+989120000002',
  now(),
  now(),
  now(),
  '{}'::jsonb,
  '{}'::jsonb
);

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  phone, phone_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data
)
values (
  '10000000-0000-4000-8000-000000000003',
  '00000000-0000-0000-0000-000000000000',
  'authenticated',
  'authenticated',
  'manager-c@foodly.test',
  'not-a-real-password-hash',
  now(),
  '+989120000005',
  now(),
  now(),
  now(),
  '{}'::jsonb,
  '{}'::jsonb
);

insert into public.restaurants (
  id, owner_user_id, name, slug, status
)
values
(
  '20000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000001',
  'رستوران آزمایشی الف',
  'tenant-test-a',
  'active'
),
(
  '20000000-0000-4000-8000-000000000002',
  '10000000-0000-4000-8000-000000000002',
  'رستوران آزمایشی ب',
  'tenant-test-b',
  'active'
);

insert into public.restaurants (id, owner_user_id, name, slug, status)
values (
  '20000000-0000-4000-8000-000000000003',
  '10000000-0000-4000-8000-000000000003',
  'رستوران آزمایشی پ',
  'tenant-test-c',
  'active'
);

insert into public.restaurant_members (
  restaurant_id, user_id, role, status, joined_at
)
values
(
  '20000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000001',
  'manager',
  'active',
  now()
),
(
  '20000000-0000-4000-8000-000000000002',
  '10000000-0000-4000-8000-000000000002',
  'manager',
  'active',
  now()
);

insert into public.restaurant_members (
  restaurant_id, user_id, role, status, joined_at
)
values (
  '20000000-0000-4000-8000-000000000003',
  '10000000-0000-4000-8000-000000000003',
  'manager',
  'active',
  now()
);

insert into public.trusted_devices (
  id, user_id, token_hash, device_name, user_agent
)
values
(
  '30000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000001',
  repeat('a', 64),
  'Device A',
  'Test Agent A'
),
(
  '30000000-0000-4000-8000-000000000002',
  '10000000-0000-4000-8000-000000000002',
  repeat('b', 64),
  'Device B',
  'Test Agent B'
);

insert into public.trusted_devices (
  id, user_id, token_hash, device_name, user_agent
)
values (
  '30000000-0000-4000-8000-000000000003',
  '10000000-0000-4000-8000-000000000003',
  repeat('c', 64),
  'Device C',
  'Test Agent C'
);

insert into public.device_sessions (
  user_id, session_id, trusted_device_id, device_name, user_agent
)
values
(
  '10000000-0000-4000-8000-000000000001',
  '40000000-0000-4000-8000-000000000001',
  '30000000-0000-4000-8000-000000000001',
  'Device A',
  'Test Agent A'
),
(
  '10000000-0000-4000-8000-000000000002',
  '40000000-0000-4000-8000-000000000002',
  '30000000-0000-4000-8000-000000000002',
  'Device B',
  'Test Agent B'
);

insert into public.device_sessions (
  user_id, session_id, trusted_device_id, device_name, user_agent
)
values (
  '10000000-0000-4000-8000-000000000003',
  '40000000-0000-4000-8000-000000000003',
  '30000000-0000-4000-8000-000000000003',
  'Device C',
  'Test Agent C'
);

insert into public.security_events (user_id, restaurant_id, event_type, details)
values
(
  '10000000-0000-4000-8000-000000000001',
  '20000000-0000-4000-8000-000000000001',
  'test_event_a',
  '{}'::jsonb
),
(
  '10000000-0000-4000-8000-000000000002',
  '20000000-0000-4000-8000-000000000002',
  'test_event_b',
  '{}'::jsonb
);

insert into public.staff_invitations (
  restaurant_id, phone_e164, full_name, role, status, invited_by, expires_at
)
values
(
  '20000000-0000-4000-8000-000000000001',
  '+989120000003',
  'کارمند الف',
  'cashier',
  'pending',
  '10000000-0000-4000-8000-000000000001',
  now() + interval '1 hour'
),
(
  '20000000-0000-4000-8000-000000000002',
  '+989120000004',
  'کارمند ب',
  'cashier',
  'pending',
  '10000000-0000-4000-8000-000000000002',
  now() + interval '1 hour'
);

insert into public.subscriptions (
  owner_user_id, restaurant_id, status, starts_at, expires_at
)
values
(
  '10000000-0000-4000-8000-000000000001',
  '20000000-0000-4000-8000-000000000001',
  'active',
  now() - interval '1 day',
  now() + interval '30 days'
),
(
  '10000000-0000-4000-8000-000000000002',
  '20000000-0000-4000-8000-000000000002',
  'active',
  now() - interval '1 day',
  now() + interval '30 days'
);

insert into public.subscriptions (
  owner_user_id, restaurant_id, status, starts_at, expires_at
)
values (
  '10000000-0000-4000-8000-000000000003',
  '20000000-0000-4000-8000-000000000003',
  'active',
  now() - interval '31 days',
  now() - interval '1 day'
);


insert into public.menu_categories (id, restaurant_id, name)
values
('50000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','دسته الف'),
('50000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','دسته ب');

insert into public.menu_items (id, restaurant_id, category_id, name, price_toman)
values
('51000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001','غذای الف',120000),
('51000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','50000000-0000-4000-8000-000000000002','غذای ب',130000);

insert into public.dining_tables (id, restaurant_id, label)
values
('52000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','میز الف'),
('52000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','میز ب');

insert into public.table_qr_codes (id, restaurant_id, table_id, token)
values
('53000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000001',repeat('a',48)),
('53000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','52000000-0000-4000-8000-000000000002',repeat('b',48));

set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated","session_id":"40000000-0000-4000-8000-000000000001"}',
  true
);
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claim.role', 'authenticated', true);


select is((select count(*)::integer from public.restaurant_settings),1,'Manager A sees only their restaurant presentation settings');
select is((select count(*)::integer from public.restaurant_business_hours),7,'Manager A sees only seven weekly hour rows for their restaurant');
select is((select count(*)::integer from public.menu_categories),1,'Manager A sees only their menu category');
select is((select count(*)::integer from public.menu_items),1,'Manager A sees only their menu items');
select is((select count(*)::integer from public.dining_tables),1,'Manager A sees only their dining table');
select is((select count(*)::integer from public.table_qr_codes),1,'Manager A sees only their QR identifiers');

select is(
  (select count(*)::integer from public.restaurants),
  1,
  'Manager A sees only their restaurant'
);
select is(
  (select count(*)::integer from public.restaurants where id = '20000000-0000-4000-8000-000000000002'),
  0,
  'Manager A cannot read restaurant B by ID'
);
select is(
  (select count(*)::integer from public.profiles),
  1,
  'Manager A can only read their own profile and not another tenant manager profile'
);
select is(
  (select count(*)::integer from public.trusted_devices),
  1,
  'Manager A sees only their trusted devices'
);
select is(
  (select count(*)::integer from public.device_sessions),
  1,
  'Manager A sees only their device sessions'
);
select is(
  (select count(*)::integer from public.active_staff_invitations),
  1,
  'Manager A sees only staff invitations for restaurant A'
);
select is(
  (select count(*)::integer from public.security_events),
  1,
  'Manager A sees only their own security events'
);


select set_config(
  'request.jwt.claims',
  '{"sub":"10000000-0000-4000-8000-000000000003","role":"authenticated","session_id":"40000000-0000-4000-8000-000000000003"}',
  true
);
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000003', true);
select is(
  (select count(*)::integer from public.restaurants),
  0,
  'An expired subscription cannot read its restaurant'
);
select is(
  public.current_user_has_permission(
    '20000000-0000-4000-8000-000000000003',
    'menu.view'
  ),
  false,
  'An expired subscription cannot pass operational permission checks'
);

reset role;
select * from finish();
rollback;
