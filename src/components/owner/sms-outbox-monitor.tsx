"use client";

import { useMemo, useState } from "react";

type EventType =
  | "order_confirmed"
  | "order_ready"
  | "subscription_three_days"
  | "subscription_one_hour";
type Status = "pending" | "processing" | "sent" | "failed" | "cancelled" | "suppressed";
type SmsRow = {
  id: string;
  event_type: EventType;
  event_key: string;
  payload: Record<string, unknown>;
  scheduled_for: string;
  available_at: string;
  status: Status;
  attempts: number;
  max_attempts: number;
  last_error_code: string | null;
  provider_message_id: string | null;
  sent_at: string | null;
  created_at: string;
  order_id: string | null;
  subscription_id: string | null;
};

const eventLabels: Record<EventType, string> = {
  order_confirmed: "تأیید سفارش",
  order_ready: "آماده‌شدن سفارش",
  subscription_three_days: "یادآوری تمدید · سه روز مانده",
  subscription_one_hour: "یادآوری تمدید · یک ساعت مانده",
};

const eventDescriptions: Record<EventType, string> = {
  order_confirmed: "پیام اطلاع‌رسانی به مشتری پس از تأیید صندوق",
  order_ready: "پیام به مشتری پس از آماده‌شدن تمام اقلام",
  subscription_three_days: "یادآوری مالک رستوران سه روز پیش از پایان اشتراک",
  subscription_one_hour: "یادآوری مالک رستوران یک ساعت پیش از پایان اشتراک",
};

const statusLabels: Record<Status, string> = {
  pending: "در صف ارسال",
  processing: "در حال پردازش",
  sent: "پذیرفته‌شده توسط ارائه‌دهنده",
  failed: "ناموفق",
  cancelled: "لغوشده",
  suppressed: "متوقف تا تأیید شماره",
};

const statusClasses: Record<Status, string> = {
  pending: "border-[#ead4bd] bg-[#fff8ef] text-[#98602e]",
  processing: "border-[#cbd9e2] bg-[#f0f6fa] text-[#486a82]",
  sent: "border-[#cfe3d3] bg-[#f1f8f2] text-[#426d4b]",
  failed: "border-[#efc9c1] bg-[#fff3f0] text-[#a54c3c]",
  cancelled: "border-[#e5e3df] bg-[#f7f6f4] text-[#737b80]",
  suppressed: "border-[#e7d8c6] bg-[#faf5ed] text-[#8d6943]",
};

const errorLabels: Record<string, string> = {
  recipient_phone_unverified: "شمارهٔ گیرنده هنوز تأیید نشده است.",
  order_no_longer_active: "سفارش رد یا لغو شده است.",
  subscription_schedule_changed: "زمان‌بندی اشتراک تغییر کرده است.",
  worker_lease_expired: "مهلت پردازش قبلی پایان یافته است.",
  provider_timeout: "پاسخ ارائه‌دهنده در زمان مقرر نرسید.",
  provider_error: "ارائه‌دهنده خطای نامشخص برگرداند.",
};

const dateTime = (value: string | null) => value
  ? new Intl.DateTimeFormat("fa-IR", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Tehran",
    }).format(new Date(value))
  : "—";

const dateOnly = (value: unknown) => typeof value === "string"
  ? new Intl.DateTimeFormat("fa-IR", {
      dateStyle: "medium",
      timeZone: "Asia/Tehran",
    }).format(new Date(value))
  : null;

function eventContext(row: SmsRow) {
  const orderNumber = row.payload.order_number;
  const restaurantName = row.payload.restaurant_name;
  const expiry = dateOnly(row.payload.subscription_expires_at);
  if (typeof orderNumber === "number" || typeof orderNumber === "string") {
    return [
      typeof restaurantName === "string" ? restaurantName : null,
      "سفارش شمارهٔ " + new Intl.NumberFormat("fa-IR").format(Number(orderNumber)),
    ].filter(Boolean).join(" · ");
  }
  return [
    typeof restaurantName === "string" ? restaurantName : null,
    expiry ? "پایان اشتراک: " + expiry : null,
  ].filter(Boolean).join(" · ") || "رویداد سیستمی";
}

export function SmsOutboxMonitor({
  rows,
  initialError = false,
}: {
  rows: SmsRow[];
  initialError?: boolean;
}) {
  const [statusFilter, setStatusFilter] = useState<"all" | Status>("all");
  const [query, setQuery] = useState("");

  const counts = useMemo(() => ({
    pending: rows.filter((row) => row.status === "pending").length,
    processing: rows.filter((row) => row.status === "processing").length,
    sent: rows.filter((row) => row.status === "sent").length,
    attention: rows.filter((row) => row.status === "failed" || row.status === "suppressed").length,
  }), [rows]);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("fa-IR");
    return rows.filter((row) => {
      if (statusFilter !== "all" && row.status !== statusFilter) return false;
      if (!normalized) return true;
      const searchable = [
        row.id,
        row.event_key,
        row.provider_message_id ?? "",
        eventLabels[row.event_type],
        eventContext(row),
        row.last_error_code ?? "",
      ].join(" ").toLocaleLowerCase("fa-IR");
      return searchable.includes(normalized);
    });
  }, [rows, statusFilter, query]);

  return (
    <div className="mt-8 space-y-6">
      <section className="relative isolate overflow-hidden rounded-[1.8rem] bg-[#202a32] px-5 py-7 text-white shadow-[0_22px_60px_rgba(27,39,48,.15)] sm:px-8 sm:py-9">
        <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-20 -z-10 size-64 rounded-full border-[34px] border-white/[0.035]" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 left-[18%] -z-10 size-64 rounded-full bg-[#ef783d]/10 blur-3xl" />
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="max-w-2xl">
            <p className="text-[10px] font-black tracking-[.22em] text-[#ffb58f]">FOODLY · MESSAGE OPERATIONS</p>
            <h1 className="mt-3 text-2xl font-black sm:text-3xl">مرکز پیامک‌های سیستمی</h1>
            <p className="mt-3 max-w-xl text-xs leading-7 text-white/65 sm:text-sm">
              صف متمرکز پیام‌های سفارش و یادآوری اشتراک؛ هر رویداد با کلید یکتا، سابقهٔ تلاش و وضعیت پردازش نگهداری می‌شود.
            </p>
          </div>
          <div className="rounded-2xl border border-[#f2b18c]/25 bg-[#f0783c]/10 px-4 py-3">
            <span className="block text-[9px] font-bold text-white/55">وضعیت ارسال واقعی</span>
            <strong className="mt-1 block text-sm font-black text-[#ffc19c]">فعلاً غیرفعال</strong>
          </div>
        </div>
        <div className="mt-7 flex flex-wrap gap-2 text-[10px] font-bold text-white/60">
          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-2">بدون ارسال خودکار</span>
          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-2">عدم نمایش شمارهٔ مشتری</span>
          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-2">OTP جدا از پیامک رویدادی</span>
        </div>
      </section>

      {initialError && (
        <div role="alert" className="rounded-2xl border border-[#efc9c1] bg-[#fff3f0] px-4 py-3 text-xs leading-6 text-[#a54c3c]">
          بخشی از اطلاعات صف دریافت نشد. صفحه را تازه‌سازی کنید؛ اطلاعاتی تغییر نکرده است.
        </div>
      )}

      <section className="rounded-2xl border border-[#eadfd2] bg-[#fff9f3] p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#f0783c]/10 text-lg text-[#bd6338]">i</span>
          <div>
            <h2 className="text-sm font-black text-[#553d2d]">صف آماده است؛ اتصال ارسال هنوز فعال نشده</h2>
            <p className="mt-1 text-xs leading-7 text-[#816c5d]">
              در این مرحله رویدادها و زمان‌بندی‌ها در پایگاه داده ثبت می‌شوند، اما worker ارسال و ارائه‌دهندهٔ مستقل پیامک هنوز متصل نیستند؛ بنابراین هیچ پیامکی ارسال نمی‌شود. قاصدک فقط برای OTP باقی می‌ماند.
            </p>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric label="در صف ارسال" value={counts.pending} hint="منتظر worker" />
        <Metric label="در حال پردازش" value={counts.processing} hint="دارای قفل موقت" />
        <Metric label="پذیرفته‌شده" value={counts.sent} hint="تأیید پذیرش ارائه‌دهنده" />
        <Metric label="نیازمند توجه" value={counts.attention} hint="ناموفق یا شمارهٔ تأییدنشده" />
      </section>

      <section className="overflow-hidden rounded-[1.5rem] border border-[#e9e3da] bg-white shadow-[0_12px_38px_rgba(70,50,35,.045)]">
        <div className="border-b border-[#eee8df] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-black text-[#26323a]">رخدادهای ثبت‌شده</h2>
              <p className="mt-1 text-[10px] text-[#899197]">آخرین {new Intl.NumberFormat("fa-IR").format(rows.length)} پیام ثبت‌شده</p>
            </div>
            <span className="rounded-full bg-[#f7f4ee] px-3 py-2 text-[10px] font-bold text-[#727d84]">
              {new Intl.NumberFormat("fa-IR").format(filtered.length)} مورد نمایش
            </span>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto]">
            <label className="relative block">
              <span className="sr-only">جست‌وجو در پیام‌ها</span>
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="جست‌وجو بر اساس رستوران، شماره سفارش یا شناسه..."
                className="min-h-11 w-full rounded-xl border border-[#e9e3da] bg-[#fcfbf9] px-4 text-xs text-[#26323a] outline-none transition focus:border-[#ed9b70]"
              />
            </label>
            <label className="block">
              <span className="sr-only">فیلتر وضعیت</span>
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value as "all" | Status)}
                className="min-h-11 w-full rounded-xl border border-[#e9e3da] bg-white px-3 text-xs font-bold text-[#59656c] outline-none focus:border-[#ed9b70] sm:min-w-48"
              >
                <option value="all">همهٔ وضعیت‌ها</option>
                <option value="pending">در صف ارسال</option>
                <option value="processing">در حال پردازش</option>
                <option value="sent">پذیرفته‌شده</option>
                <option value="failed">ناموفق</option>
                <option value="suppressed">متوقف تا تأیید شماره</option>
                <option value="cancelled">لغوشده</option>
              </select>
            </label>
          </div>
        </div>

        <div className="divide-y divide-[#f0ebe4]">
          {filtered.map((row) => (
            <article key={row.id} className="px-4 py-5 transition hover:bg-[#fdfbf8] sm:px-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="grid size-8 place-items-center rounded-xl bg-[#fff0e7] text-sm font-black text-[#c46a3b]">
                      {row.event_type.startsWith("order_") ? "س" : "ا"}
                    </span>
                    <h3 className="text-sm font-black text-[#28343b]">{eventLabels[row.event_type]}</h3>
                    <span className={"rounded-full border px-2.5 py-1 text-[9px] font-bold " + statusClasses[row.status]}>
                      {statusLabels[row.status]}
                    </span>
                  </div>
                  <p className="mt-2 text-[11px] font-semibold text-[#68747b]">{eventContext(row)}</p>
                  <p className="mt-1 text-[10px] leading-6 text-[#9aa1a4]">{eventDescriptions[row.event_type]}</p>
                </div>
                <span className="rounded-lg bg-[#f7f5f1] px-2.5 py-1.5 font-mono text-[9px] text-[#92999d]" dir="ltr">
                  {row.id.slice(0, 8)}
                </span>
              </div>

              <div className="mt-4 grid gap-3 rounded-xl bg-[#faf8f4] p-3 text-[10px] sm:grid-cols-3">
                <div>
                  <span className="block text-[#9aa1a4]">زمان برنامه‌ریزی‌شده</span>
                  <strong className="mt-1 block text-[#58656c]">{dateTime(row.scheduled_for)}</strong>
                </div>
                <div>
                  <span className="block text-[#9aa1a4]">آخرین زمان مجاز تلاش</span>
                  <strong className="mt-1 block text-[#58656c]">{dateTime(row.available_at)}</strong>
                </div>
                <div>
                  <span className="block text-[#9aa1a4]">تلاش انجام‌شده</span>
                  <strong className="mt-1 block text-[#58656c]">
                    {new Intl.NumberFormat("fa-IR").format(row.attempts)} از {new Intl.NumberFormat("fa-IR").format(row.max_attempts)}
                  </strong>
                </div>
              </div>

              {row.last_error_code && (
                <p className="mt-3 rounded-xl border border-[#eee2d5] bg-[#fcf8f2] px-3 py-2 text-[10px] leading-6 text-[#806b59]">
                  {errorLabels[row.last_error_code] ?? "کد خطا: " + row.last_error_code}
                </p>
              )}
              {row.provider_message_id && (
                <p className="mt-2 text-[9px] text-[#9aa1a4]" dir="ltr">Provider reference: {row.provider_message_id}</p>
              )}
              <p className="mt-3 text-[9px] text-[#a1a7aa]">
                ایجاد: {dateTime(row.created_at)}
                {row.sent_at ? " · ثبت پذیرش: " + dateTime(row.sent_at) : ""}
              </p>
            </article>
          ))}
          {filtered.length === 0 && (
            <div className="px-5 py-14 text-center">
              <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-[#f8f3ec] text-xl text-[#c18b67]">⌕</span>
              <h3 className="mt-4 text-sm font-black text-[#4b5961]">موردی پیدا نشد</h3>
              <p className="mt-2 text-xs text-[#939ca1]">فیلتر یا عبارت جست‌وجو را تغییر دهید.</p>
            </div>
          )}
        </div>
      </section>
      <p className="px-2 text-center text-[10px] leading-6 text-[#9aa1a4]">
        «پذیرفته‌شده» به معنی قبول درخواست توسط ارائه‌دهنده است و تحویل نهایی پیام به تلفن گیرنده را تضمین نمی‌کند. شماره‌های مشتری در این صفحه خوانده یا نمایش داده نمی‌شوند.
      </p>
    </div>
  );
}

function Metric({ label, value, hint }: { label: string; value: number; hint: string }) {
  return (
    <article className="rounded-2xl border border-[#e9e3da] bg-white p-4 shadow-[0_8px_24px_rgba(70,50,35,.035)] sm:p-5">
      <span className="block text-[10px] font-bold text-[#899197]">{label}</span>
      <strong className="mt-2 block text-2xl font-black tabular-nums text-[#26323a]">
        {new Intl.NumberFormat("fa-IR").format(value)}
      </strong>
      <span className="mt-1 block text-[9px] text-[#a1a7aa]">{hint}</span>
    </article>
  );
}
