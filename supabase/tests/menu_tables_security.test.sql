begin;

select plan(36);

select has_table('public','restaurant_settings','restaurant presentation settings table exists');
select has_table('public','restaurant_business_hours','weekly opening hours table exists');
select has_table('public','restaurant_special_hours','date-specific opening hours table exists');
select has_table('public','menu_categories','menu categories table exists');
select has_table('public','menu_items','menu items table exists');
select has_table('public','dining_tables','dining tables table exists');
select has_table('public','table_qr_codes','table QR identifiers table exists');
select has_table('public','table_reservations','table reservations table exists');
select has_column('public','table_reservations','verification_attempts','reservation phone attempts are tracked and capped');

select ok((select relrowsecurity from pg_class where oid='public.restaurant_settings'::regclass),'RLS enabled on restaurant settings');
select ok((select relrowsecurity from pg_class where oid='public.restaurant_business_hours'::regclass),'RLS enabled on weekly hours');
select ok((select relrowsecurity from pg_class where oid='public.restaurant_special_hours'::regclass),'RLS enabled on special hours');
select ok((select relrowsecurity from pg_class where oid='public.menu_categories'::regclass),'RLS enabled on menu categories');
select ok((select relrowsecurity from pg_class where oid='public.menu_items'::regclass),'RLS enabled on menu items');
select ok((select relrowsecurity from pg_class where oid='public.dining_tables'::regclass),'RLS enabled on dining tables');
select ok((select relrowsecurity from pg_class where oid='public.table_qr_codes'::regclass),'RLS enabled on table QR codes');
select ok((select relrowsecurity from pg_class where oid='public.table_reservations'::regclass),'RLS enabled on reservations');

select ok(not has_table_privilege('anon','public.restaurant_settings','SELECT'),'Anonymous SQL cannot read restaurant settings');
select ok(not has_table_privilege('anon','public.restaurant_business_hours','SELECT'),'Anonymous SQL cannot read business hours');
select ok(not has_table_privilege('anon','public.restaurant_special_hours','SELECT'),'Anonymous SQL cannot read special hours');
select ok(not has_table_privilege('anon','public.menu_categories','SELECT'),'Anonymous SQL cannot read menu categories');
select ok(not has_table_privilege('anon','public.menu_items','SELECT'),'Anonymous SQL cannot read menu items');
select ok(not has_table_privilege('anon','public.dining_tables','SELECT'),'Anonymous SQL cannot read dining tables');
select ok(not has_table_privilege('anon','public.table_qr_codes','SELECT'),'Anonymous SQL cannot enumerate QR tokens');
select ok(not has_table_privilege('anon','public.table_reservations','SELECT'),'Anonymous SQL cannot read reservation details');

select ok(not has_table_privilege('authenticated','public.table_qr_codes','INSERT'),'QR issuance is only available through the atomic RPC');
select ok(not has_table_privilege('authenticated','public.table_reservations','INSERT'),'Reservations cannot be inserted directly by clients');
select ok(not has_table_privilege('authenticated','public.table_reservations','UPDATE'),'Reservation changes must use guarded RPCs');
select ok(not has_column_privilege('authenticated','public.menu_items','sales_count','UPDATE'),'Restaurant users cannot alter sales ranking counters');
select ok(not has_column_privilege('authenticated','public.menu_items','sales_count','INSERT'),'Restaurant users cannot seed sales ranking counters');

select ok(has_function_privilege('authenticated','public.create_dining_table(text)','EXECUTE'),'Authenticated restaurant operators can create tables through guarded RPC');
select ok(has_function_privilege('authenticated','public.create_table_reservation(uuid,text,text,timestamp with time zone,timestamp with time zone,text)','EXECUTE'),'Authenticated users can invoke the manager-guarded reservation RPC');
select ok(has_function_privilege('anon','public.verify_table_reservation_access(text,text)','EXECUTE'),'Anonymous customer can verify a reservation phone without reading its record');

select ok(exists(select 1 from pg_indexes where schemaname='public' and indexname='table_qr_codes_token_key'),'QR token has a unique index');
select ok(exists(select 1 from pg_indexes where schemaname='public' and indexname='menu_categories_active_name_unique'),'Active category names are unique per restaurant');
select ok(exists(select 1 from pg_indexes where schemaname='public' and indexname='dining_tables_active_label_unique'),'Active table labels are unique per restaurant');

select * from finish();
rollback;
