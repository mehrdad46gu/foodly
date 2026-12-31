import { getCurrentUserContext } from "@/lib/auth/context";
import { redirect } from "next/navigation";
import { updateStationItemAction } from "./actions";
import { OrderChat } from "@/components/orders/order-chat";

export const dynamic = "force-dynamic";

type StationItem = {
  id: string;
  item_name: string;
  quantity: number;
  customer_note: string;
  preparation_status: "waiting" | "preparing" | "ready";
};
type StationOrder = {
  order_id: string;
  order_number: number;
  local_order_date: string;
  status: "confirmed" | "preparing" | "delivered";
  table_label: string;
  created_at: string;
  items: StationItem[];
};

const stateLabel = { waiting: "در انتظار شروع", preparing: "در حال آماده‌سازی", ready: "آماده" };

export default async function StationPage({ searchParams }: {
  searchParams: Promise<{ error?: string }>;
}) {
  const context = await getCurrentUserContext();
  if (context.membership.role !== "station") redirect("/dashboard/orders");
  const query = await searchParams;
  const { data, error } = await context.supabase.rpc("list_station_orders", { p_limit: 80 });
  const orders = Array.isArray(data) ? data as StationOrder[] : [];
  const active = orders.filter((order) => order.status !== "delivered");
  const history = orders.filter((order) => order.status === "delivered");

  return <div className="space-y-6">
    <section className="rounded-[1.7rem] bg-[#202a32] p-6 text-white sm:p-8"><p className="text-[10px] font-bold text-[#ffb58f]">فضای اختصاصی ایستگاه</p><h1 className="mt-2 text-2xl font-black">سفارش‌های ایستگاه</h1><p className="mt-2 text-xs leading-6 text-white/60">فقط اقلام ارجاع‌شده به ایستگاه شما نمایش داده می‌شوند. اطلاعات شخصی مشتری در این صفحه در دسترس نیست.</p></section>
    {query.error && <p role="alert" className="rounded-xl bg-[#fff0e9] p-4 text-xs text-[#a64c2a]">به‌روزرسانی انجام نشد؛ وضعیت سفارش را دوباره بررسی کنید.</p>}
    {error && <p role="alert" className="rounded-xl bg-[#fff0e9] p-4 text-xs text-[#a64c2a]">دریافت سفارش‌های ایستگاه انجام نشد.</p>}
    {!active.length && !error && <section className="rounded-2xl border border-dashed border-[#ddd5ca] bg-white p-9 text-center"><h2 className="font-black">سفارش فعالی ندارید</h2><p className="mt-2 text-xs text-[#8b9499]">پس از تأیید سفارش در صندوق، اقلام مربوط به این ایستگاه نمایش داده می‌شوند.</p></section>}
    <div className="space-y-4">
      {active.map((order) => <article key={order.order_id} className="rounded-[1.4rem] border border-[#ebe5dc] bg-white p-5">
        <div className="flex items-center justify-between gap-3 border-b border-[#f0ebe4] pb-4"><div><h2 className="text-lg font-black">سفارش #{order.order_number.toLocaleString("fa-IR")}</h2><p className="mt-1 text-[11px] text-[#8b9499]">میز {order.table_label} · {new Intl.DateTimeFormat("fa-IR", { timeZone: "Asia/Tehran", dateStyle: "short", timeStyle: "short" }).format(new Date(order.created_at))}</p></div><span className="rounded-full bg-[#fbf4ec] px-3 py-1.5 text-[10px] font-bold text-[#a75d37]">{order.status === "preparing" ? "در حال آماده‌سازی" : "تأییدشده"}</span></div>
        <div className="mt-4 space-y-3">
          {order.items.map((item) => <div key={item.id} className="rounded-xl border border-[#eee8df] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-black">{item.item_name} <span className="text-[#8b9499]">× {item.quantity.toLocaleString("fa-IR")}</span></p><span className="text-[10px] text-[#899197]">{stateLabel[item.preparation_status]}</span></div>
            {item.customer_note && <p className="mt-2 rounded-lg bg-[#fff8f1] p-3 text-xs leading-6 text-[#9b613d]">یادداشت مشتری: {item.customer_note}</p>}
            {item.preparation_status !== "ready" && <form action={updateStationItemAction} className="mt-3"><input type="hidden" name="itemId" value={item.id} /><input type="hidden" name="status" value={item.preparation_status === "waiting" ? "preparing" : "ready"} /><button className="min-h-10 w-full rounded-lg bg-[#f0783c] px-4 text-xs font-black text-white">{item.preparation_status === "waiting" ? "شروع آماده‌سازی" : "ثبت آماده‌شدن غذا"}</button></form>}
            <OrderChat orderId={order.order_id} mode="station" viewerRole="station" focusItemId={item.id} />
          </div>)}
        </div>
      </article>)}
    </div>
    {!!history.length && <section className="space-y-3 pt-4"><div><h2 className="text-lg font-black">تاریخچهٔ ۹۰ روز اخیر</h2><p className="mt-1 text-[10px] text-[#8b9499]">فقط سفارش‌هایی که اقلامی از ایستگاه شما داشته‌اند.</p></div>
      {history.map((order) => <article key={order.order_id} className="rounded-xl border border-[#ebe5dc] bg-white p-4"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs font-bold">سفارش #{order.order_number.toLocaleString("fa-IR")} · میز {order.table_label}</p><span className="text-[10px] text-[#7d967f]">تحویل‌شده</span></div><div className="mt-2 space-y-3">{order.items.map((item) => <div key={item.id} className="border-t border-[#f0ebe4] pt-3"><p className="text-[10px] text-[#899197]">{item.item_name} × {item.quantity.toLocaleString("fa-IR")}</p><OrderChat orderId={order.order_id} mode="station" viewerRole="station" focusItemId={item.id} /></div>)}</div></article>)}
    </section>}
  </div>;
}
