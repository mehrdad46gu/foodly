import { createHmac } from "node:crypto";
import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function codeDigest(challengeId: string, code: string): string | null {
  const secret = process.env.AUTH_RATE_LIMIT_SECRET;
  if (!secret || secret.length < 32) return null;
  return createHmac("sha256", secret)
    .update("foodly-order-recovery:v1:" + challengeId + ":" + code, "utf8")
    .digest("hex");
}

function latinDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
}

export async function POST(request: Request) {
  let body: { challengeId?: unknown; code?: unknown };
  try {
    body = (await request.json()) as { challengeId?: unknown; code?: unknown };
  } catch {
    return NextResponse.json({ error: "درخواست معتبر نیست." }, { status: 400 });
  }

  if (
    typeof body.challengeId !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.challengeId) ||
    typeof body.code !== "string" ||
    !/^\d{6}$/.test(latinDigits(body.code))
  ) {
    return NextResponse.json({ error: "کد تأیید یا درخواست معتبر نیست." }, { status: 400 });
  }

  const code = latinDigits(body.code);
  const digest = codeDigest(body.challengeId, code);
  if (!digest) {
    return NextResponse.json({ error: "سامانهٔ تأیید موقتاً در دسترس نیست." }, { status: 503 });
  }

  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.rpc("verify_customer_order_recovery_challenge", {
      p_challenge_id: body.challengeId,
      p_code_hash: digest,
    });

    if (error || data?.valid !== true || !Array.isArray(data.orders)) {
      return NextResponse.json(
        { error: "کد نادرست است، اعتبار آن پایان یافته یا بیش از حد تلاش شده است." },
        { status: 400, headers: { "Cache-Control": "no-store, private" } },
      );
    }

    return NextResponse.json(
      { orders: data.orders },
      { status: 200, headers: { "Cache-Control": "no-store, private" } },
    );
  } catch {
    return NextResponse.json(
      { error: "تأیید کد در حال حاضر ممکن نیست. دوباره تلاش کنید." },
      { status: 503, headers: { "Cache-Control": "no-store, private" } },
    );
  }
}
