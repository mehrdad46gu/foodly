-- Stage 8: verified customer reviews for delivered menu items.
-- Reviews are authenticated by the existing per-order bearer token; restaurant
-- moderation/response operations are restricted to the manager RPCs below.

create table public.customer_food_reviews (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null,
  order_id uuid not null,
  menu_item_id uuid not null,
  menu_item_name text not null check (char_length(trim(menu_item_name)) between 2 and 100),
  customer_display_name text not null check (char_length(trim(customer_display_name)) between 1 and 40),
  rating smallint not null check (rating between 1 and 5),
  comment text not null default '' check (char_length(comment) <= 1000),
  response_text text,
  response_by uuid references auth.users(id) on delete set null,
  response_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (restaurant_id, id),
  unique (restaurant_id, order_id, menu_item_id),
  foreign key (restaurant_id, order_id)
    references public.orders(restaurant_id, id) on delete restrict,
  foreign key (restaurant_id, menu_item_id)
    references public.menu_items(restaurant_id, id) on delete restrict,
  check (
    (response_text is null and response_by is null and response_at is null)
    or
    (response_text is not null and char_length(trim(response_text)) between 2 and 1000
      and response_by is not null and response_at is not null)
  )
);

create index customer_food_reviews_public_idx
  on public.customer_food_reviews (restaurant_id, menu_item_id, created_at desc)
  where deleted_at is null;

create index customer_food_reviews_manager_idx
  on public.customer_food_reviews (restaurant_id, created_at desc)
  where deleted_at is null;

create table public.customer_food_review_reports (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null,
  review_id uuid not null,
  reporting_order_id uuid not null,
  reason text not null check (reason in ('inappropriate', 'spam', 'false_information', 'other')),
  details text not null default '' check (char_length(details) <= 500),
  created_at timestamptz not null default now(),
  foreign key (restaurant_id, review_id)
    references public.customer_food_reviews(restaurant_id, id) on delete restrict,
  foreign key (restaurant_id, reporting_order_id)
    references public.orders(restaurant_id, id) on delete restrict,
  unique (restaurant_id, review_id, reporting_order_id)
);

create index customer_food_review_reports_review_idx
  on public.customer_food_review_reports (restaurant_id, review_id, created_at desc);

alter table public.customer_food_reviews enable row level security;
alter table public.customer_food_review_reports enable row level security;

revoke all on public.customer_food_reviews, public.customer_food_review_reports
from public, anon, authenticated;

create or replace function public.save_customer_food_review(
  p_order_id uuid,
  p_customer_access_token text,
  p_menu_item_id uuid,
  p_rating smallint,
  p_comment text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $save_review$
declare
  v_restaurant_id uuid;
  v_order_status text;
  v_customer_name text;
  v_item_name text;
  v_review public.customer_food_reviews%rowtype;
begin
  if p_order_id is null or p_menu_item_id is null
    or p_customer_access_token is null
    or p_customer_access_token !~ '^[a-f0-9]{64}$'
    or p_rating is null or p_rating not between 1 and 5
    or char_length(coalesce(p_comment, '')) > 1000 then
    raise exception 'invalid_customer_review' using errcode = '22023';
  end if;

  select o.restaurant_id, o.status, o.customer_name
  into v_restaurant_id, v_order_status, v_customer_name
  from public.orders o
  where o.id = p_order_id
    and o.customer_access_token_hash =
      encode(extensions.digest(p_customer_access_token, 'sha256'), 'hex')
  for share;

  if v_restaurant_id is null then
    raise exception 'customer_review_order_not_found' using errcode = 'P0002';
  end if;
  if v_order_status <> 'delivered' then
    raise exception 'customer_review_order_not_delivered' using errcode = '55000';
  end if;

  select min(oi.item_name) into v_item_name
  from public.order_items oi
  where oi.order_id = p_order_id
    and oi.restaurant_id = v_restaurant_id
    and oi.menu_item_id = p_menu_item_id;

  if v_item_name is null then
    raise exception 'customer_review_item_not_ordered' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended(p_order_id::text || ':' || p_menu_item_id::text, 83)
  );

  select * into v_review
  from public.customer_food_reviews r
  where r.restaurant_id = v_restaurant_id
    and r.order_id = p_order_id
    and r.menu_item_id = p_menu_item_id
  for update;

  if found then
    if v_review.deleted_at is not null then
      raise exception 'customer_review_already_deleted' using errcode = '55000';
    end if;
    if v_review.created_at < now() - interval '24 hours' then
      raise exception 'customer_review_edit_window_closed' using errcode = '55000';
    end if;

    update public.customer_food_reviews
    set rating = p_rating,
        comment = trim(coalesce(p_comment, '')),
        updated_at = now()
    where id = v_review.id
    returning * into v_review;
  else
    insert into public.customer_food_reviews (
      restaurant_id, order_id, menu_item_id, menu_item_name,
      customer_display_name, rating, comment
    ) values (
      v_restaurant_id, p_order_id, p_menu_item_id, v_item_name,
      left(coalesce(nullif(split_part(trim(v_customer_name), ' ', 1), ''), 'مشتری'), 40),
      p_rating, trim(coalesce(p_comment, ''))
    )
    returning * into v_review;
  end if;

  return jsonb_build_object(
    'id', v_review.id,
    'menu_item_id', v_review.menu_item_id,
    'menu_item_name', v_review.menu_item_name,
    'customer_display_name', v_review.customer_display_name,
    'rating', v_review.rating,
    'comment', v_review.comment,
    'response_text', v_review.response_text,
    'created_at', v_review.created_at,
    'updated_at', v_review.updated_at,
    'can_edit', v_review.created_at >= now() - interval '24 hours'
  );
end;
$save_review$;

create or replace function public.delete_customer_food_review(
  p_order_id uuid,
  p_customer_access_token text,
  p_review_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $delete_review$
declare
  v_restaurant_id uuid;
  v_order_status text;
  v_review public.customer_food_reviews%rowtype;
begin
  if p_order_id is null or p_review_id is null
    or p_customer_access_token is null
    or p_customer_access_token !~ '^[a-f0-9]{64}$' then
    raise exception 'invalid_customer_review' using errcode = '22023';
  end if;

  select o.restaurant_id, o.status
  into v_restaurant_id, v_order_status
  from public.orders o
  where o.id = p_order_id
    and o.customer_access_token_hash =
      encode(extensions.digest(p_customer_access_token, 'sha256'), 'hex')
  for share;

  if v_restaurant_id is null then
    raise exception 'customer_review_order_not_found' using errcode = 'P0002';
  end if;
  if v_order_status <> 'delivered' then
    raise exception 'customer_review_order_not_delivered' using errcode = '55000';
  end if;

  select * into v_review
  from public.customer_food_reviews r
  where r.id = p_review_id
    and r.restaurant_id = v_restaurant_id
    and r.order_id = p_order_id
  for update;

  if not found then
    raise exception 'customer_review_not_found' using errcode = 'P0002';
  end if;
  if v_review.deleted_at is not null then
    return true;
  end if;
  if v_review.created_at < now() - interval '24 hours' then
    raise exception 'customer_review_edit_window_closed' using errcode = '55000';
  end if;

  update public.customer_food_reviews
  set deleted_at = now(), updated_at = now()
  where id = p_review_id and restaurant_id = v_restaurant_id;

  return true;
end;
$delete_review$;

create or replace function public.report_customer_food_review(
  p_order_id uuid,
  p_customer_access_token text,
  p_review_id uuid,
  p_reason text,
  p_details text default ''
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $report_review$
declare
  v_restaurant_id uuid;
  v_order_status text;
  v_review_order_id uuid;
  v_review_item_id uuid;
begin
  if p_order_id is null or p_review_id is null
    or p_customer_access_token is null
    or p_customer_access_token !~ '^[a-f0-9]{64}$'
    or p_reason is null
    or p_reason not in ('inappropriate', 'spam', 'false_information', 'other')
    or char_length(coalesce(p_details, '')) > 500 then
    raise exception 'invalid_customer_review_report' using errcode = '22023';
  end if;

  select o.restaurant_id, o.status
  into v_restaurant_id, v_order_status
  from public.orders o
  where o.id = p_order_id
    and o.customer_access_token_hash =
      encode(extensions.digest(p_customer_access_token, 'sha256'), 'hex')
  for share;

  if v_restaurant_id is null then
    raise exception 'customer_review_order_not_found' using errcode = 'P0002';
  end if;
  if v_order_status <> 'delivered' then
    raise exception 'customer_review_order_not_delivered' using errcode = '55000';
  end if;

  select r.order_id, r.menu_item_id
  into v_review_order_id, v_review_item_id
  from public.customer_food_reviews r
  where r.id = p_review_id
    and r.restaurant_id = v_restaurant_id
    and r.deleted_at is null;

  if v_review_order_id is null or v_review_order_id = p_order_id then
    raise exception 'customer_review_not_reportable' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.order_items oi
    where oi.order_id = p_order_id
      and oi.restaurant_id = v_restaurant_id
      and oi.menu_item_id = v_review_item_id
  ) then
    raise exception 'customer_review_item_not_ordered' using errcode = '42501';
  end if;

  insert into public.customer_food_review_reports (
    restaurant_id, review_id, reporting_order_id, reason, details
  ) values (
    v_restaurant_id, p_review_id, p_order_id, p_reason, trim(coalesce(p_details, ''))
  )
  on conflict (restaurant_id, review_id, reporting_order_id) do nothing;

  return true;
end;
$report_review$;

create or replace function public.get_customer_order_reviews(
  p_order_id uuid,
  p_customer_access_token text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $customer_reviews$
declare
  v_restaurant_id uuid;
  v_order_status text;
  v_own_reviews jsonb;
  v_public_reviews jsonb;
begin
  if p_order_id is null or p_customer_access_token is null
    or p_customer_access_token !~ '^[a-f0-9]{64}$' then
    return null;
  end if;

  select o.restaurant_id, o.status
  into v_restaurant_id, v_order_status
  from public.orders o
  where o.id = p_order_id
    and o.customer_access_token_hash =
      encode(extensions.digest(p_customer_access_token, 'sha256'), 'hex');

  if v_restaurant_id is null or v_order_status <> 'delivered' then
    return null;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id,
    'menu_item_id', r.menu_item_id,
    'menu_item_name', r.menu_item_name,
    'customer_display_name', r.customer_display_name,
    'rating', r.rating,
    'comment', r.comment,
    'response_text', r.response_text,
    'created_at', r.created_at,
    'updated_at', r.updated_at,
    'deleted_at', r.deleted_at,
    'can_edit', r.deleted_at is null and r.created_at >= now() - interval '24 hours'
  ) order by r.created_at desc), '[]'::jsonb)
  into v_own_reviews
  from public.customer_food_reviews r
  where r.restaurant_id = v_restaurant_id
    and r.order_id = p_order_id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', recent.id,
    'menu_item_id', recent.menu_item_id,
    'menu_item_name', recent.menu_item_name,
    'customer_display_name', recent.customer_display_name,
    'rating', recent.rating,
    'comment', recent.comment,
    'response_text', recent.response_text,
    'created_at', recent.created_at
  ) order by recent.created_at desc), '[]'::jsonb)
  into v_public_reviews
  from (
    select r.id, r.menu_item_id, r.menu_item_name, r.customer_display_name,
      r.rating, r.comment, r.response_text, r.created_at
    from public.customer_food_reviews r
    where r.restaurant_id = v_restaurant_id
      and r.deleted_at is null
      and r.menu_item_id in (
        select distinct oi.menu_item_id
        from public.order_items oi
        where oi.order_id = p_order_id and oi.restaurant_id = v_restaurant_id
      )
    order by r.created_at desc
    limit 50
  ) recent;

  return jsonb_build_object(
    'own_reviews', v_own_reviews,
    'public_reviews', v_public_reviews
  );
end;
$customer_reviews$;

create or replace function public.get_public_food_reviews(p_restaurant_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $public_reviews$
declare
  v_result jsonb;
begin
  if p_restaurant_id is null or not exists (
    select 1
    from public.restaurants r
    join public.subscriptions s
      on s.owner_user_id = r.owner_user_id
     and s.restaurant_id = r.id
    join public.restaurant_settings rs on rs.restaurant_id = r.id
    where r.id = p_restaurant_id
      and r.status = 'active'
      and rs.public_menu_enabled
      and s.status = 'active'
      and s.expires_at > now()
  ) then
    return '[]'::jsonb;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'menu_item_id', stats.menu_item_id,
    'menu_item_name', stats.menu_item_name,
    'average_rating', stats.average_rating,
    'review_count', stats.review_count,
    'reviews', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', recent.id,
        'customer_display_name', recent.customer_display_name,
        'rating', recent.rating,
        'comment', recent.comment,
        'response_text', recent.response_text,
        'created_at', recent.created_at
      ) order by recent.created_at desc), '[]'::jsonb)
      from (
        select r.id, r.customer_display_name, r.rating, r.comment,
          r.response_text, r.created_at
        from public.customer_food_reviews r
        where r.restaurant_id = p_restaurant_id
          and r.menu_item_id = stats.menu_item_id
          and r.deleted_at is null
        order by r.created_at desc
        limit 5
      ) recent
    )
  ) order by stats.review_count desc, stats.menu_item_name), '[]'::jsonb)
  into v_result
  from (
    select r.menu_item_id,
      max(r.menu_item_name) as menu_item_name,
      round(avg(r.rating)::numeric, 1) as average_rating,
      count(*)::integer as review_count
    from public.customer_food_reviews r
    where r.restaurant_id = p_restaurant_id
      and r.deleted_at is null
    group by r.menu_item_id
    order by count(*) desc, max(r.menu_item_name)
    limit 30
  ) stats;

  return v_result;
end;
$public_reviews$;

create or replace function public.list_restaurant_food_reviews(p_limit integer default 100)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $manager_reviews$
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

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id,
    'order_number', o.order_number,
    'menu_item_id', r.menu_item_id,
    'menu_item_name', r.menu_item_name,
    'customer_display_name', r.customer_display_name,
    'rating', r.rating,
    'comment', r.comment,
    'response_text', r.response_text,
    'response_at', r.response_at,
    'created_at', r.created_at,
    'report_count', (
      select count(*)::integer
      from public.customer_food_review_reports rr
      where rr.restaurant_id = r.restaurant_id and rr.review_id = r.id
    )
  ) order by r.created_at desc), '[]'::jsonb)
  into v_result
  from (
    select review.*
    from public.customer_food_reviews review
    where review.restaurant_id = v_restaurant_id
      and review.deleted_at is null
    order by review.created_at desc
    limit greatest(1, least(coalesce(p_limit, 100), 200))
  ) r
  join public.orders o
    on o.id = r.order_id and o.restaurant_id = r.restaurant_id;

  return v_result;
end;
$manager_reviews$;

create or replace function public.respond_to_customer_food_review(
  p_review_id uuid,
  p_response_text text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $respond_review$
declare
  v_restaurant_id uuid;
begin
  select rm.restaurant_id into v_restaurant_id
  from public.restaurant_members rm
  where rm.user_id = auth.uid() and rm.status = 'active'
  limit 1;

  if v_restaurant_id is null or not private.is_manager(v_restaurant_id) then
    raise exception 'manager_permission_required' using errcode = '42501';
  end if;

  if p_review_id is null or p_response_text is null
    or char_length(trim(p_response_text)) not between 2 and 1000 then
    raise exception 'invalid_customer_review_response' using errcode = '22023';
  end if;

  update public.customer_food_reviews
  set response_text = trim(p_response_text),
      response_by = auth.uid(),
      response_at = now(),
      updated_at = now()
  where id = p_review_id
    and restaurant_id = v_restaurant_id
    and deleted_at is null
    and response_text is null;

  if not found then
    if exists (
      select 1 from public.customer_food_reviews r
      where r.id = p_review_id and r.restaurant_id = v_restaurant_id
        and r.response_text is not null
    ) then
      raise exception 'customer_review_already_answered' using errcode = '55000';
    end if;
    raise exception 'customer_review_not_found' using errcode = 'P0002';
  end if;

  return true;
end;
$respond_review$;

-- Include immutable order-item identifiers in the token-bound customer receipt.
-- Keep the existing restaurant identity fields from the Stage 6 override intact.
create or replace function public.get_customer_order(
  p_order_id uuid,
  p_customer_access_token text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $customer_order$
declare
  v_order public.orders%rowtype;
  v_table_label text;
  v_restaurant_name text;
  v_restaurant_slug text;
  v_items jsonb;
begin
  if p_order_id is null or p_customer_access_token is null
    or p_customer_access_token !~ '^[a-f0-9]{64}$' then
    return null;
  end if;

  select * into v_order
  from public.orders o
  where o.id = p_order_id
    and o.customer_access_token_hash =
      encode(extensions.digest(p_customer_access_token, 'sha256'), 'hex');

  if not found then return null; end if;

  select t.label, r.name, r.slug
  into v_table_label, v_restaurant_name, v_restaurant_slug
  from public.dining_tables t
  join public.restaurants r on r.id = t.restaurant_id
  where t.id = v_order.table_id and t.restaurant_id = v_order.restaurant_id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', oi.id,
    'menu_item_id', oi.menu_item_id,
    'item_name', oi.item_name,
    'quantity', oi.quantity,
    'unit_price_toman', oi.unit_price_toman,
    'line_total_toman', oi.line_total_toman,
    'customer_note', oi.customer_note,
    'preparation_status', oi.preparation_status
  ) order by oi.created_at), '[]'::jsonb)
  into v_items
  from public.order_items oi
  where oi.order_id = v_order.id and oi.restaurant_id = v_order.restaurant_id;

  return jsonb_build_object(
    'order_id', v_order.id,
    'order_number', v_order.order_number,
    'local_order_date', v_order.local_order_date,
    'status', v_order.status,
    'customer_name', v_order.customer_name,
    'table_label', v_table_label,
    'restaurant_name', v_restaurant_name,
    'restaurant_slug', v_restaurant_slug,
    'total_toman', v_order.total_toman,
    'order_note', v_order.order_note,
    'rejection_reason', v_order.rejection_reason,
    'cancellation_reason', v_order.cancellation_reason,
    'created_at', v_order.created_at,
    'confirmed_at', v_order.confirmed_at,
    'delivered_at', v_order.delivered_at,
    'items', v_items
  );
end;
$customer_order$;

revoke all on function public.save_customer_food_review(uuid, text, uuid, smallint, text),
  public.delete_customer_food_review(uuid, text, uuid),
  public.report_customer_food_review(uuid, text, uuid, text, text),
  public.get_customer_order_reviews(uuid, text),
  public.get_public_food_reviews(uuid),
  public.list_restaurant_food_reviews(integer),
  public.respond_to_customer_food_review(uuid, text)
from public;

grant execute on function public.save_customer_food_review(uuid, text, uuid, smallint, text),
  public.delete_customer_food_review(uuid, text, uuid),
  public.report_customer_food_review(uuid, text, uuid, text, text),
  public.get_customer_order_reviews(uuid, text),
  public.get_public_food_reviews(uuid)
to anon, authenticated;

-- The server-rendered public menu uses the server-only service-role client.
grant execute on function public.get_public_food_reviews(uuid) to service_role;

grant execute on function public.list_restaurant_food_reviews(integer),
  public.respond_to_customer_food_review(uuid, text)
to authenticated;
