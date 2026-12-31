import { NextResponse } from "next/server";
import { getCurrentUserContext } from "@/lib/auth/context";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type OrderItemSnapshot = {
  id: string;
  preparation_status: "waiting" | "preparing" | "ready";
};

type TableSnapshot = { table_id: string; occupancy_status: string; release_at: string | null };

type OrderSnapshot = {
  order_id: string;
  order_number: number;
  status: string;
  items: OrderItemSnapshot[];
};

export async function GET() {
  try {
    const context = await getCurrentUserContext();
    const isStation = context.membership.role === "station";
    const { data, error } = isStation
      ? await context.supabase.rpc("list_station_orders", { p_limit: 80 })
      : await context.supabase.rpc("list_restaurant_orders", { p_limit: 60 });

    if (error || !Array.isArray(data)) {
      return NextResponse.json({ error: "activity_unavailable" }, { status: 503 });
    }

    const orders = (data as OrderSnapshot[]).map((order) => ({
      order_id: order.order_id,
      order_number: order.order_number,
      status: order.status,
      items: Array.isArray(order.items)
        ? order.items.map((item) => ({
            id: item.id,
            preparation_status: item.preparation_status,
          }))
        : [],
    }));

    return NextResponse.json(
      { role: context.membership.role, orders },
      { headers: { "Cache-Control": "no-store, private" } },
    );
  } catch {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
}
