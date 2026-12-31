import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type PublicOrderBody = {
  qrToken?: unknown;
  idempotencyKey?: unknown;
  customerAccessToken?: unknown;
  customerName?: unknown;
  customerPhoneE164?: unknown;
  orderNote?: unknown;
  items?: unknown;
};

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const tokenPattern = /^[a-f0-9]{64}$/i;

export async function POST(request: Request) {
  let body: PublicOrderBody;
  try {
    body = (await request.json()) as PublicOrderBody;
  } catch {
    return NextResponse.json({ error: "درخواست قابل خواندن نیست." }, { status: 400 });
  }

  if (
    typeof body.qrToken !== "string" ||
    !/^[a-f0-9]{48}$/.test(body.qrToken) ||
    typeof body.idempotencyKey !== "string" ||
    !uuidPattern.test(body.idempotencyKey) ||
    typeof body.customerAccessToken !== "string" ||
    !tokenPattern.test(body.customerAccessToken) ||
    typeof body.customerName !== "string" ||
    typeof body.customerPhoneE164 !== "string" ||
    !Array.isArray(body.items) ||
    body.items.length < 1 ||
    body.items.length > 30
  ) {
    return NextResponse.json({ error: "اطلاعات سفارش ناقص یا نامعتبر است." }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("submit_public_order", {
    p_qr_token: body.qrToken,
    p_idempotency_key: body.idempotencyKey,
    p_customer_access_token: body.customerAccessToken,
    p_customer_name: body.customerName,
    p_customer_phone_e164: body.customerPhoneE164,
    p_items: body.items,
    p_order_note: typeof body.orderNote === "string" ? body.orderNote : "",
  });

  if (error || !data) {
    const message = error?.message ?? "ثبت سفارش انجام نشد.";
    const known: Record<string, string> = {
      restaurant_closed: "در حال حاضر خارج از ساعت کاری مجموعه هستید.",
      table_reservation_not_verified: "برای این میز ابتدا باید ورود رزروکننده تأیید شود.",
      order_contains_unavailable_items: "حداقل یکی از اقلام دیگر قابل سفارش نیست. منو را تازه‌سازی کنید.",
      table_or_ordering_unavailable: "این میز یا امکان ثبت سفارش در دسترس نیست.",
      subscription_inactive: "ثبت سفارش این مجموعه موقتاً غیرفعال است.",
      invalid_order_request: "اطلاعات مشتری یا سفارش معتبر نیست.",
      invalid_order_items: "تعداد یا مشخصات یکی از اقلام معتبر نیست.",
      idempotency_key_conflict: "درخواست تکراری با اطلاعات متفاوت شناسایی شد. سبد را دوباره بررسی کنید.",
    };
    const code = Object.keys(known).find((key) => message.includes(key));
    const status = code === "restaurant_closed" ? 409 : code === "table_or_ordering_unavailable" || code === "subscription_inactive" ? 403 : 400;
    return NextResponse.json({ error: code ? known[code] : "ثبت سفارش ممکن نشد. لطفاً دوباره تلاش کنید." }, { status });
  }

  return NextResponse.json({ order: data }, { status: 201 });
}
