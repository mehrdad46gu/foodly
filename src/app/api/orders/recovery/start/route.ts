import { createHmac, randomInt, randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { hashRateLimitValue } from "@/lib/auth/rate-limit";
import { normalizePhoneNumber } from "@/lib/auth/phone";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isGhasedakConfigured, sendGhasedakOtp } from "@/lib/sms/ghasedak";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function latinDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
}

function requestSource(request: Request): string {
  const trustedProxyIp = request.headers.get("x-real-ip")?.trim();
  const forwardedClientIp = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return trustedProxyIp || forwardedClientIp || "unknown";
}

function codeDigest(challengeId: string, code: string): string {
  const secret = process.env.AUTH_RATE_LIMIT_SECRET;
  if (!secret || secret.length < 32) throw new Error("RECOVERY_SECRET_NOT_CONFIGURED");
  return createHmac("sha256", secret)
    .update("foodly-order-recovery:v1:" + challengeId + ":" + code, "utf8")
    .digest("hex");
}

export async function POST(request: Request) {
  let body: { phone?: unknown };
  try {
    body = (await request.json()) as { phone?: unknown };
  } catch {
    return NextResponse.json({ error: "درخواست معتبر نیست." }, { status: 400 });
  }

  if (typeof body.phone !== "string" || body.phone.length > 32) {
    return NextResponse.json({ error: "شماره همراه معتبر نیست." }, { status: 400 });
  }

  const phone = normalizePhoneNumber(latinDigits(body.phone));
  if (!phone) {
    return NextResponse.json({ error: "شماره همراه معتبر نیست." }, { status: 400 });
  }

  if (!isGhasedakConfigured()) {
    return NextResponse.json(
      { error: "سامانهٔ ارسال کد هنوز برای راه‌اندازی نهایی فعال نشده است." },
      { status: 503 },
    );
  }

  const challengeId = randomUUID();
  const code = randomInt(0, 1_000_000).toString().padStart(6, "0");

  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.rpc("create_customer_order_recovery_challenge", {
      p_challenge_id: challengeId,
      p_phone_e164: phone,
      p_phone_hash: hashRateLimitValue(phone),
      p_code_hash: codeDigest(challengeId, code),
      p_source_hash: hashRateLimitValue(requestSource(request)),
    });

    if (error) {
      return NextResponse.json(
        { error: "ارسال کد در حال حاضر ممکن نیست. بعداً دوباره تلاش کنید." },
        { status: 503 },
      );
    }

    if (data !== challengeId) {
      return NextResponse.json(
        { error: "درخواست‌های زیادی ثبت شده است. کمی بعد دوباره تلاش کنید." },
        { status: 429 },
      );
    }

    try {
      await sendGhasedakOtp(phone, code, challengeId);
    } catch {
      // Keep the failed-send challenge until expiry so provider errors cannot
      // be abused to bypass the per-phone and per-source rate limits.
      return NextResponse.json(
        { error: "ارسال کد انجام نشد. کمی بعد دوباره تلاش کنید." },
        { status: 503 },
      );
    }

    return NextResponse.json(
      { challengeId, message: "در صورت امکان، کد تأیید برای شماره واردشده ارسال شده است." },
      {
        status: 202,
        headers: { "Cache-Control": "no-store, private" },
      },
    );
  } catch {
    return NextResponse.json(
      { error: "ارسال کد در حال حاضر ممکن نیست. بعداً دوباره تلاش کنید." },
      { status: 503 },
    );
  }
}
