import { getCurrentUserContext } from "@/lib/auth/context";
import { OrderChat } from "@/components/orders/order-chat";
import { redirect } from "next/navigation";
import {
  cancelOrderAction,
  confirmOrderAction,
  deliverOrderAction,
  rejectOrderAction,
} from "./actions";

export const dynamic = "force-dynamic";

type OrderItem = {
  id: string;
  item_name: string;
  quantity: number;
  unit_price_toman: number;
  line_total_toman: number;
  customer_note: string;
  preparation_status: "waiting" | "preparing" | "ready";
  station_name: string | null;
};
type Order = {
  order_id: string;
  order_number: number;
  local_order_date: string;
  status: "registered" | "confirmed" | "preparing" | "delivered" | "rejected" | "cancelled";
  customer_name: string;
  customer_phone_e164: string;
  table_label: string;
  total_toman: number;
  order_note: string;
  rejection_reason: string | null;
  cancellation_reason: string | null;
  created_at: string;
  items: OrderItem[];
};

const labels: Record<Order["status"], string> = {
  registered: "در انتظار بررسی صندوق",
  confirmed: "تأیید شده",
  preparing: "در حال آماده‌سازی",
  delivered: "تحویل‌شده",
  rejected: "رد شده",
  cancelled: "لغوشده",
};
const toman = (value: number) => new Intl.NumberFormat("fa-IR").format(value) + " تومان";
const itemStatus = { waiting: "در صف", preparing: "در حال آماده‌سازی", ready: "آماده" };

export default async function OrdersPage({ searchParams }: {
  searchParams: Promise<{ error?: string }>;
}) {
  const context = await getCurrentUserContext();
  if (context.membership.role === "station") redirect("/dashboard/station");
  const query = await searchParams;
  const { data, error } = await context.supabase.rpc("list_restaurant_orders", { p_limit: 60 });
  const orders = Array.isArray(data) ? data as Order[] : [];
  const registered = orders.filter((order) => order.status === "registered").length;
  const active = orders.filter((order) => order.status === "confirmed" || order.status === "preparing").length;

  return <div className="space-y-6">
    <section className="rounded-[1.7rem] bg-[#202a32] p-6 text-white sm:p-8">
      <p className="text-[10px] font-bold text-[#ffb58f]">عملیات روزانه</p>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-2xl font-black">صف سفارش‌ها</h1><p className="mt-2 text-xs leading-6 text-white/60">سفارش جدید ابتدا فقط در صندوق دیده می‌شود؛ پس از تأیید، اقلام به ایستگاه مربوط می‌رسند.</p></div>
        <div className="flex gap-2"><div className="rounded-xl bg-white/10 px-4 py-3"><p className="text-[10px] text-white/50">در انتظار</p><p className="mt-1 text-2xl font-black">{registered.toLocaleString("fa-IR")}</p></div><div className="rounded-xl bg-white/10 px-4 py-3"><p className="text-[10px] text-white/50">فعال</p><p className="mt-1 text-2xl font-black">{active.toLocaleString("fa-IR")}</p></div></div>
      </div>
    </section>
    {query.error && <p role="alert" className="rounded-xl border border-[#f1c7b5] bg-[#fff0e9] p-4 text-xs leading-6 text-[#a64c2a]">{query.error}</p>}
    {error && <p role="alert" className="rounded-xl border border-[#f1c7b5] bg-[#fff0e9] p-4 text-xs">دریافت سفارش‌ها انجام نشد. صفحه را تازه‌سازی کنید.</p>}
    {!orders.length && !error && <section className="rounded-2xl border border-dashed border-[#ddd5ca] bg-white p-10 text-center"><h2 className="font-black">هنوز سفارشی ثبت نشده است</h2><p className="mt-2 text-xs text-[#8b9499]">پس از ثبت اولین سفارش از QR میز، سفارش در همین صفحه نمایش داده می‌شود.</p></section>}
    <div className="space-y-4">
      {orders.map((order) => <article key={order.order_id} className="overflow-hidden rounded-[1.4rem] border border-[#ebe5dc] bg-white shadow-[0_8px_24px_rgba(70,50,35,0.035)]">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#f0ebe4] p-5">
          <div><div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-black">سفارش #{order.order_number.toLocaleString("fa-IR")}</h2><span className="rounded-full bg-[#fbf4ec] px-3 py-1.5 text-[10px] font-bold text-[#a75d37]">{labels[order.status]}</span></div><p className="mt-2 text-[11px] text-[#899197]">میز {order.table_label} · {new Intl.DateTimeFormat("fa-IR", { timeZone: "Asia/Tehran", dateStyle: "medium", timeStyle: "short" }).format(new Date(order.created_at))}</p></div>
          <strong className="text-sm font-black">{toman(order.total_toman)}</strong>
        </div>
        <div className="grid gap-4 p-5 md:grid-cols-[1fr_260px]">
          <div className="space-y-3">
            <div className="rounded-xl bg-[#fbf7f1] p-3 text-xs"><p className="font-bold">{order.customer_name}</p><a href={"tel:" + order.customer_phone_e164} dir="ltr" className="mt-1 inline-block text-[#b75b31]">{order.customer_phone_e164}</a>{order.order_note && <p className="mt-2 leading-6 text-[#7d888e]">توضیح: {order.order_note}</p>}</div>
            <div className="divide-y divide-[#eee8df] rounded-xl border border-[#eee8df] px-3">
              {order.items.map((item) => <div key={item.id} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs font-bold">{item.item_name} × {item.quantity.toLocaleString("fa-IR")}</p><span className="text-[10px] text-[#899197]">{itemStatus[item.preparation_status]}</span></div>
                {item.station_name && <p className="mt-1 text-[10px] text-[#a0a6a8]">ایستگاه: {item.station_name}</p>}
                {item.customer_note && <p className="mt-1 text-[10px] leading-5 text-[#b36a42]">یادداشت غذا: {item.customer_note}</p>}
              </div>)}
            </div>
            <OrderChat orderId={order.order_id} mode="staff" viewerRole={context.membership.role as "manager" | "cashier"} />
            {order.rejection_reason && <p className="text-xs text-[#ad6043]">دلیل رد: {order.rejection_reason}</p>}
            {order.cancellation_reason && <p className="text-xs text-[#ad6043]">دلیل لغو: {order.cancellation_reason}</p>}
          </div>
          <div className="space-y-2">
            {order.status === "registered" && <>
              <form action={confirmOrderAction}><input type="hidden" name="orderId" value={order.order_id} /><button className="min-h-11 w-full rounded-xl bg-[#2f8057] px-4 text-xs font-black text-white">تأیید و ارسال به ایستگاه‌ها</button></form>
              <form action={rejectOrderAction} className="space-y-2 rounded-xl border border-[#eee8df] p-3"><label className="block text-[10px] font-bold text-[#68747b]">دلیل رد سفارش<textarea name="reason" required minLength={2} maxLength={300} rows={2} className="mt-2 w-full rounded-lg border border-[#e9e3da] p-2 text-xs outline-none focus:border-[#f0783c]" placeholder="مثلاً یکی از اقلام موجود نیست" /></label><input type="hidden" name="orderId" value={order.order_id} /><button className="min-h-10 w-full rounded-lg bg-[#fff0e9] text-xs font-bold text-[#a64c2a]">رد سفارش</button></form>
            </>}
            {(order.status === "confirmed" || order.status === "preparing") && <>
              <div className="rounded-xl bg-[#f2f8f3] p-3 text-[10px] leading-6 text-[#5b8064]">تحویل فقط پس از آماده‌شدن تمام اقلام مجاز است. اقلام بدون ایستگاه در تأیید صندوق آماده محسوب می‌شوند.</div>
              <form action={deliverOrderAction}><input type="hidden" name="orderId" value={order.order_id} /><button className="min-h-11 w-full rounded-xl bg-[#2f8057] px-4 text-xs font-black text-white">ثبت تحویل کل سفارش</button></form>
              {context.membership.role === "manager" && <form action={cancelOrderAction} className="space-y-2 rounded-xl border border-[#eee8df] p-3"><label className="block text-[10px] font-bold text-[#68747b]">دلیل لغو توسط مدیر<textarea name="reason" required minLength={2} maxLength={300} rows={2} className="mt-2 w-full rounded-lg border border-[#e9e3da] p-2 text-xs outline-none focus:border-[#f0783c]" /></label><input type="hidden" name="orderId" value={order.order_id} /><button className="min-h-10 w-full rounded-lg bg-[#fff0e9] text-xs font-bold text-[#a64c2a]">لغو سفارش تأییدشده</button></form>}
            </>}
          </div>
        </div>
      </article>)}
    </div>
  </div>;
}
