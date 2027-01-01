"use server";

import { randomBytes, createHash } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireVerifiedAccount } from "@/lib/subscriptions/session";
import { requestZarinpalPayment } from "@/lib/subscriptions/zarinpal";

const GRANT_COOKIE = "foodly_registration_grant";
const grantCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: 24 * 60 * 60,
};

function siteOrigin(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL;
  if (!raw) throw new Error("NEXT_PUBLIC_SITE_URL is required.");
  const url = new URL(raw);
  if (process.env.NODE_ENV === "production" && url.protocol !== "https:") {
    throw new Error("The production site origin must use HTTPS.");
  }
  return url.origin;
}

export async function startSubscriptionCheckoutAction(formData: FormData): Promise<void> {
  if (process.env.FOODLY_PAYMENT_GATEWAY_ENABLED !== "true") {
    redirect("/subscribe?error=payment-disabled");
  }

  const planCode = String(formData.get("plan_code") ?? "").trim().toLowerCase();
  const couponCode = String(formData.get("coupon_code") ?? "").trim().toUpperCase();

  if (!/^[a-z0-9-]{2,32}$/.test(planCode)) {
    redirect("/subscribe?error=invalid-plan");
  }
  if (couponCode && !/^[A-Z0-9-]{4,32}$/.test(couponCode)) {
    redirect("/subscribe?error=invalid-coupon");
  }

  const { admin, userId } = await requireVerifiedAccount();
  const { data: intentRows, error: intentError } = await admin.rpc(
    "create_subscription_payment_intent",
    {
      p_user_id: userId,
      p_plan_code: planCode,
      p_coupon_code: couponCode || null,
    },
  );

  const intent = Array.isArray(intentRows) ? intentRows[0] : intentRows;
  if (intentError || !intent?.payment_id || !Number.isSafeInteger(Number(intent.amount_rial))) {
    const message = intentError?.message ?? "";
    if (message.includes("daily_payment_attempt_limit_reached")) {
      redirect("/subscribe?error=daily-limit");
    }
    if (message.includes("coupon_")) {
      redirect("/subscribe?error=coupon-unavailable");
    }
    if (message.includes("subscription_payment_review_in_progress")) {
      redirect("/subscribe?error=payment-review-pending");
    }
    if (message.includes("subscription_refund_review_in_progress")) {
      redirect("/subscribe?error=refund-review-pending");
    }
    if (message.includes("staff_account_cannot_purchase_subscription")) {
      redirect("/subscribe?error=staff-account");
    }
    if (message.includes("subscription_payment_in_progress")) {
      redirect("/subscribe?error=payment-pending");
    }
    redirect("/subscribe?error=payment-intent");
  }

  let gateway: { authority: string; paymentUrl: string };
  try {
    gateway = await requestZarinpalPayment({
      amountRial: Number(intent.amount_rial),
      description: String(intent.payment_description ?? "اشتراک Foodly"),
      callbackUrl: siteOrigin() + "/api/subscriptions/callback",
    });
  } catch {
    await admin.rpc("mark_subscription_payment_intent_failed", {
      p_user_id: userId,
      p_payment_id: intent.payment_id,
      p_gateway_code: null,
    });
    redirect("/subscribe?error=gateway-unavailable");
  }

  const { data: authoritySaved, error: authorityError } = await admin.rpc(
    "set_subscription_payment_authority",
    {
      p_user_id: userId,
      p_payment_id: intent.payment_id,
      p_authority: gateway.authority,
    },
  );

  if (authorityError || authoritySaved !== true) {
    await admin.rpc("mark_subscription_payment_intent_failed", {
      p_user_id: userId,
      p_payment_id: intent.payment_id,
      p_gateway_code: null,
    });
    redirect("/subscribe?error=payment-start-failed");
  }

  redirect(gateway.paymentUrl);
}

export async function continuePaidRegistrationAction(): Promise<void> {
  const { admin, userId } = await requireVerifiedAccount();

  const { data: subscription, error: subscriptionError } = await admin
    .from("subscriptions")
    .select("id, status, expires_at, restaurant_id")
    .eq("owner_user_id", userId)
    .maybeSingle();

  if (
    subscriptionError ||
    !subscription ||
    subscription.status !== "active" ||
    subscription.restaurant_id ||
    new Date(subscription.expires_at).getTime() <= Date.now()
  ) {
    redirect("/subscribe?error=registration-not-available");
  }

  const { data: payment, error: paymentError } = await admin
    .from("subscription_payments")
    .select("id")
    .eq("user_id", userId)
    .eq("subscription_id", subscription.id)
    .eq("status", "verified")
    .is("registration_completed_at", null)
    .order("paid_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (paymentError || !payment) {
    redirect("/subscribe?error=verified-payment-not-found");
  }

  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token, "utf8").digest("hex");
  const { data: issued, error: grantError } = await admin.rpc(
    "issue_subscription_registration_grant",
    {
      p_user_id: userId,
      p_payment_id: payment.id,
      p_token_hash: tokenHash,
    },
  );

  if (grantError || issued !== true) {
    redirect("/subscribe?error=registration-grant-failed");
  }

  const store = await cookies();
  store.set(GRANT_COOKIE, payment.id + "." + token, grantCookieOptions);
  redirect("/register/restaurant");
}
