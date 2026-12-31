-- Stage 6: customer/cashier and per-food customer/cook conversations.
-- Messages are never directly readable or writable through the Data API.
-- Access is enforced by token-bound or membership-bound SECURITY DEFINER RPCs.

create table public.order_messages (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null,
  order_id uuid not null,
  order_item_id uuid,
  sender_user_id uuid,
  sender_role text not null
    check (sender_role in ('customer', 'manager', 'cashier', 'station')),
  client_message_id uuid not null,
  body text not null
    check (
      char_length(btrim(body)) between 1 and 1000
      and octet_length(body) <= 4000
    ),
  created_at timestamptz not null default now(),
  unique (restaurant_id, id),
  unique (restaurant_id, order_id, client_message_id),
  foreign key (restaurant_id, order_id)
    references public.orders(restaurant_id, id) on delete restrict,
  foreign key (restaurant_id, order_item_id)
    references public.order_items(restaurant_id, id) on delete restrict,
  check (
    (sender_role = 'customer' and sender_user_id is null)
    or (sender_role <> 'customer' and sender_user_id is not null)
  )
);

create index order_messages_thread_idx
  on public.order_messages (restaurant_id, order_id, order_item_id, created_at desc, id desc);

create index order_messages_sender_rate_idx
  on public.order_messages (restaurant_id, order_id, sender_role, sender_user_id, created_at desc);

alter table public.order_messages enable row level security;
revoke all on public.order_messages from public, anon, authenticated;

create or replace function public.get_order_chat(
  p_order_id uuid,
  p_customer_access_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $get_chat$
declare
  v_order public.orders%rowtype;
  v_is_customer boolean := false;
  v_role public.member_role;
  v_station_id uuid;
  v_general_messages jsonb := '[]'::jsonb;
  v_item_threads jsonb := '[]'::jsonb;
  v_can_send boolean := false;
begin
  if p_order_id is null then
    raise exception 'order_chat_not_found' using errcode = '42501';
  end if;

  select * into v_order
  from public.orders o
  where o.id = p_order_id;

  if not found then
    raise exception 'order_chat_not_found' using errcode = '42501';
  end if;

  if p_customer_access_token is not null then
    if p_customer_access_token !~ '^[a-f0-9]{64}$'
      or v_order.customer_access_token_hash <>
        encode(extensions.digest(p_customer_access_token, 'sha256'), 'hex') then
      raise exception 'order_chat_access_denied' using errcode = '42501';
    end if;
    v_is_customer := true;
  else
    select rm.role, rm.station_id
    into v_role, v_station_id
    from public.restaurant_members rm
    where rm.restaurant_id = v_order.restaurant_id
      and rm.user_id = auth.uid()
      and rm.status = 'active'
    limit 1;

    if v_role is null then
      raise exception 'order_chat_access_denied' using errcode = '42501';
    end if;

    if v_role in ('manager', 'cashier') then
      if not private.has_permission(v_order.restaurant_id, 'orders.chat.general') then
        raise exception 'order_chat_access_denied' using errcode = '42501';
      end if;
    elsif v_role = 'station' then
      if v_station_id is null
        or not private.has_permission(v_order.restaurant_id, 'station.chat.reply')
        or not private.is_assigned_station(v_order.restaurant_id, v_station_id) then
        raise exception 'order_chat_access_denied' using errcode = '42501';
      end if;
    else
      raise exception 'order_chat_access_denied' using errcode = '42501';
    end if;
  end if;

  v_can_send :=
    v_order.status in ('registered', 'confirmed', 'preparing')
    or (
      v_order.status = 'delivered'
      and v_order.delivered_at is not null
      and v_order.delivered_at + interval '24 hours' > now()
    );

  if v_is_customer or v_role in ('manager', 'cashier') then
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', m.id,
          'sender_role', m.sender_role,
          'sender_label',
            case m.sender_role
              when 'customer' then 'مشتری'
              when 'station' then 'آشپز'
              else 'صندوق'
            end,
          'body', m.body,
          'created_at', m.created_at
        )
        order by m.created_at asc, m.id asc
      ),
      '[]'::jsonb
    )
    into v_general_messages
    from (
      select om.id, om.sender_role, om.body, om.created_at
      from public.order_messages om
      where om.restaurant_id = v_order.restaurant_id
        and om.order_id = v_order.id
        and om.order_item_id is null
      order by om.created_at desc, om.id desc
      limit 100
    ) m;
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'order_item_id', oi.id,
        'item_name', oi.item_name,
        'quantity', oi.quantity,
        'station_name', ps.name,
        'messages',
          (
            select coalesce(
              jsonb_agg(
                jsonb_build_object(
                  'id', m.id,
                  'sender_role', m.sender_role,
                  'sender_label',
                    case m.sender_role
                      when 'customer' then 'مشتری'
                      when 'station' then 'آشپز'
                      else 'صندوق'
                    end,
                  'body', m.body,
                  'created_at', m.created_at
                )
                order by m.created_at asc, m.id asc
              ),
              '[]'::jsonb
            )
            from (
              select om.id, om.sender_role, om.body, om.created_at
              from public.order_messages om
              where om.restaurant_id = oi.restaurant_id
                and om.order_id = oi.order_id
                and om.order_item_id = oi.id
              order by om.created_at desc, om.id desc
              limit 100
            ) m
          )
      )
      order by oi.created_at asc, oi.id asc
    ),
    '[]'::jsonb
  )
  into v_item_threads
  from public.order_items oi
  left join public.preparation_stations ps
    on ps.id = oi.station_id
    and ps.restaurant_id = oi.restaurant_id
  where oi.restaurant_id = v_order.restaurant_id
    and oi.order_id = v_order.id
    and oi.station_id is not null
    and (
      v_is_customer
      or v_role in ('manager', 'cashier')
      or (v_role = 'station' and oi.station_id = v_station_id)
    );

  -- Station workers receive only their own food conversations. The general
  -- cashier channel is deliberately absent from their response.
  return jsonb_build_object(
    'can_send', v_can_send,
    'order_status', v_order.status,
    'delivered_at', v_order.delivered_at,
    'general', v_general_messages,
    'items', v_item_threads
  );
end;
$get_chat$;

create or replace function public.send_order_chat_message(
  p_order_id uuid,
  p_customer_access_token text,
  p_order_item_id uuid,
  p_client_message_id uuid,
  p_message text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $send_chat$
declare
  v_order public.orders%rowtype;
  v_is_customer boolean := false;
  v_role public.member_role;
  v_station_id uuid;
  v_item_station_id uuid;
  v_sender_role text;
  v_sender_user_id uuid;
  v_message text;
  v_existing public.order_messages%rowtype;
  v_message_id uuid;
  v_recent_count integer;
begin
  v_message := btrim(coalesce(p_message, ''));

  if p_order_id is null
    or p_client_message_id is null
    or char_length(v_message) not between 1 and 1000
    or octet_length(v_message) > 4000 then
    raise exception 'invalid_order_chat_message' using errcode = '22023';
  end if;

  select * into v_order
  from public.orders o
  where o.id = p_order_id
  for update;

  if not found then
    raise exception 'order_chat_not_found' using errcode = '42501';
  end if;

  if p_customer_access_token is not null then
    if p_customer_access_token !~ '^[a-f0-9]{64}$'
      or v_order.customer_access_token_hash <>
        encode(extensions.digest(p_customer_access_token, 'sha256'), 'hex') then
      raise exception 'order_chat_access_denied' using errcode = '42501';
    end if;
    v_is_customer := true;
    v_sender_role := 'customer';
    v_sender_user_id := null;
  else
    select rm.role, rm.station_id
    into v_role, v_station_id
    from public.restaurant_members rm
    where rm.restaurant_id = v_order.restaurant_id
      and rm.user_id = auth.uid()
      and rm.status = 'active'
    limit 1;

    if v_role is null then
      raise exception 'order_chat_access_denied' using errcode = '42501';
    end if;

    v_sender_role := v_role::text;
    v_sender_user_id := auth.uid();
  end if;

  -- Chats are available while an order is active and for 24 hours after delivery.
  if not (
    v_order.status in ('registered', 'confirmed', 'preparing')
    or (
      v_order.status = 'delivered'
      and v_order.delivered_at is not null
      and v_order.delivered_at + interval '24 hours' > now()
    )
  ) then
    raise exception 'order_chat_closed' using errcode = '55000';
  end if;

  if p_order_item_id is null then
    if not v_is_customer then
      if v_role = 'station'
        or not private.has_permission(v_order.restaurant_id, 'orders.chat.general') then
        raise exception 'order_chat_access_denied' using errcode = '42501';
      end if;
    end if;
  else
    select oi.station_id
    into v_item_station_id
    from public.order_items oi
    where oi.id = p_order_item_id
      and oi.order_id = v_order.id
      and oi.restaurant_id = v_order.restaurant_id;

    if not found or v_item_station_id is null or v_order.status = 'registered' then
      raise exception 'order_chat_item_unavailable' using errcode = '55000';
    end if;

    if not v_is_customer then
      if v_role in ('manager', 'cashier') then
        if not private.has_permission(v_order.restaurant_id, 'orders.chat.general') then
          raise exception 'order_chat_access_denied' using errcode = '42501';
        end if;
      elsif v_role = 'station' then
        if v_station_id is distinct from v_item_station_id
          or not private.has_permission(v_order.restaurant_id, 'station.chat.reply')
          or not private.is_assigned_station(v_order.restaurant_id, v_item_station_id) then
          raise exception 'order_chat_access_denied' using errcode = '42501';
        end if;
      else
        raise exception 'order_chat_access_denied' using errcode = '42501';
      end if;
    end if;
  end if;

  -- Retries with the same client message UUID are idempotent for that order.
  perform pg_advisory_xact_lock(
    hashtextextended(v_order.id::text || ':' || p_client_message_id::text, 73)
  );

  select * into v_existing
  from public.order_messages om
  where om.restaurant_id = v_order.restaurant_id
    and om.order_id = v_order.id
    and om.client_message_id = p_client_message_id;

  if found then
    if v_existing.sender_role <> v_sender_role
      or v_existing.sender_user_id is distinct from v_sender_user_id
      or v_existing.order_item_id is distinct from p_order_item_id
      or v_existing.body <> v_message then
      raise exception 'order_chat_retry_conflict' using errcode = '23505';
    end if;

    return jsonb_build_object(
      'id', v_existing.id,
      'sender_role', v_existing.sender_role,
      'body', v_existing.body,
      'created_at', v_existing.created_at
    );
  end if;

  select count(*)::integer
  into v_recent_count
  from public.order_messages om
  where om.restaurant_id = v_order.restaurant_id
    and om.order_id = v_order.id
    and om.sender_role = v_sender_role
    and om.sender_user_id is not distinct from v_sender_user_id
    and om.created_at > now() - interval '1 minute';

  if v_recent_count >= 20 then
    raise exception 'order_chat_rate_limited' using errcode = '54000';
  end if;

  insert into public.order_messages (
    restaurant_id,
    order_id,
    order_item_id,
    sender_user_id,
    sender_role,
    client_message_id,
    body
  )
  values (
    v_order.restaurant_id,
    v_order.id,
    p_order_item_id,
    v_sender_user_id,
    v_sender_role,
    p_client_message_id,
    v_message
  )
  returning id into v_message_id;

  return jsonb_build_object(
    'id', v_message_id,
    'sender_role', v_sender_role,
    'body', v_message,
    'created_at', now()
  );
end;
$send_chat$;

revoke all on function public.get_order_chat(uuid, text),
  public.send_order_chat_message(uuid, text, uuid, uuid, text)
from public;

grant execute on function public.get_order_chat(uuid, text),
  public.send_order_chat_message(uuid, text, uuid, uuid, text)
to anon, authenticated;
