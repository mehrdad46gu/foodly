"use server";

import { revalidatePath } from "next/cache";
import { requireFoodlyOwner } from "@/lib/subscriptions/owner";

type ModerationAction =
  | "start_review"
  | "dismiss_reports"
  | "hide_review"
  | "restore_review";

type ActionResult = { ok: true } | { ok: false; error: string };

const validActions = new Set<ModerationAction>([
  "start_review",
  "dismiss_reports",
  "hide_review",
  "restore_review",
]);

const publicErrors: Record<string, string> = {
  "P0002": "پروندهٔ انتخاب‌شده پیدا نشد.",
  "42501": "دسترسی لازم برای این عملیات تأیید نشد.",
  "55000": "وضعیت پرونده تغییر کرده است. صفحه را تازه‌سازی کنید.",
  "22023": "دلیل تصمیم معتبر نیست؛ حداقل ۴ نویسه وارد کنید.",
};

export async function moderateCustomerReviewAction(input: {
  reviewId: string;
  action: ModerationAction;
  reason: string;
}): Promise<ActionResult> {
  const reviewId = String(input?.reviewId ?? "");
  const action = input?.action;
  const reason = String(input?.reason ?? "").trim();

  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(reviewId)
    || !validActions.has(action)
    || reason.length < 4
    || reason.length > 1000
  ) {
    return { ok: false, error: "اطلاعات تصمیم کامل یا معتبر نیست." };
  }

  // Keep the owner guard outside the catch block so Next.js redirects to
  // login/no-access are not swallowed and turned into a misleading API result.
  const { admin, userId } = await requireFoodlyOwner();

  try {
    // This guard verifies the configured central owner, the active device
    // session, a verified account, and the required AAL2 MFA assurance.
    const { data, error } = await admin.rpc("resolve_customer_food_review_case", {
      p_review_id: reviewId,
      p_actor_user_id: userId,
      p_action: action,
      p_reason: reason,
    });

    if (error || data !== true) {
      return {
        ok: false,
        error: publicErrors[error?.code ?? ""] ?? "ثبت تصمیم انجام نشد. دوباره وضعیت پرونده را بررسی کنید.",
      };
    }

    revalidatePath("/owner/reviews");
    revalidatePath("/owner/subscriptions");
    return { ok: true };
  } catch {
    return { ok: false, error: "احراز هویت مالک مرکزی معتبر نیست." };
  }
}
