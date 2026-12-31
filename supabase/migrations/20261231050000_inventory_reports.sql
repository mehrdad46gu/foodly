-- Stage 7: ingredient inventory, transactional stock ledger and management reports.
-- All writes and reads are exposed through tenant- and role-checked RPCs.

create table public.inventory_ingredients (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete restrict,
  name text not null check (char_length(trim(name)) between 2 and 100),
  unit text not null check (unit in ('g', 'kg', 'ml', 'l', 'piece')),
  on_hand_quantity numeric(16,3) not null default 0 check (on_hand_quantity >= 0),
  reorder_threshold numeric(16,3) not null default 0 check (reorder_threshold >= 0),
  average_unit_cost_toman numeric(16,4) not null default 0 check (average_unit_cost_toman >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (restaurant_id, id)
);

create unique index inventory_ingredients_name_unique
  on public.inventory_ingredients (restaurant_id, lower(name))
  where is_active;

create index inventory_ingredients_low_stock_idx
  on public.inventory_ingredients (restaurant_id, on_hand_quantity, reorder_threshold)
  where is_active;

create table public.menu_item_recipes (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null,
  menu_item_id uuid not null,
  ingredient_id uuid not null,
  quantity_per_item numeric(16,3) not null check (quantity_per_item > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (restaurant_id, id),
  unique (restaurant_id, menu_item_id, ingredient_id),
  foreign key (restaurant_id, menu_item_id)
    references public.menu_items(restaurant_id, id) on delete restrict,
  foreign key (restaurant_id, ingredient_id)
    references public.inventory_ingredients(restaurant_id, id) on delete restrict
);

create index menu_item_recipes_ingredient_idx
  on public.menu_item_recipes (restaurant_id, ingredient_id);

create table public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null,
  ingredient_id uuid not null,
  movement_type text not null check (movement_type in (
    'opening_balance', 'purchase', 'adjustment_in', 'adjustment_out',
    'order_consumption', 'order_reversal'
  )),
  quantity_change numeric(16,3) not null check (quantity_change <> 0),
  unit_cost_toman numeric(16,4) not null default 0 check (unit_cost_toman >= 0),
  reference_order_id uuid,
  reason text not null default '' check (char_length(reason) <= 300),
  actor_user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (restaurant_id, ingredient_id)
    references public.inventory_ingredients(restaurant_id, id) on delete restrict,
  foreign key (restaurant_id, reference_order_id)
    references public.orders(restaurant_id, id) on delete restrict
);

create index inventory_movements_ingredient_created_idx
  on public.inventory_movements (restaurant_id, ingredient_id, created_at desc);

create index inventory_movements_order_idx
  on public.inventory_movements (restaurant_id, reference_order_id)
  where reference_order_id is not null;

create unique index inventory_movements_order_once_idx
  on public.inventory_movements (restaurant_id, reference_order_id, ingredient_id, movement_type)
  where reference_order_id is not null
    and movement_type in ('order_consumption', 'order_reversal');

create table public.restaurant_expenses (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete restrict,
  expense_date date not null,
  category text not null check (category in (
    'rent', 'utilities', 'payroll', 'supplies', 'maintenance', 'marketing', 'other'
  )),
  description text not null check (char_length(trim(description)) between 2 and 300),
  amount_toman bigint not null check (amount_toman between 1 and 1000000000000),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (restaurant_id, id)
);

create index restaurant_expenses_date_idx
  on public.restaurant_expenses (restaurant_id, expense_date desc);

alter table public.inventory_ingredients enable row level security;
alter table public.menu_item_recipes enable row level security;
alter table public.inventory_movements enable row level security;
alter table public.restaurant_expenses enable row level security;

revoke all on public.inventory_ingredients, public.menu_item_recipes,
  public.inventory_movements, public.restaurant_expenses
from public, anon, authenticated;

create or replace function public.list_inventory_ingredients()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $list_inventory$
declare
  v_restaurant_id uuid;
  v_result jsonb;
begin
  select rm.restaurant_id into v_restaurant_id
  from public.restaurant_members rm
  where rm.user_id = auth.uid() and rm.status = 'active'
  limit 1;

  if v_restaurant_id is null
    or not private.has_permission(v_restaurant_id, 'inventory.view') then
    raise exception 'inventory_view_permission_required' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', i.id,
    'name', i.name,
    'unit', i.unit,
    'on_hand_quantity', i.on_hand_quantity,
    'reorder_threshold', i.reorder_threshold,
    'average_unit_cost_toman', i.average_unit_cost_toman,
    'is_low_stock', i.on_hand_quantity <= i.reorder_threshold,
    'recipe_count', (
      select count(*)::integer
      from public.menu_item_recipes r
      where r.restaurant_id = i.restaurant_id and r.ingredient_id = i.id
    )
  ) order by lower(i.name)), '[]'::jsonb)
  into v_result
  from public.inventory_ingredients i
  where i.restaurant_id = v_restaurant_id and i.is_active;

  return v_result;
end;
$list_inventory$;

create or replace function public.create_inventory_ingredient(
  p_name text,
  p_unit text,
  p_reorder_threshold numeric default 0,
  p_opening_quantity numeric default 0,
  p_opening_unit_cost_toman bigint default 0
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $create_ingredient$
declare
  v_restaurant_id uuid;
  v_ingredient_id uuid;
begin
  select rm.restaurant_id into v_restaurant_id
  from public.restaurant_members rm
  where rm.user_id = auth.uid() and rm.status = 'active'
  limit 1;

  if v_restaurant_id is null
    or not private.has_permission(v_restaurant_id, 'inventory.manage') then
    raise exception 'inventory_manage_permission_required' using errcode = '42501';
  end if;

  if p_name is null or char_length(trim(p_name)) not between 2 and 100
    or p_unit not in ('g', 'kg', 'ml', 'l', 'piece')
    or p_reorder_threshold is null or p_reorder_threshold < 0
    or p_opening_quantity is null or p_opening_quantity < 0
    or p_opening_unit_cost_toman is null or p_opening_unit_cost_toman < 0
    or p_opening_unit_cost_toman > 1000000000 then
    raise exception 'invalid_inventory_ingredient' using errcode = '22023';
  end if;

  insert into public.inventory_ingredients (
    restaurant_id, name, unit, on_hand_quantity, reorder_threshold, average_unit_cost_toman
  ) values (
    v_restaurant_id, trim(p_name), p_unit, p_opening_quantity,
    p_reorder_threshold, p_opening_unit_cost_toman
  )
  returning id into v_ingredient_id;

  if p_opening_quantity > 0 then
    insert into public.inventory_movements (
      restaurant_id, ingredient_id, movement_type, quantity_change,
      unit_cost_toman, reason, actor_user_id
    ) values (
      v_restaurant_id, v_ingredient_id, 'opening_balance', p_opening_quantity,
      p_opening_unit_cost_toman, 'موجودی اولیه', auth.uid()
    );
  end if;

  return v_ingredient_id;
exception
  when unique_violation then
    raise exception 'ingredient_name_already_exists' using errcode = '23505';
end;
$create_ingredient$;

create or replace function public.record_inventory_purchase(
  p_ingredient_id uuid,
  p_quantity numeric,
  p_total_cost_toman bigint,
  p_reason text default ''
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $purchase$
declare
  v_restaurant_id uuid;
  v_on_hand numeric(16,3);
  v_average_cost numeric(16,4);
  v_new_quantity numeric(16,3);
  v_purchase_unit_cost numeric(16,4);
  v_new_average_cost numeric(16,4);
begin
  select rm.restaurant_id into v_restaurant_id
  from public.restaurant_members rm
  where rm.user_id = auth.uid() and rm.status = 'active'
  limit 1;

  if v_restaurant_id is null
    or not private.has_permission(v_restaurant_id, 'inventory.manage') then
    raise exception 'inventory_manage_permission_required' using errcode = '42501';
  end if;

  if p_ingredient_id is null or p_quantity is null or p_quantity <= 0
    or p_quantity > 1000000000 or p_total_cost_toman is null
    or p_total_cost_toman < 0 or p_total_cost_toman > 1000000000000
    or char_length(coalesce(p_reason, '')) > 300 then
    raise exception 'invalid_inventory_purchase' using errcode = '22023';
  end if;

  select i.on_hand_quantity, i.average_unit_cost_toman
  into v_on_hand, v_average_cost
  from public.inventory_ingredients i
  where i.id = p_ingredient_id
    and i.restaurant_id = v_restaurant_id
    and i.is_active
  for update;

  if not found then
    raise exception 'ingredient_not_found' using errcode = 'P0002';
  end if;

  v_new_quantity := v_on_hand + p_quantity;
  v_purchase_unit_cost := p_total_cost_toman::numeric / p_quantity;
  v_new_average_cost := case
    when v_new_quantity = 0 then 0
    else ((v_on_hand * v_average_cost) + p_total_cost_toman)::numeric / v_new_quantity
  end;

  update public.inventory_ingredients
  set on_hand_quantity = v_new_quantity,
      average_unit_cost_toman = v_new_average_cost,
      updated_at = now()
  where id = p_ingredient_id and restaurant_id = v_restaurant_id;

  insert into public.inventory_movements (
    restaurant_id, ingredient_id, movement_type, quantity_change,
    unit_cost_toman, reason, actor_user_id
  ) values (
    v_restaurant_id, p_ingredient_id, 'purchase', p_quantity,
    v_purchase_unit_cost, coalesce(nullif(trim(p_reason), ''), 'خرید مواد اولیه'), auth.uid()
  );

  return true;
end;
$purchase$;

create or replace function public.adjust_inventory_stock(
  p_ingredient_id uuid,
  p_quantity_change numeric,
  p_reason text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $adjust_stock$
declare
  v_restaurant_id uuid;
  v_on_hand numeric(16,3);
  v_average_cost numeric(16,4);
  v_movement_type text;
begin
  select rm.restaurant_id into v_restaurant_id
  from public.restaurant_members rm
  where rm.user_id = auth.uid() and rm.status = 'active'
  limit 1;

  if v_restaurant_id is null
    or not private.has_permission(v_restaurant_id, 'inventory.manage') then
    raise exception 'inventory_manage_permission_required' using errcode = '42501';
  end if;

  if p_ingredient_id is null or p_quantity_change is null or p_quantity_change = 0
    or abs(p_quantity_change) > 1000000000
    or p_reason is null or char_length(trim(p_reason)) not between 2 and 300 then
    raise exception 'invalid_inventory_adjustment' using errcode = '22023';
  end if;

  select i.on_hand_quantity, i.average_unit_cost_toman
  into v_on_hand, v_average_cost
  from public.inventory_ingredients i
  where i.id = p_ingredient_id
    and i.restaurant_id = v_restaurant_id
    and i.is_active
  for update;

  if not found then
    raise exception 'ingredient_not_found' using errcode = 'P0002';
  end if;

  if v_on_hand + p_quantity_change < 0 then
    raise exception 'inventory_cannot_be_negative' using errcode = '23514';
  end if;

  v_movement_type := case when p_quantity_change > 0 then 'adjustment_in' else 'adjustment_out' end;

  update public.inventory_ingredients
  set on_hand_quantity = on_hand_quantity + p_quantity_change,
      updated_at = now()
  where id = p_ingredient_id and restaurant_id = v_restaurant_id;

  insert into public.inventory_movements (
    restaurant_id, ingredient_id, movement_type, quantity_change,
    unit_cost_toman, reason, actor_user_id
  ) values (
    v_restaurant_id, p_ingredient_id, v_movement_type, p_quantity_change,
    v_average_cost, trim(p_reason), auth.uid()
  );

  return true;
end;
$adjust_stock$;

create or replace function public.list_menu_item_recipes()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $list_recipes$
declare
  v_restaurant_id uuid;
  v_result jsonb;
begin
  select rm.restaurant_id into v_restaurant_id
  from public.restaurant_members rm
  where rm.user_id = auth.uid() and rm.status = 'active'
  limit 1;

  if v_restaurant_id is null
    or not private.has_permission(v_restaurant_id, 'inventory.view') then
    raise exception 'inventory_view_permission_required' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id,
    'menu_item_id', r.menu_item_id,
    'menu_item_name', mi.name,
    'ingredient_id', r.ingredient_id,
    'ingredient_name', i.name,
    'unit', i.unit,
    'quantity_per_item', r.quantity_per_item
  ) order by lower(mi.name), lower(i.name)), '[]'::jsonb)
  into v_result
  from public.menu_item_recipes r
  join public.menu_items mi
    on mi.id = r.menu_item_id and mi.restaurant_id = r.restaurant_id
  join public.inventory_ingredients i
    on i.id = r.ingredient_id and i.restaurant_id = r.restaurant_id
  where r.restaurant_id = v_restaurant_id;

  return v_result;
end;
$list_recipes$;

create or replace function public.save_menu_item_recipe(
  p_menu_item_id uuid,
  p_ingredient_id uuid,
  p_quantity_per_item numeric
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $save_recipe$
declare
  v_restaurant_id uuid;
  v_menu_item_id uuid;
begin
  select rm.restaurant_id into v_restaurant_id
  from public.restaurant_members rm
  where rm.user_id = auth.uid() and rm.status = 'active'
  limit 1;

  if v_restaurant_id is null
    or not private.has_permission(v_restaurant_id, 'inventory.manage') then
    raise exception 'inventory_manage_permission_required' using errcode = '42501';
  end if;

  if p_menu_item_id is null or p_ingredient_id is null
    or p_quantity_per_item is null or p_quantity_per_item <= 0
    or p_quantity_per_item > 1000000000 then
    raise exception 'invalid_recipe_component' using errcode = '22023';
  end if;

  select mi.id into v_menu_item_id
  from public.menu_items mi
  where mi.id = p_menu_item_id
    and mi.restaurant_id = v_restaurant_id
    and mi.deleted_at is null
  for update;

  if not found then
    raise exception 'menu_item_not_found' using errcode = 'P0002';
  end if;

  if not exists (
    select 1 from public.inventory_ingredients i
    where i.id = p_ingredient_id and i.restaurant_id = v_restaurant_id and i.is_active
  ) then
    raise exception 'ingredient_not_found' using errcode = 'P0002';
  end if;

  insert into public.menu_item_recipes (
    restaurant_id, menu_item_id, ingredient_id, quantity_per_item
  ) values (
    v_restaurant_id, p_menu_item_id, p_ingredient_id, p_quantity_per_item
  )
  on conflict (restaurant_id, menu_item_id, ingredient_id)
  do update set quantity_per_item = excluded.quantity_per_item, updated_at = now();

  return true;
end;
$save_recipe$;

create or replace function public.remove_menu_item_recipe(p_recipe_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $remove_recipe$
declare
  v_restaurant_id uuid;
  v_menu_item_id uuid;
begin
  select rm.restaurant_id into v_restaurant_id
  from public.restaurant_members rm
  where rm.user_id = auth.uid() and rm.status = 'active'
  limit 1;

  if v_restaurant_id is null
    or not private.has_permission(v_restaurant_id, 'inventory.manage') then
    raise exception 'inventory_manage_permission_required' using errcode = '42501';
  end if;

  select r.menu_item_id into v_menu_item_id
  from public.menu_item_recipes r
  where r.id = p_recipe_id and r.restaurant_id = v_restaurant_id;

  if not found then
    return false;
  end if;

  perform 1
  from public.menu_items mi
  where mi.id = v_menu_item_id and mi.restaurant_id = v_restaurant_id
  for update;

  delete from public.menu_item_recipes r
  where r.id = p_recipe_id and r.restaurant_id = v_restaurant_id;

  return found;
end;
$remove_recipe$;

create or replace function public.list_inventory_movements(
  p_ingredient_id uuid default null,
  p_limit integer default 50
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $list_movements$
declare
  v_restaurant_id uuid;
  v_result jsonb;
begin
  select rm.restaurant_id into v_restaurant_id
  from public.restaurant_members rm
  where rm.user_id = auth.uid() and rm.status = 'active'
  limit 1;

  if v_restaurant_id is null
    or not private.has_permission(v_restaurant_id, 'inventory.view') then
    raise exception 'inventory_view_permission_required' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', m.id,
    'ingredient_name', m.ingredient_name,
    'movement_type', m.movement_type,
    'quantity_change', m.quantity_change,
    'unit_cost_toman', m.unit_cost_toman,
    'reason', m.reason,
    'created_at', m.created_at
  ) order by m.created_at desc), '[]'::jsonb)
  into v_result
  from (
    select im.*, ii.name as ingredient_name
    from public.inventory_movements im
    join public.inventory_ingredients ii
      on ii.id = im.ingredient_id and ii.restaurant_id = im.restaurant_id
    where im.restaurant_id = v_restaurant_id
      and (p_ingredient_id is null or im.ingredient_id = p_ingredient_id)
    order by im.created_at desc
    limit greatest(1, least(coalesce(p_limit, 50), 100))
  ) m;

  return v_result;
end;
$list_movements$;

create or replace function public.record_restaurant_expense(
  p_expense_date date,
  p_category text,
  p_description text,
  p_amount_toman bigint
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $record_expense$
declare
  v_restaurant_id uuid;
  v_expense_id uuid;
begin
  select rm.restaurant_id into v_restaurant_id
  from public.restaurant_members rm
  where rm.user_id = auth.uid() and rm.status = 'active'
  limit 1;

  if v_restaurant_id is null or not private.is_manager(v_restaurant_id) then
    raise exception 'manager_permission_required' using errcode = '42501';
  end if;

  if p_expense_date is null or p_expense_date > (now() at time zone 'Asia/Tehran')::date + 1
    or p_expense_date < date '2000-01-01'
    or p_category not in ('rent', 'utilities', 'payroll', 'supplies', 'maintenance', 'marketing', 'other')
    or p_description is null or char_length(trim(p_description)) not between 2 and 300
    or p_amount_toman is null or p_amount_toman < 1 or p_amount_toman > 1000000000000 then
    raise exception 'invalid_restaurant_expense' using errcode = '22023';
  end if;

  insert into public.restaurant_expenses (
    restaurant_id, expense_date, category, description, amount_toman, created_by
  ) values (
    v_restaurant_id, p_expense_date, p_category, trim(p_description), p_amount_toman, auth.uid()
  )
  returning id into v_expense_id;

  return v_expense_id;
end;
$record_expense$;

create or replace function public.list_restaurant_expenses(
  p_from_date date,
  p_to_date date
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $list_expenses$
declare
  v_restaurant_id uuid;
  v_result jsonb;
begin
  select rm.restaurant_id into v_restaurant_id
  from public.restaurant_members rm
  where rm.user_id = auth.uid() and rm.status = 'active'
  limit 1;

  if v_restaurant_id is null or not private.is_manager(v_restaurant_id) then
    raise exception 'manager_permission_required' using errcode = '42501';
  end if;

  if p_from_date is null or p_to_date is null or p_from_date > p_to_date
    or p_to_date - p_from_date > 365 then
    raise exception 'invalid_report_range' using errcode = '22023';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', e.id,
    'expense_date', e.expense_date,
    'category', e.category,
    'description', e.description,
    'amount_toman', e.amount_toman,
    'created_at', e.created_at
  ) order by e.expense_date desc, e.created_at desc), '[]'::jsonb)
  into v_result
  from public.restaurant_expenses e
  where e.restaurant_id = v_restaurant_id
    and e.expense_date between p_from_date and p_to_date;

  return v_result;
end;
$list_expenses$;

create or replace function public.get_operational_reports(
  p_from_date date,
  p_to_date date
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $operational_reports$
declare
  v_restaurant_id uuid;
  v_days integer;
  v_previous_from date;
  v_previous_to date;
  v_result jsonb;
begin
  select rm.restaurant_id into v_restaurant_id
  from public.restaurant_members rm
  where rm.user_id = auth.uid() and rm.status = 'active'
  limit 1;

  if v_restaurant_id is null
    or not private.has_permission(v_restaurant_id, 'reports.operational') then
    raise exception 'operational_reports_permission_required' using errcode = '42501';
  end if;

  if p_from_date is null or p_to_date is null or p_from_date > p_to_date
    or p_to_date - p_from_date > 365 then
    raise exception 'invalid_report_range' using errcode = '22023';
  end if;

  v_days := p_to_date - p_from_date + 1;
  v_previous_to := p_from_date - 1;
  v_previous_from := v_previous_to - (v_days - 1);

  select jsonb_build_object(
    'from_date', p_from_date,
    'to_date', p_to_date,
    'summary', (
      select jsonb_build_object(
        'delivered_orders', count(*) filter (where o.status = 'delivered'),
        'sales_toman', coalesce(sum(o.total_toman) filter (where o.status = 'delivered'), 0),
        'average_order_toman', coalesce(
          (sum(o.total_toman) filter (where o.status = 'delivered')) /
          nullif(count(*) filter (where o.status = 'delivered'), 0), 0
        ),
        'rejected_orders', count(*) filter (where o.status = 'rejected'),
        'cancelled_orders', count(*) filter (where o.status = 'cancelled'),
        'registered_orders', count(*) filter (where o.status = 'registered'),
        'active_orders', count(*) filter (where o.status in ('confirmed', 'preparing')),
        'used_tables', count(distinct o.table_id) filter (where o.status = 'delivered'),
        'unique_customers', count(distinct o.customer_phone_e164) filter (where o.status = 'delivered')
      )
      from public.orders o
      where o.restaurant_id = v_restaurant_id
        and o.local_order_date between p_from_date and p_to_date
    ),
    'comparison', (
      select jsonb_build_object(
        'previous_sales_toman', coalesce(sum(o.total_toman) filter (where o.status = 'delivered'), 0),
        'previous_delivered_orders', count(*) filter (where o.status = 'delivered')
      )
      from public.orders o
      where o.restaurant_id = v_restaurant_id
        and o.local_order_date between v_previous_from and v_previous_to
    ),
    'daily_sales', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'date', d.day::date,
        'sales_toman', coalesce(s.sales_toman, 0),
        'delivered_orders', coalesce(s.delivered_orders, 0)
      ) order by d.day), '[]'::jsonb)
      from generate_series(p_from_date, p_to_date, interval '1 day') as d(day)
      left join (
        select o.local_order_date,
          sum(o.total_toman)::bigint as sales_toman,
          count(*)::integer as delivered_orders
        from public.orders o
        where o.restaurant_id = v_restaurant_id
          and o.status = 'delivered'
          and o.local_order_date between p_from_date and p_to_date
        group by o.local_order_date
      ) s on s.local_order_date = d.day::date
    ),
    'top_items', (
      select coalesce(jsonb_agg(x.row_data order by x.quantity desc), '[]'::jsonb)
      from (
        select jsonb_build_object(
          'menu_item_id', oi.menu_item_id,
          'item_name', oi.item_name,
          'quantity', sum(oi.quantity),
          'sales_toman', sum(oi.line_total_toman)
        ) as row_data, sum(oi.quantity) as quantity
        from public.order_items oi
        join public.orders o
          on o.id = oi.order_id and o.restaurant_id = oi.restaurant_id
        where oi.restaurant_id = v_restaurant_id
          and o.status = 'delivered'
          and o.local_order_date between p_from_date and p_to_date
        group by oi.menu_item_id, oi.item_name
        order by sum(oi.quantity) desc
        limit 10
      ) x
    ),
    'busy_hours', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'hour', h.hour,
        'delivered_orders', h.order_count,
        'sales_toman', h.sales_toman
      ) order by h.hour), '[]'::jsonb)
      from (
        select extract(hour from (o.created_at at time zone 'Asia/Tehran'))::integer as hour,
          count(*)::integer as order_count,
          sum(o.total_toman)::bigint as sales_toman
        from public.orders o
        where o.restaurant_id = v_restaurant_id
          and o.status = 'delivered'
          and o.local_order_date between p_from_date and p_to_date
        group by extract(hour from (o.created_at at time zone 'Asia/Tehran'))::integer
      ) h
    ),
    'tables', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'table_id', t.id,
        'table_label', t.label,
        'delivered_orders', t.order_count,
        'sales_toman', t.sales_toman,
        'average_order_toman', t.average_order_toman
      ) order by t.sales_toman desc), '[]'::jsonb)
      from (
        select dt.id, dt.label,
          count(*)::integer as order_count,
          sum(o.total_toman)::bigint as sales_toman,
          avg(o.total_toman)::bigint as average_order_toman
        from public.orders o
        join public.dining_tables dt
          on dt.id = o.table_id and dt.restaurant_id = o.restaurant_id
        where o.restaurant_id = v_restaurant_id
          and o.status = 'delivered'
          and o.local_order_date between p_from_date and p_to_date
        group by dt.id, dt.label
      ) t
    ),
    'rejection_reasons', (
      select coalesce(jsonb_agg(jsonb_build_object('reason', x.reason, 'count', x.reason_count)
        order by x.reason_count desc), '[]'::jsonb)
      from (
        select coalesce(nullif(trim(o.rejection_reason), ''), 'بدون دلیل ثبت‌شده') as reason,
          count(*)::integer as reason_count
        from public.orders o
        where o.restaurant_id = v_restaurant_id and o.status = 'rejected'
          and o.local_order_date between p_from_date and p_to_date
        group by coalesce(nullif(trim(o.rejection_reason), ''), 'بدون دلیل ثبت‌شده')
      ) x
    ),
    'cancellation_reasons', (
      select coalesce(jsonb_agg(jsonb_build_object('reason', x.reason, 'count', x.reason_count)
        order by x.reason_count desc), '[]'::jsonb)
      from (
        select coalesce(nullif(trim(o.cancellation_reason), ''), 'بدون دلیل ثبت‌شده') as reason,
          count(*)::integer as reason_count
        from public.orders o
        where o.restaurant_id = v_restaurant_id and o.status = 'cancelled'
          and o.local_order_date between p_from_date and p_to_date
        group by coalesce(nullif(trim(o.cancellation_reason), ''), 'بدون دلیل ثبت‌شده')
      ) x
    ),
    'customers', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'customer_name', x.customer_name,
        'customer_phone_e164', x.customer_phone_e164,
        'delivered_orders', x.order_count,
        'sales_toman', x.sales_toman
      ) order by x.sales_toman desc), '[]'::jsonb)
      from (
        select o.customer_name, o.customer_phone_e164,
          count(*)::integer as order_count,
          sum(o.total_toman)::bigint as sales_toman
        from public.orders o
        where o.restaurant_id = v_restaurant_id and o.status = 'delivered'
          and o.local_order_date between p_from_date and p_to_date
        group by o.customer_name, o.customer_phone_e164
        order by sum(o.total_toman) desc
        limit 20
      ) x
    )
  ) into v_result;

  return v_result;
end;
$operational_reports$;

create or replace function public.get_financial_reports(
  p_from_date date,
  p_to_date date
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $financial_reports$
declare
  v_restaurant_id uuid;
  v_result jsonb;
begin
  select rm.restaurant_id into v_restaurant_id
  from public.restaurant_members rm
  where rm.user_id = auth.uid() and rm.status = 'active'
  limit 1;

  if v_restaurant_id is null or not private.is_manager(v_restaurant_id) then
    raise exception 'manager_permission_required' using errcode = '42501';
  end if;

  if p_from_date is null or p_to_date is null or p_from_date > p_to_date
    or p_to_date - p_from_date > 365 then
    raise exception 'invalid_report_range' using errcode = '22023';
  end if;

  select jsonb_build_object(
    'from_date', p_from_date,
    'to_date', p_to_date,
    'sales_toman', (
      select coalesce(sum(o.total_toman), 0)
      from public.orders o
      where o.restaurant_id = v_restaurant_id and o.status = 'delivered'
        and o.local_order_date between p_from_date and p_to_date
    ),
    'cost_of_goods_toman', (
      select coalesce(sum((-m.quantity_change) * m.unit_cost_toman), 0)::bigint
      from public.inventory_movements m
      join public.orders o
        on o.id = m.reference_order_id and o.restaurant_id = m.restaurant_id
      where m.restaurant_id = v_restaurant_id
        and m.movement_type = 'order_consumption'
        and o.status = 'delivered'
        and o.local_order_date between p_from_date and p_to_date
    ),
    'expenses_toman', (
      select coalesce(sum(e.amount_toman), 0)
      from public.restaurant_expenses e
      where e.restaurant_id = v_restaurant_id
        and e.expense_date between p_from_date and p_to_date
    ),
    'expenses_by_category', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'category', x.category, 'amount_toman', x.amount_toman
      ) order by x.amount_toman desc), '[]'::jsonb)
      from (
        select e.category, sum(e.amount_toman)::bigint as amount_toman
        from public.restaurant_expenses e
        where e.restaurant_id = v_restaurant_id
          and e.expense_date between p_from_date and p_to_date
        group by e.category
      ) x
    ),
    'daily', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'date', d.day::date,
        'sales_toman', coalesce(s.sales_toman, 0),
        'cost_of_goods_toman', coalesce(s.cogs_toman, 0),
        'expenses_toman', coalesce(e.expenses_toman, 0),
        'estimated_profit_toman',
          coalesce(s.sales_toman, 0) - coalesce(s.cogs_toman, 0) - coalesce(e.expenses_toman, 0)
      ) order by d.day), '[]'::jsonb)
      from generate_series(p_from_date, p_to_date, interval '1 day') as d(day)
      left join (
        select o.local_order_date,
          sum(o.total_toman)::bigint as sales_toman,
          coalesce(sum((
            select coalesce(sum((-m.quantity_change) * m.unit_cost_toman), 0)
            from public.inventory_movements m
            where m.restaurant_id = o.restaurant_id
              and m.reference_order_id = o.id
              and m.movement_type = 'order_consumption'
          )), 0)::bigint as cogs_toman
        from public.orders o
        where o.restaurant_id = v_restaurant_id and o.status = 'delivered'
          and o.local_order_date between p_from_date and p_to_date
        group by o.local_order_date
      ) s on s.local_order_date = d.day::date
      left join (
        select e.expense_date, sum(e.amount_toman)::bigint as expenses_toman
        from public.restaurant_expenses e
        where e.restaurant_id = v_restaurant_id
          and e.expense_date between p_from_date and p_to_date
        group by e.expense_date
      ) e on e.expense_date = d.day::date
    )
  ) into v_result;

  return jsonb_build_object(
    'from_date', v_result -> 'from_date',
    'to_date', v_result -> 'to_date',
    'sales_toman', v_result -> 'sales_toman',
    'cost_of_goods_toman', v_result -> 'cost_of_goods_toman',
    'expenses_toman', v_result -> 'expenses_toman',
    'estimated_profit_toman',
      (v_result ->> 'sales_toman')::numeric
      - (v_result ->> 'cost_of_goods_toman')::numeric
      - (v_result ->> 'expenses_toman')::numeric,
    'expenses_by_category', v_result -> 'expenses_by_category',
    'daily', v_result -> 'daily'
  );
end;
$financial_reports$;

-- Order confirmation now deducts recipe ingredients while holding row locks.
create or replace function public.confirm_restaurant_order(p_order_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $confirm$
declare
  v_restaurant_id uuid;
  v_status text;
  v_actor_role public.member_role;
  v_lock record;
  v_shortage boolean;
begin
  select o.restaurant_id, o.status
  into v_restaurant_id, v_status
  from public.orders o
  where o.id = p_order_id
  for update;

  if v_restaurant_id is null or not private.has_permission(v_restaurant_id, 'orders.approve') then
    raise exception 'orders_approve_permission_required' using errcode = '42501';
  end if;
  if v_status <> 'registered' then
    raise exception 'order_is_not_pending' using errcode = '55000';
  end if;

  -- Lock menu items and stations before checking availability or recipes.
  for v_lock in
    select mi.id
    from public.menu_items mi
    join public.order_items oi
      on oi.menu_item_id = mi.id and oi.restaurant_id = mi.restaurant_id
    where oi.order_id = p_order_id and oi.restaurant_id = v_restaurant_id
    order by mi.id
    for share of mi
  loop
    null;
  end loop;

  for v_lock in
    select ps.id
    from public.preparation_stations ps
    join public.order_items oi
      on oi.station_id = ps.id and oi.restaurant_id = ps.restaurant_id
    where oi.order_id = p_order_id and oi.restaurant_id = v_restaurant_id
    order by ps.id
    for share of ps
  loop
    null;
  end loop;

  if exists (
    select 1 from public.order_items oi
    left join public.menu_items mi
      on mi.id = oi.menu_item_id and mi.restaurant_id = oi.restaurant_id
    left join public.preparation_stations ps
      on ps.id = oi.station_id and ps.restaurant_id = oi.restaurant_id
    where oi.order_id = p_order_id
      and oi.restaurant_id = v_restaurant_id
      and (mi.id is null or mi.deleted_at is not null or not mi.is_available
        or (oi.station_id is not null and (ps.id is null or not ps.is_active)))
  ) then
    raise exception 'order_contains_unavailable_items' using errcode = '55000';
  end if;

  -- Recipe rows are shared-locked so a concurrent recipe edit/removal
  -- cannot change the quantities after validation but before stock deduction.
  for v_lock in
    select r.id
    from public.menu_item_recipes r
    join public.order_items oi
      on oi.menu_item_id = r.menu_item_id and oi.restaurant_id = r.restaurant_id
    where oi.order_id = p_order_id and oi.restaurant_id = v_restaurant_id
    order by r.ingredient_id, r.id
    for share of r
  loop
    null;
  end loop;

  -- Lock every required ingredient in stable ID order to serialize concurrent orders.
  for v_lock in
    select ii.id
    from public.inventory_ingredients ii
    join (
      select r.ingredient_id
      from public.order_items oi
      join public.menu_item_recipes r
        on r.menu_item_id = oi.menu_item_id and r.restaurant_id = oi.restaurant_id
      where oi.order_id = p_order_id and oi.restaurant_id = v_restaurant_id
      group by r.ingredient_id
    ) required on required.ingredient_id = ii.id
    where ii.restaurant_id = v_restaurant_id
    order by ii.id
    for update of ii
  loop
    null;
  end loop;

  select exists (
    select 1
    from (
      select r.ingredient_id,
        sum(r.quantity_per_item * oi.quantity)::numeric(16,3) as required_quantity
      from public.order_items oi
      join public.menu_item_recipes r
        on r.menu_item_id = oi.menu_item_id and r.restaurant_id = oi.restaurant_id
      where oi.order_id = p_order_id and oi.restaurant_id = v_restaurant_id
      group by r.ingredient_id
    ) required
    join public.inventory_ingredients ii
      on ii.id = required.ingredient_id and ii.restaurant_id = v_restaurant_id
    where ii.on_hand_quantity < required.required_quantity or not ii.is_active
  ) into v_shortage;

  if v_shortage then
    raise exception 'insufficient_inventory' using errcode = '23514';
  end if;

  insert into public.inventory_movements (
    restaurant_id, ingredient_id, movement_type, quantity_change,
    unit_cost_toman, reference_order_id, reason, actor_user_id
  )
  select
    v_restaurant_id, required.ingredient_id, 'order_consumption',
    -required.required_quantity, ii.average_unit_cost_toman,
    p_order_id, 'مصرف مواد سفارش', auth.uid()
  from (
    select r.ingredient_id,
      sum(r.quantity_per_item * oi.quantity)::numeric(16,3) as required_quantity
    from public.order_items oi
    join public.menu_item_recipes r
      on r.menu_item_id = oi.menu_item_id and r.restaurant_id = oi.restaurant_id
    where oi.order_id = p_order_id and oi.restaurant_id = v_restaurant_id
    group by r.ingredient_id
  ) required
  join public.inventory_ingredients ii
    on ii.id = required.ingredient_id and ii.restaurant_id = v_restaurant_id;

  update public.inventory_ingredients ii
  set on_hand_quantity = ii.on_hand_quantity - required.required_quantity,
      updated_at = now()
  from (
    select r.ingredient_id,
      sum(r.quantity_per_item * oi.quantity)::numeric(16,3) as required_quantity
    from public.order_items oi
    join public.menu_item_recipes r
      on r.menu_item_id = oi.menu_item_id and r.restaurant_id = oi.restaurant_id
    where oi.order_id = p_order_id and oi.restaurant_id = v_restaurant_id
    group by r.ingredient_id
  ) required
  where ii.id = required.ingredient_id
    and ii.restaurant_id = v_restaurant_id;

  select rm.role into v_actor_role
  from public.restaurant_members rm
  where rm.restaurant_id = v_restaurant_id and rm.user_id = auth.uid() and rm.status = 'active';

  update public.order_items
  set preparation_status = case when station_id is null then 'ready' else 'waiting' end,
      updated_at = now()
  where order_id = p_order_id and restaurant_id = v_restaurant_id;

  update public.orders
  set status = 'confirmed', confirmed_at = now(), updated_at = now()
  where id = p_order_id and restaurant_id = v_restaurant_id;

  insert into public.order_status_events (
    restaurant_id, order_id, actor_user_id, from_status, to_status, source
  ) values (
    v_restaurant_id, p_order_id, auth.uid(), 'registered', 'confirmed',
    case when v_actor_role = 'manager' then 'manager' else 'cashier' end
  );

  return true;
end;
$confirm$;

-- Manager cancellation returns previously consumed ingredients through a compensating movement.
create or replace function public.cancel_restaurant_order(
  p_order_id uuid,
  p_reason text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $cancel$
declare
  v_restaurant_id uuid;
  v_status text;
  v_lock record;
begin
  if p_reason is null or char_length(trim(p_reason)) not between 2 and 300 then
    raise exception 'cancellation_reason_required' using errcode = '22023';
  end if;

  select o.restaurant_id, o.status into v_restaurant_id, v_status
  from public.orders o where o.id = p_order_id for update;

  if v_restaurant_id is null or not private.is_manager(v_restaurant_id) then
    raise exception 'manager_permission_required' using errcode = '42501';
  end if;
  if v_status not in ('confirmed', 'preparing') then
    raise exception 'only_confirmed_orders_can_be_cancelled' using errcode = '55000';
  end if;

  for v_lock in
    select ii.id
    from public.inventory_ingredients ii
    join public.inventory_movements m
      on m.ingredient_id = ii.id and m.restaurant_id = ii.restaurant_id
    where m.restaurant_id = v_restaurant_id
      and m.reference_order_id = p_order_id
      and m.movement_type = 'order_consumption'
    order by ii.id
    for update of ii
  loop
    null;
  end loop;

  with reversed as (
    insert into public.inventory_movements (
      restaurant_id, ingredient_id, movement_type, quantity_change,
      unit_cost_toman, reference_order_id, reason, actor_user_id
    )
    select
      m.restaurant_id, m.ingredient_id, 'order_reversal',
      -m.quantity_change, m.unit_cost_toman, p_order_id,
      'بازگشت موجودی بابت لغو سفارش', auth.uid()
    from public.inventory_movements m
    where m.restaurant_id = v_restaurant_id
      and m.reference_order_id = p_order_id
      and m.movement_type = 'order_consumption'
    returning ingredient_id, quantity_change
  )
  update public.inventory_ingredients ii
  set on_hand_quantity = ii.on_hand_quantity + reversed.quantity_change,
      updated_at = now()
  from reversed
  where ii.id = reversed.ingredient_id and ii.restaurant_id = v_restaurant_id;

  update public.orders
  set status = 'cancelled', cancellation_reason = trim(p_reason),
      resolved_at = now(), updated_at = now()
  where id = p_order_id and restaurant_id = v_restaurant_id;

  insert into public.order_status_events (
    restaurant_id, order_id, actor_user_id, from_status, to_status, source, reason
  ) values (
    v_restaurant_id, p_order_id, auth.uid(), v_status, 'cancelled', 'manager', trim(p_reason)
  );
  return true;
end;
$cancel$;

revoke all on function public.list_inventory_ingredients(),
  public.create_inventory_ingredient(text, text, numeric, numeric, bigint),
  public.record_inventory_purchase(uuid, numeric, bigint, text),
  public.adjust_inventory_stock(uuid, numeric, text),
  public.list_menu_item_recipes(),
  public.save_menu_item_recipe(uuid, uuid, numeric),
  public.remove_menu_item_recipe(uuid),
  public.list_inventory_movements(uuid, integer),
  public.record_restaurant_expense(date, text, text, bigint),
  public.list_restaurant_expenses(date, date),
  public.get_operational_reports(date, date),
  public.get_financial_reports(date, date)
from public, anon, authenticated;

grant execute on function public.list_inventory_ingredients(),
  public.list_menu_item_recipes(),
  public.list_inventory_movements(uuid, integer),
  public.get_operational_reports(date, date)
to authenticated;

grant execute on function public.create_inventory_ingredient(text, text, numeric, numeric, bigint),
  public.record_inventory_purchase(uuid, numeric, bigint, text),
  public.adjust_inventory_stock(uuid, numeric, text),
  public.save_menu_item_recipe(uuid, uuid, numeric),
  public.remove_menu_item_recipe(uuid),
  public.record_restaurant_expense(date, text, text, bigint),
  public.list_restaurant_expenses(date, date),
  public.get_financial_reports(date, date)
to authenticated;
