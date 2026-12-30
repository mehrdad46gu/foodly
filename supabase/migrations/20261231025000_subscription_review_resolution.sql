-- Allow the central owner to resolve an ambiguous payment after manual review.

create or replace function public.resolve_subscription_payment_review_as_failed(
  p_payment_id uuid,
  p_authority text,
  p_gateway_code integer default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.role() <> 'service_role' then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  update public.subscription_payments
  set status = 'failed',
      gateway_code = p_gateway_code,
      updated_at = now()
  where id = p_payment_id
    and authority = p_authority
    and status = 'review_required';

  if not found then
    return false;
  end if;

  update public.subscription_coupon_redemptions
  set status = 'released',
      reserved_until = null,
      updated_at = now()
  where payment_id = p_payment_id
    and status = 'reserved';

  return true;
end;
$$;

revoke all on function public.resolve_subscription_payment_review_as_failed(uuid, text, integer)
  from public, anon, authenticated;
grant execute on function public.resolve_subscription_payment_review_as_failed(uuid, text, integer)
  to service_role;
