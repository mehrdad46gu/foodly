"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

type OrderStatus = "registered" | "confirmed" | "preparing" | "delivered" | "rejected" | "cancelled";
type RecoveredOrder = {
  order_id: string;
  order_number: number;
  local_order_date: string;
  status: OrderStatus;
  total_toman: number;
  created_at: string;
  table_label: string;
  restaurant_name: string;
  restaurant_slug: string;
  access_token: string;
};

type HistoryEntry = Omit<RecoveredOrder, "access_token">;
type LocalHistoryResponse = { orders?: HistoryEntry[] };
const orderHistoryStorageKey = "foodly-orders-index:v1";
const orderIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const statusLabels: Record<OrderStatus, string> = {
  registered: "در انتظار تأیید",
  confirmed: "تأیید شده",
  preparing: "در حال آماده‌سازی",
  delivered: "تحویل داده شده",
  rejected: "پذیرفته نشده",
  cancelled: "لغو شده",
};

const toman = (value: number) => new Intl.NumberFormat("fa-IR").format(value) + " تومان";
const dateLabel = (value: string) =>
  new Intl.DateTimeFormat("fa-IR", {
    timeZone: "Asia/Tehran",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));

function iranianDigits(value: string) {
  return value
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
}

export function OrderHistory() {
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [orders, setOrders] = useState<HistoryEntry[]>([]);
  const [localLoading, setLocalLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;

    async function loadBrowserHistory() {
      try {
        const raw = window.localStorage.getItem(orderHistoryStorageKey);
        const parsed: unknown = raw ? JSON.parse(raw) : [];
        const ids = Array.isArray(parsed)
          ? [...new Set(parsed.filter((id): id is string => typeof id === "string" && orderIdPattern.test(id)))].slice(-50)
          : [];
        const entries = ids
          .map((orderId) => ({
            order_id: orderId,
            customer_access_token: window.localStorage.getItem("foodly-order:" + orderId),
          }))
          .filter((entry): entry is { order_id: string; customer_access_token: string } =>
            typeof entry.customer_access_token === "string" &&
            /^[a-f0-9]{64}$/i.test(entry.customer_access_token)
          );

        if (entries.length === 0) return;

        const response = await fetch("/api/orders/history", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orders: entries }),
          cache: "no-store",
        });
        const result = await response.json() as LocalHistoryResponse & { error?: string };
        if (active && response.ok && Array.isArray(result.orders)) {
          setOrders(result.orders);
        }
      } catch {
        // A missing or unavailable local history does not prevent OTP recovery.
      } finally {
        if (active) setLocalLoading(false);
      }
    }

    void loadBrowserHistory();
    return () => { active = false; };
  }, []);

  async function startRecovery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setLoading(true);
    try {
      try {
        const storageProbe = "foodly-storage-probe";
        window.localStorage.setItem(storageProbe, "ok");
        window.localStorage.removeItem(storageProbe);
      } catch {
        setError("ذخیره‌سازی مرورگر در دسترس نیست؛ بدون آن امکان نگهداری امن کد پیگیری وجود ندارد.");
        return;
      }

      const response = await fetch("/api/orders/recovery/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: iranianDigits(phone).trim() }),
        cache: "no-store",
      });
      const result = await response.json() as { challengeId?: string; message?: string; error?: string };
      if (!response.ok || !result.challengeId) {
        setError(result.error ?? "ارسال کد ممکن نشد. دوباره تلاش کنید.");
        return;
      }
      setChallengeId(result.challengeId);
      setCode("");
      setNotice(result.message ?? "در صورت امکان، کد تأیید ارسال شده است.");
    } catch {
      setError("ارتباط با سرور برقرار نشد. اتصال اینترنت را بررسی کنید.");
    } finally {
      setLoading(false);
    }
  }

  async function verifyRecovery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setLoading(true);
    try {
      const response = await fetch("/api/orders/recovery/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeId, code: iranianDigits(code).trim() }),
        cache: "no-store",
      });
      const result = await response.json() as { orders?: RecoveredOrder[]; error?: string };
      if (!response.ok || !Array.isArray(result.orders)) {
        setError(result.error ?? "تأیید کد انجام نشد.");
        return;
      }

      const saved: HistoryEntry[] = [];
      for (const order of result.orders) {
        if (
          !orderIdPattern.test(order.order_id) ||
          !/^[a-f0-9]{64}$/i.test(order.access_token)
        ) continue;

        try {
          window.localStorage.setItem("foodly-order:" + order.order_id, order.access_token);
          saved.push({
            order_id: order.order_id,
            order_number: order.order_number,
            local_order_date: order.local_order_date,
            status: order.status,
            total_toman: order.total_toman,
            created_at: order.created_at,
            table_label: order.table_label,
            restaurant_name: order.restaurant_name,
            restaurant_slug: order.restaurant_slug,
          });
        } catch {
          setError("فضای ذخیره‌سازی مرورگر در دسترس نیست؛ تنظیمات مرورگر را بررسی کنید.");
          return;
        }
      }

      const rawHistory = window.localStorage.getItem(orderHistoryStorageKey);
      const previousHistory: unknown = rawHistory ? JSON.parse(rawHistory) : [];
      const previousIds = Array.isArray(previousHistory)
        ? previousHistory.filter((id): id is string => typeof id === "string" && orderIdPattern.test(id))
        : [];
      const candidateIds = [...new Set([...previousIds, ...saved.map((order) => order.order_id)])].slice(-50);
      const nextEntries = candidateIds
        .map((orderId) => ({
          order_id: orderId,
          customer_access_token: window.localStorage.getItem("foodly-order:" + orderId),
        }))
        .filter((entry): entry is { order_id: string; customer_access_token: string } =>
          typeof entry.customer_access_token === "string" &&
          /^[a-f0-9]{64}$/i.test(entry.customer_access_token)
        );

      const refreshedResponse = nextEntries.length
        ? await fetch("/api/orders/history", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ orders: nextEntries }),
            cache: "no-store",
          })
        : null;
      const refreshedResult = refreshedResponse?.ok
        ? await refreshedResponse.json() as LocalHistoryResponse
        : null;
      const refreshedOrders = Array.isArray(refreshedResult?.orders)
        ? refreshedResult.orders
        : saved;
      refreshedOrders.sort((left, right) => Date.parse(right.created_at) - Date.parse(left.created_at));
      const nextIds = [...refreshedOrders]
        .sort((left, right) => Date.parse(left.created_at) - Date.parse(right.created_at))
        .slice(-50)
        .map((order) => order.order_id);
      window.localStorage.setItem(orderHistoryStorageKey, JSON.stringify(nextIds));
      setOrders(refreshedOrders);
      setChallengeId("");
      setCode("");
      setNotice(saved.length
        ? "دسترسی امن سفارش‌های بازیابی‌شده در همین مرورگر ذخیره شد."
        : refreshedOrders.length
          ? "تاریخچه سفارش‌های ذخیره‌شده در این مرورگر به‌روزرسانی شد."
          : "برای این شماره در ۹۰ روز گذشته سفارشی پیدا نشد.");
    } catch {
      setError("ارتباط با سرور برقرار نشد. دوباره تلاش کنید.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f7f5f0] px-4 py-8 text-[#202a32] sm:py-12">
      <div className="mx-auto max-w-2xl">
        <header className="mb-6 flex items-center justify-between">
          <Link href="/" className="text-xl font-black">foodly<span className="text-[#f0783c]">.</span></Link>
          <Link href="/" className="text-[11px] font-bold text-[#bd6338]">بازگشت به منو</Link>
        </header>

        <section className="overflow-hidden rounded-[1.7rem] border border-[#ebe5dc] bg-white shadow-[0_20px_60px_rgba(70,50,35,0.06)]">
          <div className="bg-[#202a32] p-6 text-white sm:p-8">
            <p className="text-[10px] font-bold text-[#ffb58f]">دسترسی مشتری</p>
            <h1 className="mt-2 text-2xl font-black">تاریخچه سفارش‌ها</h1>
            <p className="mt-3 text-xs leading-7 text-white/65">
              شماره همراهی را وارد کنید که هنگام ثبت سفارش استفاده کرده‌اید. پس از تأیید کد، دسترسی سفارش‌های ۹۰ روز گذشته بازیابی می‌شود.
            </p>
          </div>

          <div className="space-y-5 p-5 sm:p-8">
            {!challengeId && (
              <form onSubmit={startRecovery} className="space-y-4">
                <p className="text-xs font-black text-[#58656d]">بازیابی سفارش‌ها با شماره همراه</p>
                <label className="block text-xs font-bold text-[#58656d]">
                  شماره همراه
                  <input
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    required
                    maxLength={32}
                    inputMode="tel"
                    autoComplete="tel"
                    dir="ltr"
                    placeholder="09123456789"
                    className="mt-2 min-h-12 w-full rounded-xl border border-[#e9e3da] px-4 text-left text-sm font-normal outline-none focus:border-[#f0783c]"
                  />
                </label>
                <button disabled={loading} type="submit" className="min-h-12 w-full rounded-xl bg-[#f0783c] px-5 text-sm font-black text-white disabled:opacity-60">
                  {loading ? "در حال ارسال..." : "ارسال کد یک‌بارمصرف"}
                </button>
              </form>
            )}

            {challengeId && (
              <form onSubmit={verifyRecovery} className="space-y-4">
                <p className="rounded-xl bg-[#fbf7f1] p-4 text-xs leading-6 text-[#68747b]">
                  کد شش‌رقمی ارسال‌شده را وارد کنید. کد پنج دقیقه اعتبار دارد و حداکثر پنج بار می‌توانید آن را وارد کنید.
                </p>
                <label className="block text-xs font-bold text-[#58656d]">
                  کد تأیید
                  <input
                    value={code}
                    onChange={(event) => setCode(iranianDigits(event.target.value).replace(/\D/g, "").slice(0, 6))}
                    required
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    minLength={6}
                    maxLength={6}
                    dir="ltr"
                    placeholder="------"
                    className="mt-2 min-h-14 w-full rounded-xl border border-[#e9e3da] text-center text-2xl font-black tracking-[0.5em] outline-none focus:border-[#f0783c]"
                  />
                </label>
                <button disabled={loading || code.length !== 6} type="submit" className="min-h-12 w-full rounded-xl bg-[#f0783c] px-5 text-sm font-black text-white disabled:opacity-60">
                  {loading ? "در حال بررسی..." : "تأیید و بازیابی سفارش‌ها"}
                </button>
                <button type="button" disabled={loading} onClick={() => { setChallengeId(""); setCode(""); setNotice(""); setError(""); }} className="w-full py-2 text-xs font-bold text-[#a65a36]">
                  تغییر شماره یا درخواست کد جدید
                </button>
              </form>
            )}

            {error && <p role="alert" className="rounded-xl bg-[#fff0e9] p-4 text-xs leading-6 text-[#a64c2a]">{error}</p>}
            {notice && <p role="status" className="rounded-xl bg-[#f1f7f0] p-4 text-xs leading-6 text-[#55765b]">{notice}</p>}

            {localLoading && <p className="text-[10px] text-[#90999e]">در حال بررسی سفارش‌های ذخیره‌شده در این مرورگر...</p>}

            {orders.length > 0 && (
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-black">تاریخچه سفارش‌ها</h2>
                  <span className="text-[10px] text-[#92999e]">حداکثر ۵۰ سفارش اخیر</span>
                </div>
                {orders.map((order) => (
                  <Link key={order.order_id} href={"/order/" + order.order_id} className="block rounded-2xl border border-[#eee8df] p-4 transition hover:border-[#edb08e] hover:bg-[#fffdfa]">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-black">{order.restaurant_name}</p>
                        <p className="mt-1 text-[10px] text-[#91999d]">سفارش #{new Intl.NumberFormat("fa-IR").format(order.order_number)} · {order.table_label}</p>
                      </div>
                      <span className="rounded-full bg-[#fbf3eb] px-3 py-1.5 text-[10px] font-bold text-[#a8613e]">{statusLabels[order.status]}</span>
                    </div>
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#f0ece6] pt-3">
                      <span className="text-[10px] text-[#8b9499]">{dateLabel(order.created_at)}</span>
                      <strong className="text-xs">{toman(order.total_toman)}</strong>
                    </div>
                    <p className="mt-2 text-[10px] font-bold text-[#c46a3c]">مشاهده رسید و پیگیری ←</p>
                  </Link>
                ))}
              </section>
            )}

            <p className="border-t border-[#eee8df] pt-4 text-[10px] leading-6 text-[#9aa1a4]">
              کد یک‌بارمصرف فقط برای بازیابی سفارش استفاده می‌شود و حساب دائمی مشتری ایجاد نمی‌کند. پس از بازیابی، کدهای پیگیری قبلی لغو می‌شوند و دسترسی جدید در همین مرورگر ذخیره می‌شود.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
