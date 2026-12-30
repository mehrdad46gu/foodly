"use server";

import { redirect } from "next/navigation";
import { requireVerifiedAccount } from "@/lib/subscriptions/session";

export async function requestSubscriptionRefundAction(formData: FormData): Promise<void> {
  const paymentId = String(formData.get("payment_id") ?? "").trim();
  const reason = String(formData.get("reason") ?? "").trim();

  if (!/^[0-9a-f-]{36}$/i.test(paymentId) || reason.length < 10 || reason.length > 1000) {
    redirect("/subscription?error=refund-input");
  }

  const { admin, userId } = await requireVerifiedAccount();
  const { error } = await admin.rpc("request_subscription_refund", {
    p_user_id: userId,
    p_payment_id: paymentId,
    p_reason: reason,
  });

  if (error) {
    if (error.message.includes("active_subscription_required")) {
      redirect("/subscription?error=refund-subscription-inactive");
    }
    if (error.message.includes("verified_payment_required")) {
      redirect("/subscription?error=refund-payment-ineligible");
    }
    redirect("/subscription?error=refund-request-failed");
  }

  redirect("/subscription?success=refund-requested");
}
