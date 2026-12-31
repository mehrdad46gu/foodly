-- Dashboard-only aggregate metrics. Avoid loading order/customer details just to
-- render small counters on the restaurant dashboard.
create or replace function public.get_restaurant_dashboard_metrics()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $dashboard_metrics$
declare
  v_restaurant_id uuid;
begin
  select rm.restaurant_id
  into v_restaurant_id
  from public.restaurant_members rm
  where rm.user_id = (select auth.uid())
    and rm.status = 'active'
  limit 1;

  if v_restaurant_id is null
    or not private.has_permission(v_restaurant_id, 'dashboard.view') then
    raise exception 'dashboard_view_permission_required' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'categories_count',
    case when private.has_permission(v_restaurant_id, 'menu.view') then (
      select count(*)::bigint
      from public.menu_categories mc
      where mc.restaurant_id = v_restaurant_id
        and mc.deleted_at is null
    ) else null end,
    'items_count',
    case when private.has_permission(v_restaurant_id, 'menu.view') then (
      select count(*)::bigint
      from public.menu_items mi
      where mi.restaurant_id = v_restaurant_id
        and mi.deleted_at is null
    ) else null end,
    'active_tables_count',
    case when private.has_permission(v_restaurant_id, 'tables.view') then (
      select count(*)::bigint
      from public.dining_tables dt
      where dt.restaurant_id = v_restaurant_id
        and dt.deleted_at is null
        and dt.is_active
    ) else null end,
    'active_orders_count',
    case when private.has_permission(v_restaurant_id, 'orders.view') then (
      select count(*)::bigint
      from public.orders o
      where o.restaurant_id = v_restaurant_id
        and o.status in ('registered', 'confirmed', 'preparing')
    ) else null end,
    'low_stock_count',
    case when private.has_permission(v_restaurant_id, 'inventory.view') then (
      select count(*)::bigint
      from public.inventory_ingredients ii
      where ii.restaurant_id = v_restaurant_id
        and ii.is_active
        and ii.on_hand_quantity <= ii.reorder_threshold
    ) else null end
  );
end;
$dashboard_metrics$;

revoke all on function public.get_restaurant_dashboard_metrics()
  from public, anon, authenticated;
grant execute on function public.get_restaurant_dashboard_metrics()
  to authenticated;
