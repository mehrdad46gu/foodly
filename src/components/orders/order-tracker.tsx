"use client";

import Link from "next/link";
import { OrderChat } from "@/components/orders/order-chat";
import { CustomerFoodReviews } from "@/components/orders/customer-food-reviews";
import { useEffect, useState } from "react";

type OrderItem = {
  id: string;
  menu_item_id: string;
  item_name: string;
  quantity: number;
  unit_price_toman: number;
  line_total_toman: number;
  customer_note: string;
  preparation_status: "waiting" | "preparing" | "ready";
};
type CustomerOrder = {
  order_id: string;
  order_number: number;
  local_order_date: string;
  status: "registered" | "confirmed" | "preparing" | "delivered" | "rejected" | "cancelled";
  customer_name: string;
  table_label: string;
  total_toman: number;
  order_note: string;
  rejection_reason: string | null;
  cancellation_reason: string | null;
  created_at: string;
  confirmed_at: string | null;
  delivered_at: string | null;
  items: OrderItem[];
};

const statusLabel: Record<CustomerOrder["status"], string> = {
  registered: "در انتظار تأیید صندوق",
  confirmed: "سفارش تأیید شد",
  preparing: "در حال آماده‌سازی",
  delivered: "تحویل داده شد",
  rejected: "سفارش پذیرفته نشد",
  cancelled: "سفارش لغو شد",
};
const itemStatusLabel = { waiting: "در صف آماده‌سازی", preparing: "در حال آماده‌سازی", ready: "آماده شده" };
const toman = (value: number) => new Intl.NumberFormat("fa-IR").format(value) + " تومان";

export function OrderTracker({ orderId }: { orderId: string }) {
  const [order, setOrder] = useState<CustomerOrder | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const token = window.localStorage.getItem("foodly-order:" + orderId);
    if (!token) {
      const missingTokenTimer = window.setTimeout(() => {
        if (!active) return;
        setError("کد پیگیری این سفارش در این مرورگر ذخیره نشده است. سفارش را باید از همان دستگاهی که ثبت کرده‌اید پیگیری کنید.");
        setLoading(false);
      }, 0);
      return () => {
        active = false;
        window.clearTimeout(missingTokenTimer);
      };
    }

    async function load() {
      try {
        const response = await fetch("/api/orders/lookup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId, customerAccessToken: token }),
          cache: "no-store",
        });
        const result = await response.json() as { order?: CustomerOrder; error?: string };
        if (!active) return;
        if (!response.ok || !result.order) {
          setError(result.error ?? "اطلاعات سفارش دریافت نشد.");
          setLoading(false);
          return;
        }
        setOrder(result.order);
        setError("");
        setLoading(false);
      } catch {
        if (active) {
          setError("ارتباط با سرور برقرار نشد. اتصال اینترنت را بررسی کنید.");
          setLoading(false);
        }
      }
    }

    void load();
    const interval = window.setInterval(() => { void load(); }, 8000);
    return () => { active = false; window.clearInterval(interval); };
  }, [orderId]);

  return <main className="min-h-screen bg-[#f7f5f0] px-4 py-8 text-[#202a32] sm:py-12">
    <div className="mx-auto max-w-2xl">
      <header className="mb-6 flex items-center justify-between gap-3"><Link href="/" className="text-xl font-black">foodly<span className="text-[#f0783c]">.</span></Link><div className="flex items-center gap-3"><Link href="/order/history" className="text-[10px] font-bold text-[#bd6338]">تاریخچه سفارش‌ها</Link><span className="rounded-full bg-white px-3 py-2 text-[10px] font-bold text-[#7c858b]">پیگیری سفارش</span></div></header>
      <section className="overflow-hidden rounded-[1.7rem] border border-[#ebe5dc] bg-white shadow-[0_20px_60px_rgba(70,50,35,0.06)]">
        <div className="bg-[#202a32] p-6 text-white sm:p-8">
          <p className="text-[10px] font-bold text-[#ffb58f]">رسید دیجیتال Foodly</p>
          <h1 className="mt-2 text-2xl font-black">پیگیری سفارش</h1>
          {order && <div className="mt-5 flex flex-wrap items-end justify-between gap-3"><div><p className="text-[10px] text-white/55">شماره سفارش روزانه</p><p className="mt-1 text-4xl font-black tabular-nums">#{new Intl.NumberFormat("fa-IR").format(order.order_number)}</p></div><div className="rounded-xl border border-white/15 bg-white/10 px-4 py-3 text-xs font-bold">{statusLabel[order.status]}</div></div>}
        </div>
        <div className="space-y-5 p-5 sm:p-8">
          {loading && <p className="rounded-xl bg-[#fbf7f1] p-4 text-sm text-[#7b858b]">در حال دریافت وضعیت سفارش...</p>}
          {error && <div><p role="alert" className="rounded-xl bg-[#fff0e9] p-4 text-xs leading-7 text-[#a64c2a]">{error}</p><Link href="/order/history" className="mt-3 inline-flex text-xs font-bold text-[#bd6338]">بازیابی تاریخچه با کد پیامکی</Link></div>}
          {order && <>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-[#fbf7f1] p-4"><p className="text-[10px] text-[#90999e]">نام مشتری</p><p className="mt-2 font-bold">{order.customer_name}</p></div>
              <div className="rounded-xl bg-[#fbf7f1] p-4"><p className="text-[10px] text-[#90999e]">میز</p><p className="mt-2 font-bold">{order.table_label}</p></div>
            </div>
            <div><h2 className="mb-3 text-sm font-black">اقلام سفارش</h2><div className="divide-y divide-[#eee8df] rounded-xl border border-[#eee8df] px-4">
              {order.items.map((item, index) => <div key={index} className="py-3">
                <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold">{item.item_name} <span className="text-[#8f989d]">× {new Intl.NumberFormat("fa-IR").format(item.quantity)}</span></p>{item.customer_note && <p className="mt-1 text-[10px] text-[#939b9f]">یادداشت: {item.customer_note}</p>}</div><strong className="whitespace-nowrap text-xs">{toman(item.line_total_toman)}</strong></div>
                {order.status === "confirmed" || order.status === "preparing" ? <p className="mt-2 text-[10px] text-[#8b9499]">{itemStatusLabel[item.preparation_status]}</p> : null}
              </div>)}
            </div></div>
            <OrderChat orderId={orderId} mode="customer" />
            {order.status === "delivered" && (
              <CustomerFoodReviews
                orderId={orderId}
                items={order.items.map((item) => ({
                  id: item.id,
                  menu_item_id: item.menu_item_id,
                  item_name: item.item_name,
                  quantity: item.quantity,
                }))}
              />
            )}
            {order.order_note && <div className="rounded-xl bg-[#fbf7f1] p-4 text-xs leading-6"><strong>توضیح سفارش: </strong>{order.order_note}</div>}
            {order.rejection_reason && <p className="rounded-xl bg-[#fff0e9] p-4 text-xs leading-6 text-[#a64c2a]">دلیل رد سفارش: {order.rejection_reason}</p>}
            {order.cancellation_reason && <p className="rounded-xl bg-[#fff0e9] p-4 text-xs leading-6 text-[#a64c2a]">دلیل لغو سفارش: {order.cancellation_reason}</p>}
            <div className="flex items-center justify-between border-t border-[#eee8df] pt-4"><span className="text-xs font-bold text-[#7c858b]">مبلغ نهایی</span><strong className="text-lg font-black">{toman(order.total_toman)}</strong></div>
            <p className="text-center text-[10px] leading-6 text-[#9aa1a4]">وضعیت سفارش به‌صورت خودکار به‌روزرسانی می‌شود. برای دریافت آخرین وضعیت، اتصال اینترنت را حفظ کنید.</p>
          </>}
        </div>
      </section>
      <p className="mt-5 text-center text-[10px] text-[#9aa1a4]">این صفحه دسترسی خصوصی به همین سفارش را از طریق کد ذخیره‌شده در مرورگر کنترل می‌کند.</p>
    </div>
  </main>;
}
