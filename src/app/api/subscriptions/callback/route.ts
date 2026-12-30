import { createHash, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { verifyZarinpalPayment } from "@/lib/subscriptions/zarinpal";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const GRANT_COOKIE = "foodly_registration_grant";

function redirectTo(request: NextRequest, path: string): NextResponse {
  return NextResponse.redirect(new URL(path, request.url));
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const authority = request.nextUrl.searchParams.get("Authority") ?? "";
  const gatewayStatus = request.nextUrl.searchParams.get("Status") ?? "";

  if (!/^[A-Za-z0-9_-]{8,64}$/.test(authority)) {
    return redirectTo(request, "/subscribe?error=callback-invalid");
  }

  const admin = createSupabaseAdminClient();
  const { data: payment, error: paymentError } = await admin
    .from("subscription_payments")
    .select("id, user_id, amount_rial, status")
    .eq("authority", authority)
    .maybeSingle();

  if (paymentError || !payment) {
    return redirectTo(request, "/subscribe?error=payment-not-found");
  }

  if (payment.status === "verified") {
    return redirectTo(request, "/subscribe?error=payment-already-processed");
  }

  if (gatewayStatus.toUpperCase() !== "OK") {
    await admin.rpc("mark_subscription_payment_failed", {
      p_payment_id: payment.id,
      p_authority: authority,
      p_gateway_code: null,
    });
    return redirectTo(request, "/subscribe?error=payment-cancelled");
  }

  let verification: { code: number; referenceId: string | null };
  try {
    verification = await verifyZarinpalPayment({
      amountRial: Number(payment.amount_rial),
      authority,
    });
  } catch {
    await admin.rpc("mark_subscription_payment_review_required", {
      p_payment_id: payment.id,
      p_authority: authority,
      p_gateway_code: null,
    });
    return redirectTo(request, "/subscribe?error=payment-review");
  }

  if (
    ![100, 101].includes(verification.code) ||
    !verification.referenceId ||
    !/^\d{1,32}$/.test(verification.referenceId)
  ) {
    await admin.rpc("mark_subscription_payment_failed", {
      p_payment_id: payment.id,
      p_authority: authority,
      p_gateway_code: Number.isInteger(verification.code) ? verification.code : null,
    });
    return redirectTo(request, "/subscribe?error=payment-verification-failed");
  }

  const { data: completionRows, error: completionError } = await admin.rpc(
    "complete_subscription_payment",
    {
      p_payment_id: payment.id,
      p_authority: authority,
      p_gateway_code: verification.code,
      p_ref_id: verification.referenceId,
    },
  );

  const completion = Array.isArray(completionRows)
    ? completionRows[0]
    : completionRows;

  if (completionError || !completion?.subscription_id) {
    return redirectTo(request, "/subscribe?error=payment-review");
  }

  if (completion.needs_registration === true) {
    const token = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(token, "utf8").digest("hex");
    const { data: issued, error: grantError } = await admin.rpc(
      "issue_subscription_registration_grant",
      {
        p_user_id: payment.user_id,
        p_payment_id: payment.id,
        p_token_hash: tokenHash,
      },
    );

    if (grantError || issued !== true) {
      return redirectTo(request, "/subscribe?error=registration-grant-failed");
    }

    const response = redirectTo(request, "/register/restaurant");
    response.cookies.set(GRANT_COOKIE, payment.id + "." + token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 24 * 60 * 60,
    });
    return response;
  }

  return redirectTo(request, "/subscription?success=payment-verified");
}
