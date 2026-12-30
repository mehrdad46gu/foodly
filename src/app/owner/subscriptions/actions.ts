"use server";

import { redirect } from "next/navigation";
import { requireFoodlyOwner } from "@/lib/subscriptions/owner";
import { verifyZarinpalPayment } from "@/lib/subscriptions/zarinpal";

function readPositiveInteger(value: FormDataEntryValue | null): number | null {
  const parsed = Number(String(value ?? "").trim());
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

function readDate(value: FormDataEntryValue | null): string | null | false {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? false : parsed.toISOString();
}

export async function updateSubscriptionPlanAction(formData: FormData): Promise<void> {
  const id = String(formData.get("plan_id") ?? "");
  const price = readPositiveInteger(formData.get("price_toman"));
  const discount = Number(String(formData.get("discount_percent") ?? ""));
  const active = String(formData.get("is_active") ?? "") === "on";

  if (!/^[0-9a-f-]{36}$/i.test(id) || !price || !Number.isInteger(discount) || discount < 0 || discount > 99) {
    redirect("/owner/subscriptions?error=plan-input");
  }

  const { admin } = await requireFoodlyOwner();
  const { error } = await admin
    .from("subscription_plans")
    .update({
      price_toman: price,
      discount_percent: discount,
      is_active: active,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  redirect(error ? "/owner/subscriptions?error=plan-save" : "/owner/subscriptions?success=plan-saved");
}

export async function createSubscriptionCouponAction(formData: FormData): Promise<void> {
  const code = String(formData.get("code") ?? "").trim().toUpperCase();
  const title = String(formData.get("title") ?? "").trim();
  const type = String(formData.get("discount_type") ?? "");
  const value = readPositiveInteger(formData.get("discount_value"));
  const eligible = String(formData.get("eligible_months") ?? "")
    .split(",")
    .map((item) => Number(item.trim()))
    .filter((item) => item === 1 || item === 3 || item === 6);
  const usageRaw = String(formData.get("usage_limit") ?? "").trim();
  const usageLimit = usageRaw ? readPositiveInteger(usageRaw) : null;
  const startsAt = readDate(formData.get("starts_at"));
  const expiresAt = readDate(formData.get("expires_at"));

  if (
    !/^[A-Z0-9-]{4,32}$/.test(code) ||
    title.length < 2 ||
    title.length > 100 ||
    (type !== "percent" && type !== "fixed_toman") ||
    !value ||
    (type === "percent" && value > 99) ||
    eligible.length === 0 ||
    (usageRaw && usageLimit === null) ||
    startsAt === false ||
    expiresAt === false ||
    (startsAt && expiresAt && new Date(expiresAt).getTime() <= new Date(startsAt).getTime())
  ) {
    redirect("/owner/subscriptions?error=coupon-input");
  }

  const { admin } = await requireFoodlyOwner();
  const { error } = await admin.from("subscription_coupons").insert({
    code,
    title,
    discount_type: type,
    discount_value: value,
    eligible_months: [...new Set(eligible)].sort(),
    usage_limit: usageLimit,
    starts_at: startsAt,
    expires_at: expiresAt,
    is_active: true,
  });

  if (error?.code === "23505") redirect("/owner/subscriptions?error=coupon-duplicate");
  redirect(error ? "/owner/subscriptions?error=coupon-save" : "/owner/subscriptions?success=coupon-created");
}

export async function toggleSubscriptionCouponAction(formData: FormData): Promise<void> {
  const id = String(formData.get("coupon_id") ?? "");
  const active = String(formData.get("is_active") ?? "") === "true";
  if (!/^[0-9a-f-]{36}$/i.test(id)) redirect("/owner/subscriptions?error=coupon-input");

  const { admin } = await requireFoodlyOwner();
  const { error } = await admin
    .from("subscription_coupons")
    .update({ is_active: active, updated_at: new Date().toISOString() })
    .eq("id", id);

  redirect(error ? "/owner/subscriptions?error=coupon-save" : "/owner/subscriptions?success=coupon-updated");
}

export async function reviewSubscriptionRefundAction(formData: FormData): Promise<void> {
  const id = String(formData.get("refund_id") ?? "");
  const approved = String(formData.get("approved") ?? "") === "true";
  const note = String(formData.get("review_note") ?? "").trim();

  if (!/^[0-9a-f-]{36}$/i.test(id) || note.length > 1000) {
    redirect("/owner/subscriptions?error=refund-input");
  }

  const { admin, userId } = await requireFoodlyOwner();
  const { error } = await admin.rpc("decide_subscription_refund", {
    p_refund_request_id: id,
    p_reviewer_user_id: userId,
    p_approved: approved,
    p_review_note: note || null,
  });

  redirect(error ? "/owner/subscriptions?error=refund-review" : "/owner/subscriptions?success=refund-reviewed");
}

export async function finishSubscriptionRefundAction(formData: FormData): Promise<void> {
  const id = String(formData.get("refund_id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) redirect("/owner/subscriptions?error=refund-input");

  const { admin } = await requireFoodlyOwner();
  const { error } = await admin.rpc("mark_subscription_refund_completed", {
    p_refund_request_id: id,
  });

  redirect(error ? "/owner/subscriptions?error=refund-finish" : "/owner/subscriptions?success=refund-finished");
}


export async function recheckSubscriptionPaymentAction(formData: FormData): Promise<void> {
  const paymentId = String(formData.get("payment_id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(paymentId)) redirect("/owner/subscriptions?error=payment-review-input");

  const { admin } = await requireFoodlyOwner();
  const { data: payment, error: paymentError } = await admin
    .from("subscription_payments")
    .select("id, amount_rial, authority, status")
    .eq("id", paymentId)
    .maybeSingle();

  if (paymentError || !payment || payment.status !== "review_required" || !payment.authority) {
    redirect("/owner/subscriptions?error=payment-review-stale");
  }

  let verification: { code: number; referenceId: string | null };
  try {
    verification = await verifyZarinpalPayment({
      amountRial: Number(payment.amount_rial),
      authority: payment.authority,
    });
  } catch {
    redirect("/owner/subscriptions?error=payment-still-review");
  }

  if (
    ![100, 101].includes(verification.code) ||
    !verification.referenceId ||
    !/^\\d{1,32}$/.test(verification.referenceId)
  ) {
    redirect("/owner/subscriptions?error=payment-still-review");
  }

  const { error } = await admin.rpc("complete_subscription_payment", {
    p_payment_id: payment.id,
    p_authority: payment.authority,
    p_gateway_code: verification.code,
    p_ref_id: verification.referenceId,
  });

  redirect(error ? "/owner/subscriptions?error=payment-still-review" : "/owner/subscriptions?success=payment-verified");
}

export async function markReviewedSubscriptionPaymentFailedAction(formData: FormData): Promise<void> {
  const paymentId = String(formData.get("payment_id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(paymentId)) redirect("/owner/subscriptions?error=payment-review-input");

  const { admin } = await requireFoodlyOwner();
  const { data: payment, error: paymentError } = await admin
    .from("subscription_payments")
    .select("id, authority, status")
    .eq("id", paymentId)
    .maybeSingle();

  if (paymentError || !payment || payment.status !== "review_required" || !payment.authority) {
    redirect("/owner/subscriptions?error=payment-review-stale");
  }

  const { error } = await admin.rpc("resolve_subscription_payment_review_as_failed", {
    p_payment_id: payment.id,
    p_authority: payment.authority,
    p_gateway_code: null,
  });

  redirect(error ? "/owner/subscriptions?error=payment-review-failed" : "/owner/subscriptions?success=payment-failed");
}
