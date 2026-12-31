-- Stage 9.4: central Foodly announcements with recipient snapshots,
-- a manager-only inbox, scheduled publishing, and append-only owner audit.

create table public.foodly_announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null
    check (char_length(trim(title)) between 4 and 120),
  body text not null
    check (char_length(trim(body)) between 10 and 5000),
  audience text not null
    check (audience in ('all_restaurants', 'active_restaurants', 'active_subscriptions')),
  status text not null default 'draft'
    check (status in ('draft', 'scheduled', 'published', 'cancelled', 'failed')),
  scheduled_for timestamptz,
  published_at timestamptz,
  cancelled_at timestamptz,
  created_by uuid not null references auth.users(id) on delete restrict,
  updated_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint foodly_announcements_schedule_state_check
    check (status <> 'scheduled' or scheduled_for is not null),
  constraint foodly_announcements_published_state_check
    check (status <> 'published' or published_at is not null),
  constraint foodly_announcements_cancelled_state_check
    check (status <> 'cancelled' or cancelled_at is not null)
);

create index foodly_announcements_owner_queue_idx
  on public.foodly_announcements (status, scheduled_for, created_at desc);

create table public.foodly_announcement_recipients (
  id uuid primary key default gen_random_uuid(),
  announcement_id uuid not null
    references public.foodly_announcements(id) on delete restrict,
  restaurant_id uuid not null,
  recipient_user_id uuid not null,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  foreign key (restaurant_id, recipient_user_id)
    references public.restaurant_members(restaurant_id, user_id) on delete restrict,
  unique (announcement_id, restaurant_id, recipient_user_id)
);

create index foodly_announcement_recipients_inbox_idx
  on public.foodly_announcement_recipients (recipient_user_id, restaurant_id, created_at desc);

create index foodly_announcement_recipients_announcement_idx
  on public.foodly_announcement_recipients (announcement_id, restaurant_id);

create table public.foodly_announcement_audit (
  id uuid primary key default gen_random_uuid(),
  announcement_id uuid not null
    references public.foodly_announcements(id) on delete restrict,
  actor_user_id uuid references auth.users(id) on delete restrict,
  event_type text not null
    check (event_type in ('created', 'updated', 'scheduled', 'unscheduled', 'published', 'cancelled', 'failed')),
  from_status text
    check (from_status is null or from_status in ('draft', 'scheduled', 'published', 'cancelled', 'failed')),
  to_status text not null
    check (to_status in ('draft', 'scheduled', 'published', 'cancelled', 'failed')),
  details jsonb not null default '{}'::jsonb
    check (jsonb_typeof(details) = 'object'),
  created_at timestamptz not null default now()
);

create index foodly_announcement_audit_history_idx
  on public.foodly_announcement_audit (announcement_id, created_at desc, id);

create or replace function private.prevent_foodly_announcement_audit_mutation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $append_only_foodly_announcement_audit$
begin
  raise exception 'foodly_announcement_audit_is_append_only' using errcode = '55000';
end;
$append_only_foodly_announcement_audit$;

create trigger foodly_announcement_audit_append_only
  before update or delete on public.foodly_announcement_audit
  for each row execute function private.prevent_foodly_announcement_audit_mutation();

create trigger foodly_announcement_audit_no_truncate
  before truncate on public.foodly_announcement_audit
  for each statement execute function private.prevent_foodly_announcement_audit_mutation();

revoke all on function private.prevent_foodly_announcement_audit_mutation()
  from public, anon, authenticated, service_role;

alter table public.foodly_announcements enable row level security;
alter table public.foodly_announcement_recipients enable row level security;
alter table public.foodly_announcement_audit enable row level security;

revoke all on public.foodly_announcements,
  public.foodly_announcement_recipients,
  public.foodly_announcement_audit
from public, anon, authenticated;

grant select, insert, update, delete on public.foodly_announcements,
  public.foodly_announcement_recipients,
  public.foodly_announcement_audit
to service_role;

-- Only the trusted owner server actions can create or edit an announcement.
-- The application guard additionally validates FOODLY_OWNER_USER_ID, the
-- active device session, verified phone, and AAL2 MFA.
create or replace function public.save_foodly_announcement(
  p_announcement_id uuid,
  p_actor_user_id uuid,
  p_title text,
  p_body text,
  p_audience text,
  p_scheduled_for timestamptz default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $save_foodly_announcement$
declare
  v_id uuid;
  v_old_status text;
  v_next_status text;
  v_actor_valid boolean;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;

  if p_actor_user_id is null
    or p_title is null
    or char_length(trim(p_title)) not between 4 and 120
    or p_body is null
    or char_length(trim(p_body)) not between 10 and 5000
    or p_audience is null
    or p_audience not in ('all_restaurants', 'active_restaurants', 'active_subscriptions') then
    raise exception 'invalid_foodly_announcement_input' using errcode = '22023';
  end if;

  if p_scheduled_for is not null
    and (p_scheduled_for <= now() or p_scheduled_for > now() + interval '365 days') then
    raise exception 'invalid_foodly_announcement_schedule' using errcode = '22023';
  end if;

  select exists (
    select 1
    from public.profiles p
    where p.id = p_actor_user_id
      and p.account_status = 'active'
      and p.phone_verified_at is not null
      and p.phone_e164 is not null
  ) into v_actor_valid;

  if not v_actor_valid then
    raise exception 'verified_foodly_owner_actor_required' using errcode = '42501';
  end if;

  v_next_status := case when p_scheduled_for is null then 'draft' else 'scheduled' end;

  if p_announcement_id is null then
    insert into public.foodly_announcements (
      title, body, audience, status, scheduled_for, created_by, updated_by
    ) values (
      trim(p_title), trim(p_body), p_audience, v_next_status,
      p_scheduled_for, p_actor_user_id, p_actor_user_id
    )
    returning id into v_id;

    insert into public.foodly_announcement_audit (
      announcement_id, actor_user_id, event_type, from_status, to_status, details
    ) values (
      v_id, p_actor_user_id, 'created', null, v_next_status,
      jsonb_build_object('audience', p_audience, 'title_length', char_length(trim(p_title)))
    );

    if v_next_status = 'scheduled' then
      insert into public.foodly_announcement_audit (
        announcement_id, actor_user_id, event_type, from_status, to_status, details
      ) values (
        v_id, p_actor_user_id, 'scheduled', 'draft', 'scheduled',
        jsonb_build_object('scheduled_for', p_scheduled_for)
      );
    end if;

    return v_id;
  end if;

  select a.status
  into v_old_status
  from public.foodly_announcements a
  where a.id = p_announcement_id
  for update;

  if v_old_status is null then
    raise exception 'foodly_announcement_not_found' using errcode = 'P0002';
  end if;

  if v_old_status not in ('draft', 'scheduled', 'failed') then
    raise exception 'foodly_announcement_is_not_editable' using errcode = '55000';
  end if;

  update public.foodly_announcements
  set title = trim(p_title),
      body = trim(p_body),
      audience = p_audience,
      status = v_next_status,
      scheduled_for = p_scheduled_for,
      published_at = null,
      cancelled_at = null,
      updated_by = p_actor_user_id,
      updated_at = now()
  where id = p_announcement_id;

  insert into public.foodly_announcement_audit (
    announcement_id, actor_user_id, event_type, from_status, to_status, details
  ) values (
    p_announcement_id, p_actor_user_id, 'updated', v_old_status, v_next_status,
    jsonb_build_object('audience', p_audience, 'title_length', char_length(trim(p_title)))
  );

  if v_next_status = 'scheduled' then
    insert into public.foodly_announcement_audit (
      announcement_id, actor_user_id, event_type, from_status, to_status, details
    ) values (
      p_announcement_id, p_actor_user_id, 'scheduled', v_old_status, 'scheduled',
      jsonb_build_object('scheduled_for', p_scheduled_for)
    );
  elsif v_old_status = 'scheduled' then
    insert into public.foodly_announcement_audit (
      announcement_id, actor_user_id, event_type, from_status, to_status, details
    ) values (
      p_announcement_id, p_actor_user_id, 'unscheduled', 'scheduled', 'draft',
      jsonb_build_object('reason', 'schedule_cleared_by_owner')
    );
  end if;

  return p_announcement_id;
end;
$save_foodly_announcement$;

create or replace function public.publish_foodly_announcement_now(
  p_announcement_id uuid,
  p_actor_user_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $publish_foodly_announcement$
declare
  v_audience text;
  v_status text;
  v_actor_valid boolean;
  v_recipient_count integer := 0;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;

  if p_announcement_id is null or p_actor_user_id is null then
    raise exception 'invalid_foodly_announcement_publish_input' using errcode = '22023';
  end if;

  select exists (
    select 1
    from public.profiles p
    where p.id = p_actor_user_id
      and p.account_status = 'active'
      and p.phone_verified_at is not null
      and p.phone_e164 is not null
  ) into v_actor_valid;

  if not v_actor_valid then
    raise exception 'verified_foodly_owner_actor_required' using errcode = '42501';
  end if;

  select a.audience, a.status
  into v_audience, v_status
  from public.foodly_announcements a
  where a.id = p_announcement_id
  for update;

  if v_status is null then
    raise exception 'foodly_announcement_not_found' using errcode = 'P0002';
  end if;

  if v_status not in ('draft', 'scheduled', 'failed') then
    raise exception 'foodly_announcement_not_publishable' using errcode = '55000';
  end if;

  insert into public.foodly_announcement_recipients (
    announcement_id, restaurant_id, recipient_user_id
  )
  select distinct
    p_announcement_id,
    r.id,
    r.owner_user_id
  from public.restaurants r
  join public.restaurant_members rm
    on rm.restaurant_id = r.id
    and rm.user_id = r.owner_user_id
    and rm.role = 'manager'
    and rm.status = 'active'
  join public.profiles profile
    on profile.id = rm.user_id
    and profile.account_status = 'active'
  left join public.subscriptions s
    on s.restaurant_id = r.id
    and s.owner_user_id = r.owner_user_id
  where
    (v_audience = 'all_restaurants' and r.status <> 'archived')
    or (v_audience = 'active_restaurants' and r.status = 'active')
    or (
      v_audience = 'active_subscriptions'
      and r.status = 'active'
      and s.status = 'active'
      and s.expires_at > now()
    )
  on conflict (announcement_id, restaurant_id, recipient_user_id) do nothing;

  get diagnostics v_recipient_count = row_count;

  if v_recipient_count = 0 then
    raise exception 'foodly_announcement_has_no_recipients' using errcode = '55000';
  end if;

  update public.foodly_announcements
  set status = 'published',
      scheduled_for = null,
      published_at = now(),
      cancelled_at = null,
      updated_by = p_actor_user_id,
      updated_at = now()
  where id = p_announcement_id;

  insert into public.foodly_announcement_audit (
    announcement_id, actor_user_id, event_type, from_status, to_status, details
  ) values (
    p_announcement_id, p_actor_user_id, 'published', v_status, 'published',
    jsonb_build_object('audience', v_audience, 'recipient_count', v_recipient_count, 'source', 'owner_action')
  );

  return true;
end;
$publish_foodly_announcement$;

create or replace function public.cancel_foodly_announcement(
  p_announcement_id uuid,
  p_actor_user_id uuid,
  p_reason text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $cancel_foodly_announcement$
declare
  v_status text;
  v_actor_valid boolean;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;

  if p_announcement_id is null or p_actor_user_id is null
    or p_reason is null or char_length(trim(p_reason)) not between 4 and 500 then
    raise exception 'invalid_foodly_announcement_cancellation' using errcode = '22023';
  end if;

  select exists (
    select 1
    from public.profiles p
    where p.id = p_actor_user_id
      and p.account_status = 'active'
      and p.phone_verified_at is not null
      and p.phone_e164 is not null
  ) into v_actor_valid;

  if not v_actor_valid then
    raise exception 'verified_foodly_owner_actor_required' using errcode = '42501';
  end if;

  select a.status
  into v_status
  from public.foodly_announcements a
  where a.id = p_announcement_id
  for update;

  if v_status is null then
    raise exception 'foodly_announcement_not_found' using errcode = 'P0002';
  end if;

  if v_status not in ('draft', 'scheduled', 'failed') then
    raise exception 'foodly_announcement_not_cancellable' using errcode = '55000';
  end if;

  update public.foodly_announcements
  set status = 'cancelled',
      scheduled_for = null,
      cancelled_at = now(),
      updated_by = p_actor_user_id,
      updated_at = now()
  where id = p_announcement_id;

  insert into public.foodly_announcement_audit (
    announcement_id, actor_user_id, event_type, from_status, to_status, details
  ) values (
    p_announcement_id, p_actor_user_id, 'cancelled', v_status, 'cancelled',
    jsonb_build_object('reason', trim(p_reason))
  );

  return true;
end;
$cancel_foodly_announcement$;

-- Called from the owner workspace and the manager inbox before reading due
-- notices. A future deployment may invoke this function from a scheduled
-- worker; until then publication is materialized on the next page request.
create or replace function public.publish_due_foodly_announcements(p_limit integer default 50)
returns integer
language plpgsql
security definer
set search_path = ''
as $publish_due_foodly_announcements$
declare
  v_announcement record;
  v_recipient_count integer;
  v_processed integer := 0;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;

  if p_limit is null or p_limit < 1 or p_limit > 100 then
    raise exception 'invalid_foodly_announcement_batch_size' using errcode = '22023';
  end if;

  for v_announcement in
    select a.id, a.audience, a.status
    from public.foodly_announcements a
    where a.status = 'scheduled'
      and a.scheduled_for <= now()
    order by a.scheduled_for, a.created_at, a.id
    for update skip locked
    limit p_limit
  loop
    insert into public.foodly_announcement_recipients (
      announcement_id, restaurant_id, recipient_user_id
    )
    select distinct
      v_announcement.id,
      r.id,
      r.owner_user_id
    from public.restaurants r
    join public.restaurant_members rm
      on rm.restaurant_id = r.id
      and rm.user_id = r.owner_user_id
      and rm.role = 'manager'
      and rm.status = 'active'
    join public.profiles profile
      on profile.id = rm.user_id
      and profile.account_status = 'active'
    left join public.subscriptions s
      on s.restaurant_id = r.id
      and s.owner_user_id = r.owner_user_id
    where
      (v_announcement.audience = 'all_restaurants' and r.status <> 'archived')
      or (v_announcement.audience = 'active_restaurants' and r.status = 'active')
      or (
        v_announcement.audience = 'active_subscriptions'
        and r.status = 'active'
        and s.status = 'active'
        and s.expires_at > now()
      )
    on conflict (announcement_id, restaurant_id, recipient_user_id) do nothing;

    get diagnostics v_recipient_count = row_count;

    if v_recipient_count > 0 then
      update public.foodly_announcements
      set status = 'published',
          scheduled_for = null,
          published_at = now(),
          updated_at = now()
      where id = v_announcement.id;

      insert into public.foodly_announcement_audit (
        announcement_id, actor_user_id, event_type, from_status, to_status, details
      ) values (
        v_announcement.id, null, 'published', 'scheduled', 'published',
        jsonb_build_object(
          'audience', v_announcement.audience,
          'recipient_count', v_recipient_count,
          'source', 'scheduled_release'
        )
      );
    else
      update public.foodly_announcements
      set status = 'failed',
          scheduled_for = null,
          updated_at = now()
      where id = v_announcement.id;

      insert into public.foodly_announcement_audit (
        announcement_id, actor_user_id, event_type, from_status, to_status, details
      ) values (
        v_announcement.id, null, 'failed', 'scheduled', 'failed',
        jsonb_build_object('reason', 'no_eligible_recipients', 'audience', v_announcement.audience)
      );
    end if;

    v_processed := v_processed + 1;
  end loop;

  return v_processed;
end;
$publish_due_foodly_announcements$;

create or replace function public.list_my_foodly_announcements(p_limit integer default 100)
returns table (
  recipient_id uuid,
  announcement_id uuid,
  title text,
  body text,
  audience text,
  published_at timestamptz,
  read_at timestamptz,
  received_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $list_my_foodly_announcements$
declare
  v_restaurant_id uuid;
begin
  if auth.uid() is null then
    raise exception 'authenticated_manager_required' using errcode = '42501';
  end if;

  if p_limit is null or p_limit < 1 or p_limit > 200 then
    raise exception 'invalid_foodly_announcement_limit' using errcode = '22023';
  end if;

  select rm.restaurant_id
  into v_restaurant_id
  from public.restaurant_members rm
  where rm.user_id = auth.uid()
    and rm.role = 'manager'
    and rm.status = 'active'
  limit 1;

  if v_restaurant_id is null or not private.is_manager(v_restaurant_id)
    or not exists (
      select 1
      from public.restaurants r
      join public.subscriptions s
        on s.restaurant_id = r.id
        and s.owner_user_id = r.owner_user_id
      where r.id = v_restaurant_id
        and r.status = 'active'
        and s.status = 'active'
        and s.expires_at > now()
    ) then
    raise exception 'active_restaurant_manager_required' using errcode = '42501';
  end if;

  return query
  select
    recipient.id,
    announcement.id,
    announcement.title,
    announcement.body,
    announcement.audience,
    announcement.published_at,
    recipient.read_at,
    recipient.created_at
  from public.foodly_announcement_recipients recipient
  join public.foodly_announcements announcement
    on announcement.id = recipient.announcement_id
  where recipient.recipient_user_id = auth.uid()
    and recipient.restaurant_id = v_restaurant_id
    and announcement.status = 'published'
    and announcement.published_at is not null
  order by announcement.published_at desc, announcement.id desc
  limit p_limit;
end;
$list_my_foodly_announcements$;

create or replace function public.mark_my_foodly_announcement_read(p_recipient_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $mark_my_foodly_announcement_read$
declare
  v_restaurant_id uuid;
begin
  if auth.uid() is null or p_recipient_id is null then
    return false;
  end if;

  select recipient.restaurant_id
  into v_restaurant_id
  from public.foodly_announcement_recipients recipient
  where recipient.id = p_recipient_id
    and recipient.recipient_user_id = auth.uid();

  if v_restaurant_id is null or not private.is_manager(v_restaurant_id)
    or not exists (
      select 1
      from public.restaurants r
      join public.subscriptions s
        on s.restaurant_id = r.id
        and s.owner_user_id = r.owner_user_id
      where r.id = v_restaurant_id
        and r.status = 'active'
        and s.status = 'active'
        and s.expires_at > now()
    ) then
    return false;
  end if;

  update public.foodly_announcement_recipients
  set read_at = coalesce(read_at, now())
  where id = p_recipient_id
    and recipient_user_id = auth.uid()
    and restaurant_id = v_restaurant_id;

  return found;
end;
$mark_my_foodly_announcement_read$;

revoke all on function public.save_foodly_announcement(uuid, uuid, text, text, text, timestamptz),
  public.publish_foodly_announcement_now(uuid, uuid),
  public.cancel_foodly_announcement(uuid, uuid, text),
  public.publish_due_foodly_announcements(integer),
  public.list_my_foodly_announcements(integer),
  public.mark_my_foodly_announcement_read(uuid)
from public, anon, authenticated, service_role;

grant execute on function public.save_foodly_announcement(uuid, uuid, text, text, text, timestamptz),
  public.publish_foodly_announcement_now(uuid, uuid),
  public.cancel_foodly_announcement(uuid, uuid, text),
  public.publish_due_foodly_announcements(integer)
to service_role;

grant execute on function public.list_my_foodly_announcements(integer),
  public.mark_my_foodly_announcement_read(uuid)
to authenticated;
