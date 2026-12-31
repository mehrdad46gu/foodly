-- Stage 8: central Foodly review moderation and auditable report resolution.
-- Central actions are exposed only to the server's service-role client. The
-- application additionally requires the configured Foodly owner and AAL2 MFA.

alter table public.customer_food_reviews
  add column visibility_status text not null default 'visible'
    check (visibility_status in ('visible', 'hidden')),
  add column moderation_reason text
    check (moderation_reason is null or char_length(moderation_reason) <= 1000),
  add column moderated_by uuid references auth.users(id) on delete set null,
  add column moderated_at timestamptz;

alter table public.customer_food_review_reports
  add column case_status text not null default 'pending'
    check (case_status in ('pending', 'in_review', 'actioned', 'dismissed')),
  add column resolution_note text
    check (resolution_note is null or char_length(resolution_note) <= 1000),
  add column resolved_by uuid references auth.users(id) on delete set null,
  add column resolved_at timestamptz;

create index customer_food_review_reports_case_queue_idx
  on public.customer_food_review_reports (case_status, created_at desc);

create index customer_food_review_reports_review_case_idx
  on public.customer_food_review_reports (restaurant_id, review_id, case_status, created_at desc);

create table public.customer_food_review_moderation_actions (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null,
  review_id uuid not null,
  actor_user_id uuid not null references auth.users(id) on delete restrict,
  action text not null check (action in (
    'review_started', 'reports_dismissed', 'review_hidden', 'review_restored'
  )),
  reason text not null check (char_length(trim(reason)) between 4 and 1000),
  from_visibility_status text not null check (from_visibility_status in ('visible', 'hidden')),
  to_visibility_status text not null check (to_visibility_status in ('visible', 'hidden')),
  affected_reports integer not null default 0 check (affected_reports >= 0),
  created_at timestamptz not null default now(),
  foreign key (restaurant_id, review_id)
    references public.customer_food_reviews(restaurant_id, id) on delete restrict,
  check (octet_length(reason) <= 4000)
);

create index customer_food_review_moderation_actions_review_idx
  on public.customer_food_review_moderation_actions (restaurant_id, review_id, created_at desc);

create or replace function private.prevent_customer_review_moderation_action_mutation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $append_only_review_audit$
begin
  raise exception 'review_moderation_audit_is_append_only' using errcode = '55000';
end;
$append_only_review_audit$;

create trigger customer_food_review_moderation_actions_append_only
  before update or delete on public.customer_food_review_moderation_actions
  for each row execute function private.prevent_customer_review_moderation_action_mutation();

create trigger customer_food_review_moderation_actions_no_truncate
  before truncate on public.customer_food_review_moderation_actions
  for each statement execute function private.prevent_customer_review_moderation_action_mutation();

revoke all on function private.prevent_customer_review_moderation_action_mutation()
  from public, anon, authenticated, service_role;

alter table public.customer_food_review_moderation_actions enable row level security;
revoke all on public.customer_food_review_moderation_actions
  from public, anon, authenticated;
grant select on public.customer_food_reviews,
  public.customer_food_review_reports,
  public.customer_food_review_moderation_actions
to service_role;

-- This RPC is intentionally service-role-only. The server action calls it only
-- after requireFoodlyOwner() confirms FOODLY_OWNER_USER_ID, the active device
-- session, a verified account, and AAL2 MFA. The actor is stored for audit.
create or replace function public.resolve_customer_food_review_case(
  p_review_id uuid,
  p_actor_user_id uuid,
  p_action text,
  p_reason text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $resolve_review_case$
declare
  v_restaurant_id uuid;
  v_visibility_status text;
  v_actor_active boolean;
  v_action text;
  v_affected_reports integer := 0;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;

  if p_review_id is null or p_actor_user_id is null
    or p_action is null
    or p_action not in ('start_review', 'dismiss_reports', 'hide_review', 'restore_review')
    or p_reason is null
    or char_length(trim(p_reason)) not between 4 and 1000 then
    raise exception 'invalid_review_moderation_action' using errcode = '22023';
  end if;

  select exists (
    select 1 from public.profiles p
    where p.id = p_actor_user_id
      and p.account_status = 'active'
      and p.phone_verified_at is not null
  ) into v_actor_active;

  if not v_actor_active then
    raise exception 'verified_moderator_required' using errcode = '42501';
  end if;

  select r.restaurant_id, r.visibility_status
  into v_restaurant_id, v_visibility_status
  from public.customer_food_reviews r
  where r.id = p_review_id
  for update;

  if v_restaurant_id is null then
    raise exception 'customer_review_not_found' using errcode = 'P0002';
  end if;

  if not exists (
    select 1
    from public.customer_food_review_reports reports
    where reports.restaurant_id = v_restaurant_id
      and reports.review_id = p_review_id
  ) then
    raise exception 'customer_review_has_no_reports' using errcode = '55000';
  end if;

  if p_action = 'start_review' then
    update public.customer_food_review_reports
    set case_status = 'in_review',
        resolution_note = null,
        resolved_by = null,
        resolved_at = null
    where restaurant_id = v_restaurant_id
      and review_id = p_review_id
      and case_status = 'pending';

    get diagnostics v_affected_reports = row_count;
    if v_affected_reports = 0 then
      raise exception 'no_pending_review_reports' using errcode = '55000';
    end if;
    v_action := 'review_started';

  elsif p_action = 'dismiss_reports' then
    update public.customer_food_review_reports
    set case_status = 'dismissed',
        resolution_note = trim(p_reason),
        resolved_by = p_actor_user_id,
        resolved_at = now()
    where restaurant_id = v_restaurant_id
      and review_id = p_review_id
      and case_status in ('pending', 'in_review');

    get diagnostics v_affected_reports = row_count;
    if v_affected_reports = 0 then
      raise exception 'no_open_review_reports' using errcode = '55000';
    end if;
    v_action := 'reports_dismissed';

  elsif p_action = 'hide_review' then
    if v_visibility_status = 'hidden' then
      raise exception 'customer_review_already_hidden' using errcode = '55000';
    end if;

    update public.customer_food_reviews
    set visibility_status = 'hidden',
        moderation_reason = trim(p_reason),
        moderated_by = p_actor_user_id,
        moderated_at = now(),
        updated_at = now()
    where id = p_review_id and restaurant_id = v_restaurant_id;

    update public.customer_food_review_reports
    set case_status = 'actioned',
        resolution_note = trim(p_reason),
        resolved_by = p_actor_user_id,
        resolved_at = now()
    where restaurant_id = v_restaurant_id
      and review_id = p_review_id
      and case_status in ('pending', 'in_review');

    get diagnostics v_affected_reports = row_count;
    v_action := 'review_hidden';

  elsif p_action = 'restore_review' then
    if v_visibility_status <> 'hidden' then
      raise exception 'customer_review_not_hidden' using errcode = '55000';
    end if;

    update public.customer_food_reviews
    set visibility_status = 'visible',
        moderation_reason = trim(p_reason),
        moderated_by = p_actor_user_id,
        moderated_at = now(),
        updated_at = now()
    where id = p_review_id and restaurant_id = v_restaurant_id;

    v_action := 'review_restored';
  end if;

  insert into public.customer_food_review_moderation_actions (
    restaurant_id, review_id, actor_user_id, action, reason,
    from_visibility_status, to_visibility_status, affected_reports
  ) values (
    v_restaurant_id, p_review_id, p_actor_user_id, v_action, trim(p_reason),
    v_visibility_status,
    case when p_action = 'hide_review' then 'hidden'
      when p_action = 'restore_review' then 'visible'
      else v_visibility_status end,
    v_affected_reports
  );

  return true;
end;
$resolve_review_case$;

revoke all on function public.resolve_customer_food_review_case(uuid, uuid, text, text)
  from public, anon, authenticated;
grant execute on function public.resolve_customer_food_review_case(uuid, uuid, text, text)
  to service_role;

-- A hidden review remains in its owner's private order history, but is no longer
-- returned by any public menu/review feed or by the restaurant's published inbox.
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
      and r.visibility_status = 'visible'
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
          and r.visibility_status = 'visible'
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
      and r.visibility_status = 'visible'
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
      and review.visibility_status = 'visible'
    order by review.created_at desc
    limit greatest(1, least(coalesce(p_limit, 100), 200))
  ) r
  join public.orders o
    on o.id = r.order_id and o.restaurant_id = r.restaurant_id;

  return v_result;
end;
$manager_reviews$;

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
  v_review_visibility text;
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

  select r.order_id, r.menu_item_id, r.visibility_status
  into v_review_order_id, v_review_item_id, v_review_visibility
  from public.customer_food_reviews r
  where r.id = p_review_id
    and r.restaurant_id = v_restaurant_id
    and r.deleted_at is null;

  if v_review_order_id is null or v_review_order_id = p_order_id
    or v_review_visibility <> 'visible' then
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

revoke all on function public.get_customer_order_reviews(uuid, text),
  public.get_public_food_reviews(uuid),
  public.list_restaurant_food_reviews(integer),
  public.report_customer_food_review(uuid, text, uuid, text, text)
from public;

grant execute on function public.get_customer_order_reviews(uuid, text),
  public.get_public_food_reviews(uuid),
  public.report_customer_food_review(uuid, text, uuid, text, text)
to anon, authenticated;
grant execute on function public.get_public_food_reviews(uuid) to service_role;
grant execute on function public.list_restaurant_food_reviews(integer)
to authenticated;
