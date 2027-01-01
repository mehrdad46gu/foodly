-- FOODLY STAGING ONLY.
-- Apply only with .github/workflows/staging-database-setup.yml after confirming
-- FOODLY_STAGING_PROJECT_REF differs from the production SUPABASE_PROJECT_REF.
-- This fixture creates no phone verification, OTP challenge, trusted device,
-- staff session, or real customer data. It is not enabled by supabase/config.toml.

do $foodly_staging_fixture$
declare
  v_user_id uuid;
  v_restaurant_id uuid;
  v_coffee_category_id uuid;
  v_food_category_id uuid;
  v_coffee_item_id uuid;
  v_food_item_id uuid;
  v_table_id uuid;
  v_qr_token text;
begin
  select u.id
  into v_user_id
  from auth.users u
  where lower(u.email) = 'foodly-staging-owner@example.invalid'
  order by u.created_at
  limit 1;

  if v_user_id is null then
    raise exception
      'Staging fixture owner missing: create foodly-staging-owner@example.invalid in the Staging Auth dashboard first.';
  end if;

  -- Never mark phone_verified_at or auth.users.phone_confirmed_at here.
  update public.profiles
  set full_name = 'Foodly Staging Manager',
      account_status = 'active',
      updated_at = now()
  where id = v_user_id;

  select r.id
  into v_restaurant_id
  from public.restaurants r
  where r.owner_user_id = v_user_id;

  if v_restaurant_id is null then
    if exists (
      select 1 from public.restaurants r
      where r.slug = 'foodly-staging-cafe'
    ) then
      raise exception 'The staging fixture slug is already owned by another test identity.';
    end if;

    insert into public.restaurants (
      owner_user_id, name, slug, status, timezone
    )
    values (
      v_user_id, 'Foodly Staging Cafe', 'foodly-staging-cafe',
      'active', 'Asia/Tehran'
    )
    returning id into v_restaurant_id;
  else
    if exists (
      select 1 from public.restaurants r
      where r.slug = 'foodly-staging-cafe'
        and r.id <> v_restaurant_id
    ) then
      raise exception 'The staging fixture slug is already owned by another restaurant.';
    end if;

    update public.restaurants
    set name = 'Foodly Staging Cafe',
        slug = 'foodly-staging-cafe',
        status = 'active',
        timezone = 'Asia/Tehran',
        updated_at = now()
    where id = v_restaurant_id;
  end if;

  insert into public.subscriptions (
    owner_user_id, restaurant_id, status, starts_at, expires_at
  )
  values (
    v_user_id, v_restaurant_id, 'active', now(), now() + interval '60 days'
  )
  on conflict (owner_user_id) do update
  set restaurant_id = excluded.restaurant_id,
      status = 'active',
      starts_at = now(),
      expires_at = now() + interval '60 days',
      updated_at = now();

  insert into public.restaurant_members (
    restaurant_id, user_id, role, status, station_id, joined_at, removed_at
  )
  values (
    v_restaurant_id, v_user_id, 'manager', 'active', null, now(), null
  )
  on conflict (restaurant_id, user_id) do update
  set role = 'manager',
      status = 'active',
      station_id = null,
      joined_at = coalesce(public.restaurant_members.joined_at, now()),
      removed_at = null,
      updated_at = now();

  insert into public.restaurant_settings (restaurant_id)
  values (v_restaurant_id)
  on conflict (restaurant_id) do nothing;

  update public.restaurant_settings
  set public_description = 'محیط آزمایشی Foodly با داده‌های کاملاً ساختگی.',
      active_theme = 'sunrise',
      public_menu_enabled = true,
      ordering_enabled = true
  where restaurant_id = v_restaurant_id;

  insert into public.restaurant_business_hours (
    restaurant_id, weekday, is_closed, opens_at, closes_at
  )
  select v_restaurant_id, day_number, false, time '00:00', time '23:59'
  from generate_series(0, 6) as day_number
  on conflict (restaurant_id, weekday) do update
  set is_closed = false,
      opens_at = time '00:00',
      closes_at = time '23:59',
      updated_at = now();

  select c.id into v_coffee_category_id
  from public.menu_categories c
  where c.restaurant_id = v_restaurant_id
    and lower(c.name) = lower('قهوه')
    and c.deleted_at is null
  limit 1;

  if v_coffee_category_id is null then
    insert into public.menu_categories (restaurant_id, name, icon_key, sort_order)
    values (v_restaurant_id, 'قهوه', 'coffee', 10)
    returning id into v_coffee_category_id;
  else
    update public.menu_categories
    set icon_key = 'coffee', sort_order = 10, updated_at = now()
    where id = v_coffee_category_id;
  end if;

  select c.id into v_food_category_id
  from public.menu_categories c
  where c.restaurant_id = v_restaurant_id
    and lower(c.name) = lower('غذای آزمایشی')
    and c.deleted_at is null
  limit 1;

  if v_food_category_id is null then
    insert into public.menu_categories (restaurant_id, name, icon_key, sort_order)
    values (v_restaurant_id, 'غذای آزمایشی', 'pizza', 20)
    returning id into v_food_category_id;
  else
    update public.menu_categories
    set icon_key = 'pizza', sort_order = 20, updated_at = now()
    where id = v_food_category_id;
  end if;

  select i.id into v_coffee_item_id
  from public.menu_items i
  where i.restaurant_id = v_restaurant_id
    and i.name = 'لاته آزمایشی'
    and i.deleted_at is null
  limit 1;

  if v_coffee_item_id is null then
    insert into public.menu_items (
      restaurant_id, category_id, name, description, price_toman,
      is_available, sort_order
    )
    values (
      v_restaurant_id, v_coffee_category_id, 'لاته آزمایشی',
      'آیتم ساختگی برای آزمون مسیر منو و سفارش.', 110000, true, 10
    )
    returning id into v_coffee_item_id;
  else
    update public.menu_items
    set category_id = v_coffee_category_id,
        description = 'آیتم ساختگی برای آزمون مسیر منو و سفارش.',
        price_toman = 110000,
        is_available = true,
        updated_at = now()
    where id = v_coffee_item_id;
  end if;

  select i.id into v_food_item_id
  from public.menu_items i
  where i.restaurant_id = v_restaurant_id
    and i.name = 'ساندویچ آزمایشی'
    and i.deleted_at is null
  limit 1;

  if v_food_item_id is null then
    insert into public.menu_items (
      restaurant_id, category_id, name, description, price_toman,
      is_available, sort_order
    )
    values (
      v_restaurant_id, v_food_category_id, 'ساندویچ آزمایشی',
      'آیتم ساختگی برای آزمون گردش سفارش.', 180000, true, 10
    )
    returning id into v_food_item_id;
  else
    update public.menu_items
    set category_id = v_food_category_id,
        description = 'آیتم ساختگی برای آزمون گردش سفارش.',
        price_toman = 180000,
        is_available = true,
        updated_at = now()
    where id = v_food_item_id;
  end if;

  select t.id into v_table_id
  from public.dining_tables t
  where t.restaurant_id = v_restaurant_id
    and lower(t.label) = lower('STG-01')
    and t.deleted_at is null
  limit 1;

  if v_table_id is null then
    insert into public.dining_tables (
      restaurant_id, label, sort_order, is_active
    )
    values (v_restaurant_id, 'STG-01', 10, true)
    returning id into v_table_id;
  else
    update public.dining_tables
    set is_active = true, sort_order = 10, updated_at = now()
    where id = v_table_id;
  end if;

  v_qr_token := left(
    encode(
      extensions.digest(
        'foodly-staging-qr:' || v_restaurant_id::text || ':' || v_table_id::text,
        'sha256'
      ),
      'hex'
    ),
    48
  );

  insert into public.table_qr_codes (
    restaurant_id, table_id, token, is_active
  )
  values (v_restaurant_id, v_table_id, v_qr_token, true)
  on conflict (token) do update
  set restaurant_id = excluded.restaurant_id,
      table_id = excluded.table_id,
      is_active = true;
end;
$foodly_staging_fixture$;

select
  '/menu/' || r.slug || '/' || q.token as public_menu_path,
  'STG-01' as synthetic_table_label,
  'Foodly Staging Cafe' as synthetic_restaurant
from public.restaurants r
join public.table_qr_codes q
  on q.restaurant_id = r.id
join public.restaurant_members rm
  on rm.restaurant_id = r.id
where rm.user_id = (
  select u.id from auth.users u
  where lower(u.email) = 'foodly-staging-owner@example.invalid'
  limit 1
)
  and rm.role = 'manager'
  and q.is_active
  and q.token like '______%';
