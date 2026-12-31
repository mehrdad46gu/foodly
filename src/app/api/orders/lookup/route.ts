import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  let body: { orderId?: unknown; customerAccessToken?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "درخواست نامعتبر است." }, { status: 400 });
  }

  if (
    typeof body.orderId !== "string" ||
    !/^[0-9a-f-]{36}$/i.test(body.orderId) ||
    typeof body.customerAccessToken !== "string" ||
    !/^[a-f0-9]{64}$/i.test(body.customerAccessToken)
  ) {
    return NextResponse.json({ error: "اطلاعات پیگیری معتبر نیست." }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("get_customer_order", {
    p_order_id: body.orderId,
    p_customer_access_token: body.customerAccessToken,
  });

  if (error || !data) {
    return NextResponse.json({ error: "سفارش پیدا نشد یا کد پیگیری معتبر نیست." }, { status: 404 });
  }

  return NextResponse.json({ order: data });
}
