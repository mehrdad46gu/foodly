"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

type RestaurantStatus =
  | "pending_subscription"
  | "active"
  | "suspended"
  | "deactivated"
  | "archived";

type SubscriptionStatus = "active" | "revoked" | "refunded";

export type RestaurantDirectoryRow = {
  id: string;
  name: string;
  slug: string;
  status: RestaurantStatus;
  created_at: string;
  owner_name: string | null;
  subscription_status: SubscriptionStatus | null;
  subscription_expires_at: string | null;
};

const statusLabels: Record<RestaurantStatus, string> = {
  pending_subscription: "در انتظار اشتراک",
  active: "فعال",
  suspended: "تعلیق‌شده",
  deactivated: "غیرفعال",
  archived: "بایگانی‌شده",
};

const subscriptionLabels: Record<SubscriptionStatus, string> = {
  active: "فعال",
  revoked: "لغوشده",
  refunded: "بازپرداخت‌شده",
};

function date(value: string | null) {
  if (!value) return "ثبت نشده";
  return new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "medium",
    timeZone: "Asia/Tehran",
  }).format(new Date(value));
}

function subscriptionLabel(row: RestaurantDirectoryRow) {
  if (!row.subscription_status) return "بدون اشتراک";
  if (row.subscription_status === "active" && row.subscription_expires_at) {
    return new Date(row.subscription_expires_at).getTime() <= Date.now()
      ? "منقضی‌شده"
      : subscriptionLabels.active;
  }
  return subscriptionLabels[row.subscription_status];
}

export function RestaurantDirectory({
  rows,
  totalCount,
  initialError = false,
}: {
  rows: RestaurantDirectoryRow[];
  totalCount: number;
  initialError?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | RestaurantStatus>("all");

  const filtered = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("fa-IR");
    return rows.filter((row) => {
      if (status !== "all" && row.status !== status) return false;
      if (!term) return true;
      return [row.name, row.slug, row.owner_name ?? "", row.id]
        .join(" ")
        .toLocaleLowerCase("fa-IR")
        .includes(term);
    });
  }, [rows, query, status]);

  const counts = useMemo(() => ({
    active: rows.filter((row) => row.status === "active").length,
    pending: rows.filter((row) => row.status === "pending_subscription").length,
    suspended: rows.filter((row) => row.status === "suspended").length,
  }), [rows]);

  return (
    <div className="mt-8 space-y-6">
      <section className="relative isolate overflow-hidden rounded-[1.8rem] bg-[#202a32] px-5 py-7 text-white shadow-[0_22px_60px_rgba(27,39,48,.15)] sm:px-8 sm:py-9">
        <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-20 -z-10 size-64 rounded-full border-[34px] border-white/[0.035]" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 left-[18%] -z-10 size-64 rounded-full bg-[#ef783d]/10 blur-3xl" />
        <p className="text-[10px] font-black tracking-[.22em] text-[#ffb58f]">FOODLY · BUSINESS DIRECTORY</p>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-5">
          <div className="max-w-2xl">
            <h1 className="text-2xl font-black sm:text-3xl">مرکز کسب‌وکارها</h1>
            <p className="mt-3 text-xs leading-7 text-white/65 sm:text-sm">
              فهرست کافه‌ها و رستوران‌های ثبت‌شده، وضعیت عملیاتی و خلاصهٔ اشتراک هر کسب‌وکار.
              این نسخه فقط برای مشاهده و بررسی است و هیچ وضعیت یا داده‌ای را تغییر نمی‌دهد.
            </p>
          </div>
          <div className="rounded-2xl border border-[#f2b18c]/25 bg-[#f0783c]/10 px-4 py-3">
            <span className="block text-[9px] font-bold text-white/55">کل کسب‌وکارهای ثبت‌شده</span>
            <strong className="mt-1 block text-2xl font-black tabular-nums">{new Intl.NumberFormat("fa-IR").format(totalCount)}</strong>
          </div>
        </div>
      </section>

      {initialError && (
        <div role="alert" className="rounded-2xl border border-[#efc9c1] bg-[#fff3f0] px-4 py-3 text-xs leading-6 text-[#a54c3c]">
          بخشی از اطلاعات دریافت نشد. دادهٔ ناقص به‌عنوان وضعیت قطعی نمایش داده نمی‌شود؛ صفحه را تازه‌سازی کنید.
        </div>
      )}

      <section className="grid grid-cols-3 gap-3">
        <Metric label="فعال" value={counts.active} />
        <Metric label="در انتظار اشتراک" value={counts.pending} />
        <Metric label="تعلیق‌شده" value={counts.suspended} />
      </section>

      <section className="rounded-[1.5rem] border border-[#e9e3da] bg-white p-4 shadow-[0_12px_38px_rgba(70,50,35,.045)] sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-black text-[#26323a]">فهرست رستوران‌ها و کافه‌ها</h2>
            <p className="mt-1 text-[10px] text-[#899197]">
              نمایش {new Intl.NumberFormat("fa-IR").format(filtered.length)} مورد از {new Intl.NumberFormat("fa-IR").format(rows.length)} مورد دریافت‌شده
            </p>
          </div>
          <span className="rounded-full bg-[#f7f4ee] px-3 py-2 text-[10px] font-bold text-[#727d84]">نمای فقط‌خواندنی</span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto]">
          <label className="block">
            <span className="sr-only">جست‌وجوی کسب‌وکار</span>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="جست‌وجو بر اساس نام، شناسه یا نشانی..."
              className="min-h-11 w-full rounded-xl border border-[#e9e3da] bg-[#fcfbf9] px-4 text-xs text-[#26323a] outline-none transition focus:border-[#ed9b70]"
            />
          </label>
          <label className="block">
            <span className="sr-only">فیلتر وضعیت کسب‌وکار</span>
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value as "all" | RestaurantStatus)}
              className="min-h-11 w-full rounded-xl border border-[#e9e3da] bg-white px-3 text-xs font-bold text-[#59656c] outline-none focus:border-[#ed9b70] sm:min-w-52"
            >
              <option value="all">همهٔ وضعیت‌ها</option>
              <option value="active">فعال</option>
              <option value="pending_subscription">در انتظار اشتراک</option>
              <option value="suspended">تعلیق‌شده</option>
              <option value="deactivated">غیرفعال</option>
              <option value="archived">بایگانی‌شده</option>
            </select>
          </label>
        </div>

        <div className="mt-4 space-y-3">
          {filtered.map((row) => (
            <article key={row.id} className="rounded-2xl border border-[#eee8df] p-4 transition hover:border-[#edc0a7] sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="break-words text-sm font-black text-[#28343b]">{row.name}</h3>
                  <p className="mt-1 break-all text-[10px] text-[#899197]" dir="ltr">/{row.slug}</p>
                  <p className="mt-2 text-[11px] text-[#68747b]">مدیر: {row.owner_name || "نام ثبت نشده"}</p>
                </div>
                <span className="rounded-full border border-[#e7d8c6] bg-[#faf5ed] px-3 py-1.5 text-[10px] font-bold text-[#8d6943]">
                  {statusLabels[row.status]}
                </span>
              </div>

              <div className="mt-4 grid gap-3 rounded-xl bg-[#faf8f4] p-3 text-[10px] sm:grid-cols-3">
                <div>
                  <span className="block text-[#9aa1a4]">وضعیت اشتراک</span>
                  <strong className="mt-1 block text-[#58656c]">{subscriptionLabel(row)}</strong>
                </div>
                <div>
                  <span className="block text-[#9aa1a4]">پایان اشتراک</span>
                  <strong className="mt-1 block text-[#58656c]">{date(row.subscription_expires_at)}</strong>
                </div>
                <div>
                  <span className="block text-[#9aa1a4]">تاریخ ثبت کسب‌وکار</span>
                  <strong className="mt-1 block text-[#58656c]">{date(row.created_at)}</strong>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <p className="break-all font-mono text-[9px] text-[#a1a7aa]" dir="ltr">ID: {row.id}</p>
                <Link
                  href={`/owner/restaurants/${row.id}`}
                  className="inline-flex min-h-10 items-center rounded-xl bg-[#202a32] px-4 text-[11px] font-bold text-white transition hover:bg-[#34434d]"
                >
                  مشاهدهٔ جزئیات رستوران
                </Link>
              </div>
            </article>
          ))}

          {filtered.length === 0 && (
            <div className="rounded-xl bg-[#faf8f4] px-5 py-12 text-center">
              <h3 className="text-sm font-black text-[#4b5961]">کسب‌وکاری پیدا نشد</h3>
              <p className="mt-2 text-xs text-[#939ca1]">عبارت جست‌وجو یا فیلتر وضعیت را تغییر دهید.</p>
            </div>
          )}
        </div>

        {totalCount > rows.length && (
          <p className="mt-4 rounded-xl border border-[#eee2d5] bg-[#fcf8f2] px-3 py-3 text-[10px] leading-6 text-[#806b59]">
            برای حفظ سرعت صفحه، فقط ۳۰۰ کسب‌وکار اخیر دریافت شده‌اند. تعداد کل در بالا جداگانه محاسبه شده است؛ صفحه‌بندی سروری در ادامهٔ همین بخش افزوده خواهد شد.
          </p>
        )}
      </section>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <article className="rounded-2xl border border-[#e9e3da] bg-white p-3 shadow-[0_8px_24px_rgba(70,50,35,.035)] sm:p-5">
      <span className="block text-[10px] font-bold text-[#899197]">{label}</span>
      <strong className="mt-2 block text-xl font-black tabular-nums text-[#26323a] sm:text-2xl">
        {new Intl.NumberFormat("fa-IR").format(value)}
      </strong>
    </article>
  );
}
