-- A single read-only SELECT; the returned token is a public menu locator, not an auth secret.
select
  '/menu/' || r.slug || '/' || q.token as public_menu_path,
  'STG-01' as synthetic_table_label,
  'Foodly Staging Cafe' as synthetic_restaurant
from public.restaurants r
join public.table_qr_codes q
  on q.restaurant_id = r.id
join public.restaurant_members rm
  on rm.restaurant_id = r.id
where r.slug = 'foodly-staging-cafe'
  and rm.user_id = (
    select id from auth.users
    where lower(email) = 'foodly-staging-owner@example.com'
    limit 1
  )
  and rm.role = 'manager'
  and q.is_active;
