begin;

select plan(23);

select has_table('public', 'profiles', 'profiles table exists');
select has_table('public', 'restaurants', 'restaurants table exists');
select has_table('public', 'restaurant_members', 'restaurant membership table exists');
select has_table('public', 'device_sessions', 'device sessions table exists');
select has_table('public', 'staff_invitations', 'staff invitations table exists');
select has_view('public', 'active_staff_invitations', 'active staff invitation view exists');

select ok(
  (select relrowsecurity from pg_class where oid = 'public.profiles'::regclass),
  'RLS is enabled on profiles'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.restaurants'::regclass),
  'RLS is enabled on restaurants'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.restaurant_members'::regclass),
  'RLS is enabled on restaurant_members'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.staff_invitations'::regclass),
  'RLS is enabled on staff_invitations'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.device_sessions'::regclass),
  'RLS is enabled on device_sessions'
);

select ok(
  private.role_default_permission('manager'::public.member_role, 'finance.view'),
  'Manager role has the full permission ceiling'
);
select ok(
  private.role_default_permission('cashier'::public.member_role, 'orders.approve'),
  'Cashier can approve orders by default'
);
select ok(
  not private.role_default_permission('cashier'::public.member_role, 'finance.view'),
  'Cashier cannot access financial reports by default'
);
select ok(
  not private.role_default_permission('cashier'::public.member_role, 'staff.delete'),
  'Cashier cannot delete staff accounts'
);
select ok(
  private.role_default_permission('station'::public.member_role, 'station.orders.view'),
  'Station staff can view their station work'
);
select ok(
  not private.role_default_permission('station'::public.member_role, 'orders.customer_info'),
  'Station staff cannot view customer personal information'
);

select ok(
  not has_table_privilege('anon', 'public.profiles', 'SELECT'),
  'Anonymous users cannot read profiles'
);
select ok(
  not has_table_privilege('authenticated', 'public.profiles', 'INSERT'),
  'Authenticated users cannot create or edit profile identity rows directly'
);
select ok(
  not has_function_privilege(
    'authenticated',
    'public.provision_restaurant_for_paid_manager(uuid,text,text)',
    'EXECUTE'
  ),
  'A browser-authenticated user cannot provision a restaurant'
);
select ok(
  has_function_privilege(
    'service_role',
    'public.provision_restaurant_for_paid_manager(uuid,text,text)',
    'EXECUTE'
  ),
  'Only server service role can provision a manager restaurant'
);
select ok(
  not has_function_privilege(
    'anon',
    'public.record_login_failure(text,text)',
    'EXECUTE'
  ),
  'Anonymous clients cannot manipulate login security counters'
);
select ok(
  has_function_privilege(
    'authenticated',
    'public.accept_staff_invitation(uuid)',
    'EXECUTE'
  ),
  'An authenticated user can redeem a valid staff invitation'
);
select ok(
  has_function_privilege(
    'authenticated',
    'public.current_user_has_permission(uuid,text)',
    'EXECUTE'
  ),
  'Authenticated feature modules can check their effective permission'
);

select * from finish();

rollback;
