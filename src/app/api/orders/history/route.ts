import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const tokenPattern = /^[a-f0-9]{64}$/i;

export async function POST(request: Request) {
  let body: { orders?: unknown };
  try {
    body = (await request.json()) as { orders?: unknown };
  } catch {
    return NextResponse.json({ error: "درخواست معتبر نیست." }, { status: 400 });
  }

  if (!Array.isArray(body.orders) || body.orders.length > 50) {
    return NextResponse.json({ error: "فهرست سفارش‌ها معتبر نیست." }, { status: 400 });
  }

  const entries: { order_id: string; customer_access_token: string }[] = [];
  for (const entry of body.orders) {
    if (
      !entry ||
      typeof entry !== "object" ||
      !("order_id" in entry) ||
      !("customer_access_token" in entry) ||
      typeof entry.order_id !== "string" ||
      typeof entry.customer_access_token !== "string" ||
      !uuidPattern.test(entry.order_id) ||
      !tokenPattern.test(entry.customer_access_token)
    ) {
      return NextResponse.json({ error: "فهرست سفارش‌ها معتبر نیست." }, { status: 400 });
    }
    entries.push({
      order_id: entry.order_id,
      customer_access_token: entry.customer_access_token,
    });
  }

  if (entries.length === 0) {
    return NextResponse.json({ orders: [] }, { headers: { "Cache-Control": "no-store, private" } });
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("get_customer_order_history", {
      p_entries: entries,
    });
    if (error || !Array.isArray(data)) {
      return NextResponse.json({ error: "تاریخچه سفارش‌ها دریافت نشد." }, { status: 503 });
    }

    return NextResponse.json(
      { orders: data },
      { headers: { "Cache-Control": "no-store, private" } },
    );
  } catch {
    return NextResponse.json({ error: "تاریخچه سفارش‌ها موقتاً در دسترس نیست." }, { status: 503 });
  }
}
