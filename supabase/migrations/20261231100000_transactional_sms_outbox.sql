-- Stage 8: durable, provider-neutral transactional SMS outbox.
-- No provider is called from database code. The queue is populated atomically
-- with the business event and can only be claimed by trusted server workers.

create table public.sms_outbox (
  id uuid primary key default gen_random_uuid(),
  event_type text not null check (event_type in (
    'order_confirmed',
    'order_ready',
    'subscription_three_days',
    'subscription_one_hour'
  )),
  event_key text not null unique check (char_length(event_key) between 12 and 250),
  recipient_phone_e164 text,
  recipient_user_id uuid references auth.users(id) on delete set null,
  restaurant_id uuid references public.restaurants(id) on delete restrict,
  order_id uuid,
  subscription_id uuid references public.subscriptions(id) on delete restrict,
  subscription_reminder_job_id uuid references public.subscription_reminder_jobs(id) on delete restrict,
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload) = 'object'),
  scheduled_for timestamptz not null default now(),
  available_at timestamptz not null default now(),
  status text not null default 'pending'
    check (status in ('pending', 'processing', 'sent', 'failed', 'cancelled', 'suppressed')),
  attempts smallint not null default 0 check (attempts between 0 and 10),
  max_attempts smallint not null default 10 check (max_attempts between 1 and 10),
  lock_token uuid,
  locked_until timestamptz,
  last_error_code text check (
    last_error_code is null
    or (char_length(last_error_code) between 1 and 80 and last_error_code ~ '^[a-z0-9_]+$')
  ),
  provider_message_id text check (provider_message_id is null or char_length(provider_message_id) <= 160),
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (restaurant_id, order_id)
    references public.orders(restaurant_id, id) on delete restrict,
  check (attempts <= max_attempts),
  check (recipient_phone_e164 is null or recipient_phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  check (recipient_phone_e164 is not null or status in ('suppressed', 'cancelled')),
  check (
    (status = 'processing' and lock_token is not null and locked_until is not null)
    or (status <> 'processing' and lock_token is null and locked_until is null)
  ),
  check (
    (status = 'sent' and sent_at is not null)
    or (status <> 'sent' and sent_at is null)
  ),
  check (
    (
      event_type in ('order_confirmed', 'order_ready')
      and order_id is not null
      and restaurant_id is not null
      and subscription_id is null
      and subscription_reminder_job_id is null
      and (recipient_phone_e164 is not null or status = 'suppressed')
    )
    or
    (
      event_type in ('subscription_three_days', 'subscription_one_hour')
      and order_id is null
      and subscription_id is not null
      and subscription_reminder_job_id is not null
      and recipient_user_id is not null
    )
  )
);

create index sms_outbox_due_idx
  on public.sms_outbox (available_at, scheduled_for, created_at)
  where status = 'pending';

create index sms_outbox_recent_idx
  on public.sms_outbox (created_at desc);

create index sms_outbox_subscription_recipient_idx
  on public.sms_outbox (recipient_user_id, status, scheduled_for)
  where event_type in ('subscription_three_days', 'subscription_one_hour');

alter table public.orders
  add column customer_phone_verified_at timestamptz;

alter table public.sms_outbox enable row level security;
revoke all on public.sms_outbox from public, anon, authenticated;
grant select on public.sms_outbox to service_role;

-- A ready notification is queued once, only when every item is ready.
-- It is checked both when the order is first confirmed (orders without stations)
-- and when a station marks its final outstanding item ready.
create or replace function private.enqueue_order_ready_sms_if_complete(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $enqueue_ready$
declare
  v_restaurant_id uuid;
  v_phone text;
  v_order_number integer;
  v_local_order_date date;
  v_restaurant_name text;
  v_phone_verified boolean;
begin
  select o.restaurant_id, o.customer_phone_e164, o.order_number,
    o.local_order_date, r.name, o.customer_phone_verified_at is not null
  into v_restaurant_id, v_phone, v_order_number,
    v_local_order_date, v_restaurant_name, v_phone_verified
  from public.orders o
  join public.restaurants r on r.id = o.restaurant_id
  where o.id = p_order_id
    and o.status in ('confirmed', 'preparing');

  if not found or not exists (
    select 1 from public.order_items oi
    where oi.order_id = p_order_id
      and oi.restaurant_id = v_restaurant_id
  ) then
    return;
  end if;

  if exists (
    select 1 from public.order_items oi
    where oi.order_id = p_order_id
      and oi.restaurant_id = v_restaurant_id
      and oi.preparation_status <> 'ready'
  ) then
    return;
  end if;

  insert into public.sms_outbox (
    event_type, event_key, recipient_phone_e164, restaurant_id,
    order_id, payload, scheduled_for, available_at, status, last_error_code
  )
  values (
    'order_ready',
    'order:' || p_order_id::text || ':ready',
    case when v_phone_verified then v_phone else null end,
    v_restaurant_id,
    p_order_id,
    jsonb_build_object(
      'restaurant_name', v_restaurant_name,
      'order_number', v_order_number,
      'local_order_date', v_local_order_date
    ),
    now(),
    now(),
    case when v_phone_verified then 'pending' else 'suppressed' end,
    case when v_phone_verified then null else 'recipient_phone_unverified' end
  )
  on conflict (event_key) do nothing;
end;
$enqueue_ready$;

revoke all on function private.enqueue_order_ready_sms_if_complete(uuid)
  from public, anon, authenticated, service_role;

create or replace function private.enqueue_order_status_sms()
returns trigger
language plpgsql
security definer
set search_path = ''
as $enqueue_order_status$
declare
  v_phone text;
  v_order_number integer;
  v_local_order_date date;
  v_restaurant_name text;
  v_phone_verified boolean;
begin
  if new.to_status = 'confirmed' then
    select o.customer_phone_e164, o.order_number, o.local_order_date, r.name,
      o.customer_phone_verified_at is not null
    into v_phone, v_order_number, v_local_order_date, v_restaurant_name,
      v_phone_verified
    from public.orders o
    join public.restaurants r on r.id = o.restaurant_id
    where o.id = new.order_id
      and o.restaurant_id = new.restaurant_id;

    if found then
      insert into public.sms_outbox (
        event_type, event_key, recipient_phone_e164, restaurant_id,
        order_id, payload, scheduled_for, available_at, status, last_error_code
      )
      values (
        'order_confirmed',
        'order:' || new.order_id::text || ':confirmed',
        case when v_phone_verified then v_phone else null end,
        new.restaurant_id,
        new.order_id,
        jsonb_build_object(
          'restaurant_name', v_restaurant_name,
          'order_number', v_order_number,
          'local_order_date', v_local_order_date
        ),
        now(),
        now(),
        case when v_phone_verified then 'pending' else 'suppressed' end,
        case when v_phone_verified then null else 'recipient_phone_unverified' end
      )
      on conflict (event_key) do nothing;
    end if;

    perform private.enqueue_order_ready_sms_if_complete(new.order_id);
  elsif new.to_status in ('rejected', 'cancelled') then
    update public.sms_outbox
    set status = 'cancelled',
        lock_token = null,
        locked_until = null,
        last_error_code = 'order_no_longer_active',
        updated_at = now()
    where order_id = new.order_id
      and event_type in ('order_confirmed', 'order_ready')
      and status in ('pending', 'processing', 'suppressed');
  end if;

  return new;
end;
$enqueue_order_status$;

revoke all on function private.enqueue_order_status_sms()
  from public, anon, authenticated, service_role;

create trigger order_status_events_enqueue_sms
  after insert on public.order_status_events
  for each row execute function private.enqueue_order_status_sms();

create or replace function private.enqueue_order_ready_sms_from_item()
returns trigger
language plpgsql
security definer
set search_path = ''
as $enqueue_ready_item$
begin
  if new.preparation_status = 'ready'
    and old.preparation_status is distinct from new.preparation_status then
    perform private.enqueue_order_ready_sms_if_complete(new.order_id);
  end if;
  return new;
end;
$enqueue_ready_item$;

revoke all on function private.enqueue_order_ready_sms_from_item()
  from public, anon, authenticated, service_role;

create trigger order_items_enqueue_ready_sms
  after update of preparation_status on public.order_items
  for each row
  when (new.preparation_status = 'ready' and old.preparation_status is distinct from new.preparation_status)
  execute function private.enqueue_order_ready_sms_from_item();



-- Customer order phones are user-entered and may not receive transactional SMS
-- until a dedicated customer verification flow marks them as verified.
create or replace function private.sync_order_sms_recipient_phone()
returns trigger
language plpgsql
security definer
set search_path = ''
as $sync_order_phone$
declare
  v_phone text;
begin
  v_phone := case
    when new.customer_phone_verified_at is not null
      and new.customer_phone_e164 ~ '^\+[1-9][0-9]{7,14}$'
    then new.customer_phone_e164
    else null
  end;

  update public.sms_outbox o
  set recipient_phone_e164 = v_phone,
      status = case when v_phone is null then 'suppressed' else 'pending' end,
      available_at = case
        when v_phone is null then o.available_at
        else greatest(o.scheduled_for, now())
      end,
      last_error_code = case
        when v_phone is null then 'recipient_phone_unverified'
        else null
      end,
      updated_at = now()
  where o.order_id = new.id
    and o.event_type in ('order_confirmed', 'order_ready')
    and o.status in ('pending', 'suppressed')
    and new.status in ('confirmed', 'preparing', 'delivered');

  return new;
end;
$sync_order_phone$;

revoke all on function private.sync_order_sms_recipient_phone()
  from public, anon, authenticated, service_role;

create trigger orders_sync_sms_recipient_phone
  after update of customer_phone_e164, customer_phone_verified_at on public.orders
  for each row
  when (
    old.customer_phone_e164 is distinct from new.customer_phone_e164
    or old.customer_phone_verified_at is distinct from new.customer_phone_verified_at
  )
  execute function private.sync_order_sms_recipient_phone();

-- The existing subscription_reminder_jobs table remains the authoritative
-- schedule. Its rows are copied to the common outbox; unverified owner phones
-- are suppressed instead of being sent to an unverified destination.

create or replace function private.sync_subscription_reminder_sms_outbox()
returns trigger
language plpgsql
security definer
set search_path = ''
as $sync_subscription_sms$
declare
  v_phone text;
  v_restaurant_id uuid;
  v_restaurant_name text;
  v_event_type text;
  v_event_key text;
  v_status text;
begin
  if tg_op = 'INSERT' then
    select
      case
        when u.phone_confirmed_at is not null and u.phone ~ '^\+[1-9][0-9]{7,14}$'
          then u.phone
        else null
      end,
      s.restaurant_id,
      r.name
    into v_phone, v_restaurant_id, v_restaurant_name
    from public.subscriptions s
    left join auth.users u on u.id = new.owner_user_id
    left join public.restaurants r on r.id = s.restaurant_id
    where s.id = new.subscription_id;

    v_event_type := case new.reminder_type
      when 'three_days' then 'subscription_three_days'
      else 'subscription_one_hour'
    end;
    v_event_key := 'subscription:' || new.subscription_id::text || ':'
      || new.subscription_expires_at::text || ':' || new.reminder_type;
    v_status := case when v_phone is null then 'suppressed' else 'pending' end;

    insert into public.sms_outbox (
      event_type, event_key, recipient_phone_e164, recipient_user_id,
      restaurant_id, subscription_id, subscription_reminder_job_id,
      payload, scheduled_for, available_at, status, last_error_code
    )
    values (
      v_event_type, v_event_key, v_phone, new.owner_user_id,
      v_restaurant_id, new.subscription_id, new.id,
      jsonb_strip_nulls(jsonb_build_object(
        'restaurant_name', v_restaurant_name,
        'subscription_expires_at', new.subscription_expires_at,
        'reminder_type', new.reminder_type
      )),
      new.scheduled_for, new.scheduled_for, v_status,
      case when v_phone is null then 'recipient_phone_unverified' else null end
    )
    on conflict (event_key) do nothing;
  elsif tg_op = 'UPDATE' and new.status = 'cancelled' then
    v_event_key := 'subscription:' || old.subscription_id::text || ':'
      || old.subscription_expires_at::text || ':' || old.reminder_type;

    update public.sms_outbox
    set status = 'cancelled',
        recipient_phone_e164 = case when status = 'suppressed' then null else recipient_phone_e164 end,
        lock_token = null,
        locked_until = null,
        last_error_code = 'subscription_schedule_changed',
        updated_at = now()
    where event_key = v_event_key
      and status in ('pending', 'processing', 'suppressed');
  end if;

  return new;
end;
$sync_subscription_sms$;

revoke all on function private.sync_subscription_reminder_sms_outbox()
  from public, anon, authenticated, service_role;

create trigger subscription_reminder_jobs_sync_sms
  after insert or update of status on public.subscription_reminder_jobs
  for each row execute function private.sync_subscription_reminder_sms_outbox();

-- Keep subscription reminder recipients current when an owner changes their
-- verified phone. An unverified replacement suppresses unsent reminders.
create or replace function private.sync_subscription_sms_recipient_phone()
returns trigger
language plpgsql
security definer
set search_path = ''
as $sync_owner_phone$
declare
  v_phone text;
begin
  v_phone := case
    when new.phone_confirmed_at is not null
      and new.phone ~ '^\+[1-9][0-9]{7,14}$'
    then new.phone
    else null
  end;

  update public.sms_outbox o
  set recipient_phone_e164 = v_phone,
      status = case when v_phone is null then 'suppressed' else 'pending' end,
      available_at = case
        when v_phone is null then o.available_at
        else greatest(o.scheduled_for, now())
      end,
      last_error_code = case
        when v_phone is null then 'recipient_phone_unverified'
        else null
      end,
      updated_at = now()
  from public.subscription_reminder_jobs j
  where o.subscription_reminder_job_id = j.id
    and o.recipient_user_id = new.id
    and o.event_type in ('subscription_three_days', 'subscription_one_hour')
    and o.status in ('pending', 'suppressed')
    and j.status = 'pending'
    and j.subscription_expires_at > now();
  return new;
end;
$sync_owner_phone$;

revoke all on function private.sync_subscription_sms_recipient_phone()
  from public, anon, authenticated, service_role;

create trigger auth_users_sync_subscription_sms_phone
  after update of phone, phone_confirmed_at on auth.users
  for each row
  when (
    old.phone is distinct from new.phone
    or old.phone_confirmed_at is distinct from new.phone_confirmed_at
  )
  execute function private.sync_subscription_sms_recipient_phone();

-- Backfill only unsent reminder schedules. Sent/failed historical jobs are not replayed.
insert into public.sms_outbox (
  event_type, event_key, recipient_phone_e164, recipient_user_id,
  restaurant_id, subscription_id, subscription_reminder_job_id,
  payload, scheduled_for, available_at, status, attempts, last_error_code
)
select
  case j.reminder_type
    when 'three_days' then 'subscription_three_days'
    else 'subscription_one_hour'
  end,
  'subscription:' || j.subscription_id::text || ':'
    || j.subscription_expires_at::text || ':' || j.reminder_type,
  case
    when u.phone_confirmed_at is not null and u.phone ~ '^\+[1-9][0-9]{7,14}$'
      then u.phone
    else null
  end,
  j.owner_user_id,
  s.restaurant_id,
  j.subscription_id,
  j.id,
  jsonb_strip_nulls(jsonb_build_object(
    'restaurant_name', r.name,
    'subscription_expires_at', j.subscription_expires_at,
    'reminder_type', j.reminder_type
  )),
  j.scheduled_for,
  j.scheduled_for,
  case
    when u.phone_confirmed_at is not null and u.phone ~ '^\+[1-9][0-9]{7,14}$'
      then 'pending'
    else 'suppressed'
  end,
  least(j.attempts, 10)::smallint,
  case
    when u.phone_confirmed_at is not null and u.phone ~ '^\+[1-9][0-9]{7,14}$'
      then null
    else 'recipient_phone_unverified'
  end
from public.subscription_reminder_jobs j
join public.subscriptions s on s.id = j.subscription_id
left join public.restaurants r on r.id = s.restaurant_id
left join auth.users u on u.id = j.owner_user_id
where j.status in ('pending', 'processing')
on conflict (event_key) do nothing;

-- Retire the older direct reminder-job worker API. All future delivery uses
-- claim_due_sms_outbox_jobs / finish_sms_outbox_job to avoid two competing queues.
revoke all on function public.claim_due_subscription_reminder_jobs(integer),
  public.finish_subscription_reminder_job(uuid, boolean, text)
from public, anon, authenticated, service_role;

create or replace function public.claim_due_sms_outbox_jobs(p_limit integer default 25)
returns table (
  job_id uuid,
  lock_token uuid,
  event_type text,
  event_key text,
  recipient_phone_e164 text,
  payload jsonb,
  attempts smallint,
  max_attempts smallint
)
language plpgsql
security definer
set search_path = ''
as $claim_sms_outbox$
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;

  if p_limit is null or p_limit < 1 or p_limit > 100 then
    raise exception 'invalid_batch_size' using errcode = '22023';
  end if;

  with expired as (
    update public.sms_outbox o
    set status = case when o.attempts >= o.max_attempts then 'failed' else 'pending' end,
        available_at = case when o.attempts >= o.max_attempts then o.available_at else now() end,
        lock_token = null,
        locked_until = null,
        last_error_code = 'worker_lease_expired',
        updated_at = now()
    where o.status = 'processing'
      and o.locked_until <= now()
    returning o.subscription_reminder_job_id, o.status, o.attempts, o.last_error_code
  )
  update public.subscription_reminder_jobs j
  set status = expired.status,
      attempts = least(10, expired.attempts)::smallint,
      last_error = expired.last_error_code,
      updated_at = now()
  from expired
  where j.id = expired.subscription_reminder_job_id
    and j.status = 'processing';

  return query
  with due as (
    select o.id
    from public.sms_outbox o
    where o.status = 'pending'
      and o.recipient_phone_e164 is not null
      and o.scheduled_for <= now()
      and o.available_at <= now()
      and o.attempts < o.max_attempts
    order by o.scheduled_for, o.created_at, o.id
    for update skip locked
    limit p_limit
  ),
  claimed as (
    update public.sms_outbox o
    set status = 'processing',
        attempts = o.attempts + 1,
        lock_token = gen_random_uuid(),
        locked_until = now() + interval '3 minutes',
        updated_at = now()
    from due
    where o.id = due.id
    returning o.id, o.lock_token, o.event_type, o.event_key,
      o.recipient_phone_e164, o.payload, o.attempts, o.max_attempts,
      o.subscription_reminder_job_id
  ),
  synced_reminders as (
    update public.subscription_reminder_jobs j
    set status = 'processing',
        attempts = least(10, j.attempts + 1)::smallint,
        updated_at = now()
    from claimed c
    where j.id = c.subscription_reminder_job_id
      and j.status = 'pending'
    returning j.id
  )
  select c.id, c.lock_token, c.event_type, c.event_key,
    c.recipient_phone_e164, c.payload, c.attempts, c.max_attempts
  from claimed c;
end;
$claim_sms_outbox$;

create or replace function public.finish_sms_outbox_job(
  p_job_id uuid,
  p_lock_token uuid,
  p_sent boolean,
  p_retryable boolean default true,
  p_provider_message_id text default null,
  p_error_code text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $finish_sms_outbox$
declare
  v_new_status text;
  v_attempts smallint;
  v_reminder_job_id uuid;
  v_error_code text;
  v_available_at timestamptz;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;

  if p_job_id is null or p_lock_token is null
    or p_sent is null or p_retryable is null then
    raise exception 'invalid_sms_outbox_result' using errcode = '22023';
  end if;

  v_error_code := case
    when p_error_code ~ '^[a-z0-9_]{1,80}$' then p_error_code
    else 'provider_error'
  end;

  if p_sent then
    v_new_status := 'sent';
  else
    v_new_status := 'pending';
  end if;

  update public.sms_outbox o
  set status = case
        when p_sent then 'sent'
        when not p_retryable or o.attempts >= o.max_attempts then 'failed'
        else 'pending'
      end,
      provider_message_id = case
        when p_sent and p_provider_message_id is not null
          and char_length(p_provider_message_id) between 1 and 160
          then p_provider_message_id
        else null
      end,
      last_error_code = case when p_sent then null else v_error_code end,
      available_at = case
        when not p_sent and p_retryable and o.attempts < o.max_attempts
          then now() + make_interval(mins => least(60, power(2, greatest(o.attempts - 1, 0))::integer))
        else o.available_at
      end,
      sent_at = case when p_sent then now() else null end,
      lock_token = null,
      locked_until = null,
      updated_at = now()
  where o.id = p_job_id
    and o.status = 'processing'
    and o.lock_token = p_lock_token
  returning o.status, o.attempts, o.subscription_reminder_job_id, o.last_error_code, o.available_at
  into v_new_status, v_attempts, v_reminder_job_id, v_error_code, v_available_at;

  if not found then
    return false;
  end if;

  if v_reminder_job_id is not null then
    update public.subscription_reminder_jobs j
    set status = case
          when v_new_status = 'sent' then 'sent'
          when v_new_status = 'pending' then 'pending'
          else 'failed'
        end,
        attempts = least(10, v_attempts)::smallint,
        last_error = case when v_new_status = 'sent' then null else v_error_code end,
        sent_at = case when v_new_status = 'sent' then now() else null end,
        updated_at = now()
    where j.id = v_reminder_job_id
      and j.status = 'processing';
  end if;

  return true;
end;
$finish_sms_outbox$;

revoke all on function public.claim_due_sms_outbox_jobs(integer),
  public.finish_sms_outbox_job(uuid, uuid, boolean, boolean, text, text)
from public, anon, authenticated;

grant execute on function public.claim_due_sms_outbox_jobs(integer),
  public.finish_sms_outbox_job(uuid, uuid, boolean, boolean, text, text)
to service_role;

    then new.customer_phone_e164
    else null
  end;

  update public.sms_outbox o
  set recipient_phone_e164 = v_phone,
      status = case when v_phone is null then 'suppressed' else 'pending' end,
      available_at = case
        when v_phone is null then o.available_at
        else greatest(o.scheduled_for, now())
      end,
      last_error_code = case
        when v_phone is null then 'recipient_phone_unverified'
        else null
      end,
      updated_at = now()
  from public.orders orders
  where o.order_id = new.id
    and orders.id = new.id
    and o.event_type in ('order_confirmed', 'order_ready')
    and o.status in ('pending', 'suppressed')
    and orders.status in ('confirmed', 'preparing', 'delivered');
  return new;
end;
$sync_order_phone$;

revoke all on function private.sync_order_sms_recipient_phone()
  from public, anon, authenticated, service_role;

create trigger orders_sync_sms_recipient_phone
  after update of customer_phone_e164, customer_phone_verified_at on public.orders
  for each row
  when (
    old.customer_phone_e164 is distinct from new.customer_phone_e164
    or old.customer_phone_verified_at is distinct from new.customer_phone_verified_at
  )
  execute function private.sync_order_sms_recipient_phone();

-- The existing subscription_reminder_jobs table remains the authoritative
-- schedule. Its rows are copied to the common outbox; unverified owner phones
-- are suppressed instead of being sent to an unverified destination.
create or replace function private.sync_subscription_reminder_sms_outbox()
returns trigger
language plpgsql
security definer
set search_path = ''
as $sync_subscription_sms$
declare
  v_phone text;
  v_restaurant_id uuid;
  v_restaurant_name text;
  v_event_type text;
  v_event_key text;
  v_status text;
begin
  if tg_op = 'INSERT' then
    select
      case
        when u.phone_confirmed_at is not null and u.phone ~ '^\+[1-9][0-9]{7,14}$'
          then u.phone
        else null
      end,
      s.restaurant_id,
      r.name
    into v_phone, v_restaurant_id, v_restaurant_name
    from public.subscriptions s
    left join auth.users u on u.id = new.owner_user_id
    left join public.restaurants r on r.id = s.restaurant_id
    where s.id = new.subscription_id;

    v_event_type := case new.reminder_type
      when 'three_days' then 'subscription_three_days'
      else 'subscription_one_hour'
    end;
    v_event_key := 'subscription:' || new.subscription_id::text || ':'
      || new.subscription_expires_at::text || ':' || new.reminder_type;
    v_status := case when v_phone is null then 'suppressed' else 'pending' end;

    insert into public.sms_outbox (
      event_type, event_key, recipient_phone_e164, recipient_user_id,
      restaurant_id, subscription_id, subscription_reminder_job_id,
      payload, scheduled_for, available_at, status, last_error_code
    )
    values (
      v_event_type, v_event_key, v_phone, new.owner_user_id,
      v_restaurant_id, new.subscription_id, new.id,
      jsonb_strip_nulls(jsonb_build_object(
        'restaurant_name', v_restaurant_name,
        'subscription_expires_at', new.subscription_expires_at,
        'reminder_type', new.reminder_type
      )),
      new.scheduled_for, new.scheduled_for, v_status,
      case when v_phone is null then 'recipient_phone_unverified' else null end
    )
    on conflict (event_key) do nothing;
  elsif tg_op = 'UPDATE' and new.status = 'cancelled' then
    v_event_key := 'subscription:' || old.subscription_id::text || ':'
      || old.subscription_expires_at::text || ':' || old.reminder_type;

    update public.sms_outbox
    set status = 'cancelled',
        recipient_phone_e164 = case when status = 'suppressed' then null else recipient_phone_e164 end,
        lock_token = null,
        locked_until = null,
        last_error_code = 'subscription_schedule_changed',
        updated_at = now()
    where event_key = v_event_key
      and status in ('pending', 'processing', 'suppressed');
  end if;

  return new;
end;
$sync_subscription_sms$;

revoke all on function private.sync_subscription_reminder_sms_outbox()
  from public, anon, authenticated, service_role;

create trigger subscription_reminder_jobs_sync_sms
  after insert or update of status on public.subscription_reminder_jobs
  for each row execute function private.sync_subscription_reminder_sms_outbox();

-- Keep subscription reminder recipients current when an owner changes their
-- verified phone. An unverified replacement suppresses unsent reminders.
create or replace function private.sync_subscription_sms_recipient_phone()
returns trigger
language plpgsql
security definer
set search_path = ''
as $sync_owner_phone$
declare
  v_phone text;
begin
  v_phone := case
    when new.phone_confirmed_at is not null
      and new.phone ~ '^\+[1-9][0-9]{7,14}$'
    then new.phone
    else null
  end;

  update public.sms_outbox o
  set recipient_phone_e164 = v_phone,
      status = case when v_phone is null then 'suppressed' else 'pending' end,
      available_at = case
        when v_phone is null then o.available_at
        else greatest(o.scheduled_for, now())
      end,
      last_error_code = case
        when v_phone is null then 'recipient_phone_unverified'
        else null
      end,
      updated_at = now()
  from public.subscription_reminder_jobs j
  where o.subscription_reminder_job_id = j.id
    and o.recipient_user_id = new.id
    and o.event_type in ('subscription_three_days', 'subscription_one_hour')
    and o.status in ('pending', 'suppressed')
    and j.status = 'pending'
    and j.subscription_expires_at > now();
  return new;
end;
$sync_owner_phone$;

revoke all on function private.sync_subscription_sms_recipient_phone()
  from public, anon, authenticated, service_role;

create trigger auth_users_sync_subscription_sms_phone
  after update of phone, phone_confirmed_at on auth.users
  for each row
  when (
    old.phone is distinct from new.phone
    or old.phone_confirmed_at is distinct from new.phone_confirmed_at
  )
  execute function private.sync_subscription_sms_recipient_phone();

-- Backfill only unsent reminder schedules. Sent/failed historical jobs are not replayed.
insert into public.sms_outbox (
  event_type, event_key, recipient_phone_e164, recipient_user_id,
  restaurant_id, subscription_id, subscription_reminder_job_id,
  payload, scheduled_for, available_at, status, attempts, last_error_code
)
select
  case j.reminder_type
    when 'three_days' then 'subscription_three_days'
    else 'subscription_one_hour'
  end,
  'subscription:' || j.subscription_id::text || ':'
    || j.subscription_expires_at::text || ':' || j.reminder_type,
  case
    when u.phone_confirmed_at is not null and u.phone ~ '^\+[1-9][0-9]{7,14}$'
      then u.phone
    else null
  end,
  j.owner_user_id,
  s.restaurant_id,
  j.subscription_id,
  j.id,
  jsonb_strip_nulls(jsonb_build_object(
    'restaurant_name', r.name,
    'subscription_expires_at', j.subscription_expires_at,
    'reminder_type', j.reminder_type
  )),
  j.scheduled_for,
  j.scheduled_for,
  case
    when u.phone_confirmed_at is not null and u.phone ~ '^\+[1-9][0-9]{7,14}$'
      then 'pending'
    else 'suppressed'
  end,
  least(j.attempts, 10)::smallint,
  case
    when u.phone_confirmed_at is not null and u.phone ~ '^\+[1-9][0-9]{7,14}$'
      then null
    else 'recipient_phone_unverified'
  end
from public.subscription_reminder_jobs j
join public.subscriptions s on s.id = j.subscription_id
left join public.restaurants r on r.id = s.restaurant_id
left join auth.users u on u.id = j.owner_user_id
where j.status in ('pending', 'processing')
on conflict (event_key) do nothing;

-- Retire the older direct reminder-job worker API. All future delivery uses
-- claim_due_sms_outbox_jobs / finish_sms_outbox_job to avoid two competing queues.
revoke all on function public.claim_due_subscription_reminder_jobs(integer),
  public.finish_subscription_reminder_job(uuid, boolean, text)
from public, anon, authenticated, service_role;

create or replace function public.claim_due_sms_outbox_jobs(p_limit integer default 25)
returns table (
  job_id uuid,
  lock_token uuid,
  event_type text,
  event_key text,
  recipient_phone_e164 text,
  payload jsonb,
  attempts smallint,
  max_attempts smallint
)
language plpgsql
security definer
set search_path = ''
as $claim_sms_outbox$
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;

  if p_limit is null or p_limit < 1 or p_limit > 100 then
    raise exception 'invalid_batch_size' using errcode = '22023';
  end if;

  with expired as (
    update public.sms_outbox o
    set status = case when o.attempts >= o.max_attempts then 'failed' else 'pending' end,
        available_at = case when o.attempts >= o.max_attempts then o.available_at else now() end,
        lock_token = null,
        locked_until = null,
        last_error_code = 'worker_lease_expired',
        updated_at = now()
    where o.status = 'processing'
      and o.locked_until <= now()
    returning o.subscription_reminder_job_id, o.status, o.attempts, o.last_error_code
  )
  update public.subscription_reminder_jobs j
  set status = expired.status,
      attempts = least(10, expired.attempts)::smallint,
      last_error = expired.last_error_code,
      updated_at = now()
  from expired
  where j.id = expired.subscription_reminder_job_id
    and j.status = 'processing';

  return query
  with due as (
    select o.id
    from public.sms_outbox o
    where o.status = 'pending'
      and o.recipient_phone_e164 is not null
      and o.scheduled_for <= now()
      and o.available_at <= now()
      and o.attempts < o.max_attempts
    order by o.scheduled_for, o.created_at, o.id
    for update skip locked
    limit p_limit
  ),
  claimed as (
    update public.sms_outbox o
    set status = 'processing',
        attempts = o.attempts + 1,
        lock_token = gen_random_uuid(),
        locked_until = now() + interval '3 minutes',
        updated_at = now()
    from due
    where o.id = due.id
    returning o.id, o.lock_token, o.event_type, o.event_key,
      o.recipient_phone_e164, o.payload, o.attempts, o.max_attempts,
      o.subscription_reminder_job_id
  ),
  synced_reminders as (
    update public.subscription_reminder_jobs j
    set status = 'processing',
        attempts = least(10, j.attempts + 1)::smallint,
        updated_at = now()
    from claimed c
    where j.id = c.subscription_reminder_job_id
      and j.status = 'pending'
    returning j.id
  )
  select c.id, c.lock_token, c.event_type, c.event_key,
    c.recipient_phone_e164, c.payload, c.attempts, c.max_attempts
  from claimed c;
end;
$claim_sms_outbox$;

create or replace function public.finish_sms_outbox_job(
  p_job_id uuid,
  p_lock_token uuid,
  p_sent boolean,
  p_retryable boolean default true,
  p_provider_message_id text default null,
  p_error_code text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $finish_sms_outbox$
declare
  v_new_status text;
  v_attempts smallint;
  v_reminder_job_id uuid;
  v_error_code text;
  v_available_at timestamptz;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;

  if p_job_id is null or p_lock_token is null
    or p_sent is null or p_retryable is null then
    raise exception 'invalid_sms_outbox_result' using errcode = '22023';
  end if;

  v_error_code := case
    when p_error_code ~ '^[a-z0-9_]{1,80}$' then p_error_code
    else 'provider_error'
  end;

  if p_sent then
    v_new_status := 'sent';
  else
    v_new_status := 'pending';
  end if;

  update public.sms_outbox o
  set status = case
        when p_sent then 'sent'
        when not p_retryable or o.attempts >= o.max_attempts then 'failed'
        else 'pending'
      end,
      provider_message_id = case
        when p_sent and p_provider_message_id is not null
          and char_length(p_provider_message_id) between 1 and 160
          then p_provider_message_id
        else null
      end,
      last_error_code = case when p_sent then null else v_error_code end,
      available_at = case
        when not p_sent and p_retryable and o.attempts < o.max_attempts
          then now() + make_interval(mins => least(60, power(2, greatest(o.attempts - 1, 0))::integer))
        else o.available_at
      end,
      sent_at = case when p_sent then now() else null end,
      lock_token = null,
      locked_until = null,
      updated_at = now()
  where o.id = p_job_id
    and o.status = 'processing'
    and o.lock_token = p_lock_token
  returning o.status, o.attempts, o.subscription_reminder_job_id, o.last_error_code, o.available_at
  into v_new_status, v_attempts, v_reminder_job_id, v_error_code, v_available_at;

  if not found then
    return false;
  end if;

  if v_reminder_job_id is not null then
    update public.subscription_reminder_jobs j
    set status = case
          when v_new_status = 'sent' then 'sent'
          when v_new_status = 'pending' then 'pending'
          else 'failed'
        end,
        attempts = least(10, v_attempts)::smallint,
        last_error = case when v_new_status = 'sent' then null else v_error_code end,
        sent_at = case when v_new_status = 'sent' then now() else null end,
        updated_at = now()
    where j.id = v_reminder_job_id
      and j.status = 'processing';
  end if;

  return true;
end;
$finish_sms_outbox$;

revoke all on function public.claim_due_sms_outbox_jobs(integer),
  public.finish_sms_outbox_job(uuid, uuid, boolean, boolean, text, text)
from public, anon, authenticated;

grant execute on function public.claim_due_sms_outbox_jobs(integer),
  public.finish_sms_outbox_job(uuid, uuid, boolean, boolean, text, text)
to service_role;
