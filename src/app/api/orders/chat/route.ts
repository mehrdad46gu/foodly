import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type ChatBody = {
  action?: unknown;
  orderId?: unknown;
  customerAccessToken?: unknown;
  orderItemId?: unknown;
  clientMessageId?: unknown;
  message?: unknown;
};

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const tokenPattern = /^[a-f0-9]{64}$/i;

const errors: Record<string, string> = {
  order_chat_not_found: "سفارش پیدا نشد یا دسترسی به آن مجاز نیست.",
  order_chat_access_denied: "به این گفت‌وگو دسترسی ندارید.",
  order_chat_closed: "مهلت ارسال پیام برای این سفارش تمام شده است.",
  order_chat_item_unavailable: "گفت‌وگوی این غذا هنوز فعال نشده است.",
  invalid_order_chat_message: "پیام باید بین ۱ تا ۱۰۰۰ نویسه باشد.",
  order_chat_rate_limited: "تعداد پیام‌ها در یک دقیقه بیش از حد مجاز است. کمی بعد دوباره تلاش کنید.",
  order_chat_retry_conflict: "شناسهٔ پیام تکراری با محتوای متفاوت ارسال شده است.",
};

function getErrorMessage(message: string) {
  const match = Object.keys(errors).find((key) => message.includes(key));
  return match ? errors[match] : "ارتباط با گفت‌وگو برقرار نشد. دوباره تلاش کنید.";
}

export async function POST(request: Request) {
  let body: ChatBody;
  try {
    body = (await request.json()) as ChatBody;
  } catch {
    return NextResponse.json({ error: "درخواست قابل خواندن نیست." }, { status: 400 });
  }

  if (
    typeof body.orderId !== "string" ||
    !uuidPattern.test(body.orderId) ||
    !["list", "send"].includes(String(body.action))
  ) {
    return NextResponse.json({ error: "اطلاعات گفت‌وگو معتبر نیست." }, { status: 400 });
  }

  const customerAccessToken =
    typeof body.customerAccessToken === "string" ? body.customerAccessToken : null;

  if (customerAccessToken !== null && !tokenPattern.test(customerAccessToken)) {
    return NextResponse.json({ error: "کد پیگیری معتبر نیست." }, { status: 400 });
  }

  if (body.action === "send") {
    if (
      typeof body.clientMessageId !== "string" ||
      !uuidPattern.test(body.clientMessageId) ||
      typeof body.message !== "string" ||
      body.message.trim().length < 1 ||
      body.message.trim().length > 1000 ||
      (body.orderItemId !== null &&
        body.orderItemId !== undefined &&
        (typeof body.orderItemId !== "string" || !uuidPattern.test(body.orderItemId)))
    ) {
      return NextResponse.json({ error: errors.invalid_order_chat_message }, { status: 400 });
    }
  }

  const supabase = await createSupabaseServerClient();

  if (body.action === "list") {
    const { data, error } = await supabase.rpc("get_order_chat", {
      p_order_id: body.orderId,
      p_customer_access_token: customerAccessToken,
    });

    if (error || !data) {
      return NextResponse.json(
        { error: getErrorMessage(error?.message ?? "") },
        { status: 403 },
      );
    }

    return NextResponse.json({ chat: data });
  }

  const { data, error } = await supabase.rpc("send_order_chat_message", {
    p_order_id: body.orderId,
    p_customer_access_token: customerAccessToken,
    p_order_item_id:
      typeof body.orderItemId === "string" ? body.orderItemId : null,
    p_client_message_id: body.clientMessageId,
    p_message: (body.message as string).trim(),
  });

  if (error || !data) {
    const message = error?.message ?? "";
    const rateLimited = message.includes("order_chat_rate_limited");
    const closed = message.includes("order_chat_closed");
    return NextResponse.json(
      { error: getErrorMessage(message) },
      { status: rateLimited ? 429 : closed ? 409 : 403 },
    );
  }

  return NextResponse.json({ message: data }, { status: 201 });
}
