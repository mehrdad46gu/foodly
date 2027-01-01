-- LOCAL CI ONLY: asserts the staging fixture was applied correctly.
do $assert_staging_fixture$
declare
  v_user_id uuid;
  v_restaurant_id uuid;
  v_table_count integer;
  v_open_days integer;
  v_category_count integer;
  v_item_count integer;
  v_qr_count integer;
begin
  select id into v_user_id
  from auth.users
  where lower(email) = 'foodly-staging-owner@example.com';

  if v_user_id is null then
    raise exception 'Synthetic Staging Auth user was not created.';
  end if;

  if exists (
    select 1 from public.profiles
    where id = v_user_id and phone_verified_at is not null
  ) then
    raise exception 'Staging fixture must not mark the synthetic phone as verified.';
  end if;

  select id into v_restaurant_id
  from public.restaurants
  where owner_user_id = v_user_id
    and slug = 'foodly-staging-cafe'
    and status = 'active';

  if v_restaurant_id is null then
    raise exception 'Synthetic Staging restaurant is missing or inactive.';
  end if;

  if not exists (
    select 1 from public.subscriptions
    where owner_user_id = v_user_id
      and restaurant_id = v_restaurant_id
      and status = 'active'
      and expires_at > now()
  ) then
    raise exception 'Synthetic Staging subscription is missing or inactive.';
  end if;

  if not exists (
    select 1 from public.restaurant_members
    where restaurant_id = v_restaurant_id
      and user_id = v_user_id
      and role = 'manager'
      and status = 'active'
  ) then
    raise exception 'Synthetic Staging manager membership is missing.';
  end if;

  select count(*) into v_open_days
  from public.restaurant_business_hours
  where restaurant_id = v_restaurant_id
    and not is_closed
    and opens_at = time '00:00'
    and closes_at = time '23:59';

  if v_open_days <> 7 then
    raise exception 'Staging restaurant must have seven open synthetic weekdays.';
  end if;

  select count(*) into v_category_count
  from public.menu_categories
  where restaurant_id = v_restaurant_id
    and deleted_at is null;

  select count(*) into v_item_count
  from public.menu_items
  where restaurant_id = v_restaurant_id
    and deleted_at is null
    and is_available;

  select count(*) into v_table_count
  from public.dining_tables
  where restaurant_id = v_restaurant_id
    and label = 'STG-01'
    and is_active
    and deleted_at is null;

  select count(*) into v_qr_count
  from public.table_qr_codes q
  join public.dining_tables t
    on t.id = q.table_id and t.restaurant_id = q.restaurant_id
  where q.restaurant_id = v_restaurant_id
    and q.is_active
    and t.label = 'STG-01';

  if v_category_count < 2 or v_item_count < 2
    or v_table_count <> 1 or v_qr_count <> 1 then
    raise exception 'Staging menu/table/QR fixture is incomplete.';
  end if;
end;
$assert_staging_fixture$;

select
  '/menu/' || r.slug || '/' || q.token as public_menu_path,
  'STG-01' as synthetic_table_label,
  'Foodly Staging Cafe' as synthetic_restaurant
from public.restaurants r
join public.table_qr_codes q on q.restaurant_id = r.id
join public.restaurant_members rm on rm.restaurant_id = r.id
where r.slug = 'foodly-staging-cafe'
  and rm.user_id = (
    select id from auth.users
    where lower(email) = 'foodly-staging-owner@example.com'
    limit 1
  )
  and rm.role = 'manager'
  and q.is_active;
