import Link from "next/link";
import { requireFoodlyOwner } from "@/lib/subscriptions/owner";

export const dynamic = "force-dynamic";

type SearchParams = { from?: string; to?: string };
type PeriodTotals = {
  gross_received_toman: string;
  completed_refunds_toman: string;
  net_cash_flow_toman: string;
  successful_payment_count: number;
  repeat_payment_count: number;
  failed_payment_count: number;
};
type DailyRow = {
  date: string;
  gross_toman: string;
  refunds_toman: string;
};
type PlanRow = {
  duration_months: number;
  title: string;
  payment_count: number;
  gross_toman: string;
};
type FinancialReport = PeriodTotals & {
  failed_payment_amount_toman: string;
  pending_refund_count: number;
  pending_refund_amount_toman: string;
  approved_refund_count: number;
  approved_refund_amount_toman: string;
  previous: PeriodTotals;
  daily: DailyRow[];
  plan_breakdown: PlanRow[];
};

function dateInTehran(value = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(value);
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function addDays(value: string, days: number): string {
  const date = new Date(`${value}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function isDateOnly(value: string | undefined): value is string {
  if (!value || !/^\\d{4}-\\d{2}-\\d{2}$/.test(value)) return false;
  const parsed = Date.parse(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed) && new Date(parsed).toISOString().slice(0, 10) === value;
}

function tehranMidnight(value: string): string {
  return new Date(`${value}T00:00:00+03:30`).toISOString();
}

function dayCount(from: string, to: string): number {
  return Math.floor((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000) + 1;
}

function money(value: string | null | undefined): string {
  if (value === null || value === undefined) return "—";
  try {
    return `${new Intl.NumberFormat("fa-IR").format(BigInt(value))} تومان`;
  } catch {
    return "—";
  }
}

function count(value: number | null | undefined): string {
  return value === null || value === undefined ? "—" : new Intl.NumberFormat("fa-IR").format(value);
}

function dateLabel(value: string): string {
  return new Intl.DateTimeFormat("fa-IR", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${value}T12:00:00Z`));
}

function changeText(current: string, previous: string): string {
  try {
    const nowValue = BigInt(current);
    const previousValue = BigInt(previous);
    if (previousValue === BigInt(0)) return nowValue === BigInt(0) ? "بدون تغییر نسبت به دورهٔ قبل" : "دورهٔ قبل صفر بوده است";
    const tenths = ((nowValue - previousValue) * BigInt(1000)) / previousValue;
    const sign = tenths > BigInt(0) ? "+" : "";
    const absolute = tenths < BigInt(0) ? -tenths : tenths;
    return `${sign}${tenths < BigInt(0) ? "-" : ""}${absolute / BigInt(10)}.${absolute % BigInt(10)}٪ نسبت به دورهٔ قبل`;
  } catch {
    return "مقایسه در دسترس نیست";
  }
}

function MetricCard({
  title,
  value,
  detail,
  tone = "light",
}: {
  title: string;
  value: string;
  detail: string;
  tone?: "light" | "dark" | "orange";
}) {
  const tones = {
    light: "border-[#e8e1d7] bg-white text-[#202a32]",
    dark: "border-[#202a32] bg-[#202a32] text-white",
    orange: "border-[#f0d7c7] bg-[#fff2e9] text-[#8f4527]",
  };
  return (
    <article className={`rounded-2xl border p-5 sm:p-6 ${tones[tone]}`}>
      <p className="text-xs font-bold opacity-70">{title}</p>
      <p className="mt-5 break-words text-xl font-black tabular-nums sm:text-2xl">{value}</p>
      <p className="mt-2 text-[11px] leading-6 opacity-65">{detail}</p>
    </article>
  );
}

export default async function OwnerFinancePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const { admin, profile } = await requireFoodlyOwner();

  const today = dateInTehran();
  const defaultFrom = addDays(today, -29);
  const from = isDateOnly(params.from) ? params.from : defaultFrom;
  const to = isDateOnly(params.to) ? params.to : today;
  const invalidInput =
    (params.from !== undefined && !isDateOnly(params.from)) ||
    (params.to !== undefined && !isDateOnly(params.to)) ||
    from > to ||
    to > today ||
    dayCount(from, to) > 366;

  let report: FinancialReport | null = null;
  let reportError = invalidInput;
  if (!invalidInput) {
    const { data, error } = await admin.rpc("foodly_owner_financial_report", {
      p_from: tehranMidnight(from),
      p_to: tehranMidnight(addDays(to, 1)),
    });
    if (error || !data || typeof data !== "object") {
      reportError = true;
    } else {
      report = data as unknown as FinancialReport;
    }
  }

  const daily = report?.daily ?? [];
  const maxBarValue = daily.reduce((max, row) => {
    const gross = BigInt(row.gross_toman || "0");
    const refunds = BigInt(row.refunds_toman || "0");
    return gross > max ? (gross > refunds ? gross : refunds) : refunds > max ? refunds : max;
  }, BigInt(1));
  const barHeight = (value: string) => {
    const amount = BigInt(value || "0");
    if (amount === BigInt(0)) return 0;
    const percent = Number((amount * BigInt(10000)) / maxBarValue) / 100;
    return Math.max(2, percent);
  };

  return (
    <main dir="rtl" className="min-h-screen bg-[#f5f2ec] px-4 py-6 text-[#202a32] sm:px-7 sm:py-9">
      <div className="mx-auto max-w-[1320px]">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link href="/" className="text-2xl font-black tracking-tight">foodly<span className="text-[#ef783d]">.</span></Link>
            <p className="mt-1 text-[11px] text-[#858d92]">گزارش مالی مرکزی · {profile.full_name ?? "مالک Foodly"}</p>
          </div>
          <nav aria-label="دسترسی سریع" className="flex flex-wrap gap-2">
            <Link href="/owner" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72]">داشبورد مرکزی</Link>
            <Link href="/owner/restaurants" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72]">کسب‌وکارها</Link>
            <Link href="/owner/subscriptions" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72]">اشتراک‌ها و پرداخت‌ها</Link>
            <Link href="/owner/reviews" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72]">گزارش‌ها</Link>
            <Link href="/owner/messages" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72]">مرکز پیامک‌ها</Link>
            <Link href="/owner/announcements" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72]">اطلاعیه‌ها</Link>
          <Link href="/owner/finance" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72] transition hover:border-[#edb18f]">گزارش مالی</Link>
          </nav>
        </header>

        <section className="relative mt-8 overflow-hidden rounded-[28px] bg-[#202a32] p-6 text-white sm:p-9">
          <div aria-hidden="true" className="pointer-events-none absolute -left-12 -top-20 h-64 w-64 rounded-full border border-white/10" />
          <div aria-hidden="true" className="pointer-events-none absolute -left-2 -top-10 h-44 w-44 rounded-full border border-white/10" />
          <div className="relative max-w-3xl">
            <p className="text-[10px] font-bold tracking-[0.24em] text-[#f3a174]">FOODLY / FINANCIAL OVERVIEW</p>
            <h1 className="mt-4 text-2xl font-black leading-relaxed sm:text-4xl">گزارش درآمد و جریان مالی</h1>
            <p className="mt-3 max-w-2xl text-xs leading-7 text-white/65 sm:text-sm">
              تراکنش‌های تأییدشده، بازپرداخت‌های تکمیل‌شده و مقایسهٔ بازه‌های زمانی را از یک نمای تجمیعی بررسی کنید.
            </p>
          </div>
        </section>

        <section className="mt-6 rounded-2xl border border-[#e8e1d7] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-sm font-black">بازهٔ گزارش</h2>
              <p className="mt-1 text-[11px] leading-6 text-[#7b858c]">تاریخ‌ها بر اساس نیمه‌شب منطقهٔ زمانی تهران محاسبه می‌شوند؛ حداکثر بازه ۳۶۶ روز است.</p>
            </div>
            <form method="get" className="flex flex-wrap items-end gap-3">
              <label className="block text-xs font-semibold text-[#5b666e]">
                از تاریخ
                <input name="from" type="date" required max={today} defaultValue={from} className="mt-2 min-h-11 rounded-lg border border-[#e7e0d7] bg-white px-3 text-sm" />
              </label>
              <label className="block text-xs font-semibold text-[#5b666e]">
                تا تاریخ
                <input name="to" type="date" required max={today} defaultValue={to} className="mt-2 min-h-11 rounded-lg border border-[#e7e0d7] bg-white px-3 text-sm" />
              </label>
              <button type="submit" className="min-h-11 rounded-lg bg-[#ef783d] px-5 text-xs font-black text-white transition hover:bg-[#dc6b34]">اعمال بازه</button>
            </form>
          </div>
          {invalidInput && (
            <p role="alert" className="mt-4 rounded-xl border border-[#efd0c1] bg-[#fff7f2] px-4 py-3 text-xs leading-6 text-[#a24d2c]">
              بازهٔ انتخابی معتبر نیست. تاریخ‌ها را بررسی کنید؛ بازه نباید آینده یا بیشتر از ۳۶۶ روز باشد.
            </p>
          )}
          {reportError && !invalidInput && (
            <p role="alert" className="mt-4 rounded-xl border border-[#efd0c1] bg-[#fff7f2] px-4 py-3 text-xs leading-6 text-[#a24d2c]">
              دریافت گزارش مالی ناموفق بود. مقدارهای «—» به معنی خطای دریافت است، نه صفر.
            </p>
          )}
        </section>

        <section className="mt-6">
          <div className="mb-4">
            <h2 className="text-lg font-black">خلاصهٔ مالی بازه</h2>
            <p className="mt-1 text-[11px] text-[#879097]">از {dateLabel(from)} تا {dateLabel(to)} · مقایسه با بازهٔ قبلی با طول برابر</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <MetricCard
              title="مبلغ پرداخت‌های تأییدشده"
              value={report ? money(report.gross_received_toman) : "—"}
              detail={report ? changeText(report.gross_received_toman, report.previous.gross_received_toman) : "داده دریافت نشد"}
              tone="dark"
            />
            <MetricCard
              title="بازپرداخت‌های تکمیل‌شده"
              value={report ? money(report.completed_refunds_toman) : "—"}
              detail={report ? `دورهٔ قبل: ${money(report.previous.completed_refunds_toman)}` : "داده دریافت نشد"}
              tone="orange"
            />
            <MetricCard
              title="خالص پس از بازپرداخت"
              value={report ? money(report.net_cash_flow_toman) : "—"}
              detail={report ? changeText(report.net_cash_flow_toman, report.previous.net_cash_flow_toman) : "داده دریافت نشد"}
            />
          </div>
        </section>

        <section className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <MetricCard
            title="پرداخت‌های موفق"
            value={report ? count(report.successful_payment_count) : "—"}
            detail={report ? `دورهٔ قبل: ${count(report.previous.successful_payment_count)}` : "داده دریافت نشد"}
          />
          <MetricCard
            title="پرداخت‌های تمدیدی یا تکراری"
            value={report ? count(report.repeat_payment_count) : "—"}
            detail="پرداخت موفق دوم و بعدی برای یک حساب"
          />
          <MetricCard
            title="پرداخت‌های ناموفق"
            value={report ? count(report.failed_payment_count) : "—"}
            detail={report ? money(report.failed_payment_amount_toman) + " مبلغ تلاش‌های ناموفق" : "داده دریافت نشد"}
          />
        </section>

        <section className="mt-6 grid gap-3 md:grid-cols-2">
          <article className="rounded-2xl border border-[#e8e1d7] bg-white p-5 sm:p-6">
            <h2 className="text-sm font-black">بازپرداخت‌های در انتظار بررسی</h2>
            <p className="mt-4 text-2xl font-black tabular-nums">{report ? count(report.pending_refund_count) : "—"}</p>
            <p className="mt-1 text-xs text-[#77828a]">{report ? money(report.pending_refund_amount_toman) : "—"}</p>
          </article>
          <article className="rounded-2xl border border-[#e8e1d7] bg-white p-5 sm:p-6">
            <h2 className="text-sm font-black">بازپرداخت‌های تأییدشده و در انتظار اجرا</h2>
            <p className="mt-4 text-2xl font-black tabular-nums">{report ? count(report.approved_refund_count) : "—"}</p>
            <p className="mt-1 text-xs text-[#77828a]">{report ? money(report.approved_refund_amount_toman) : "—"}</p>
          </article>
        </section>

        <section className="mt-6 rounded-2xl border border-[#e8e1d7] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-black">روند روزانه</h2>
              <p className="mt-1 text-[11px] text-[#7b858c]">مبلغ ناخالص تأییدشده در برابر بازپرداخت تکمیل‌شده</p>
            </div>
            <div className="flex flex-wrap gap-4 text-[11px] text-[#657078]">
              <span className="flex items-center gap-2"><i className="size-2.5 rounded-full bg-[#ef783d]" />پرداخت تأییدشده</span>
              <span className="flex items-center gap-2"><i className="size-2.5 rounded-full bg-[#263d4c]" />بازپرداخت تکمیل‌شده</span>
            </div>
          </div>
          {report && daily.length > 0 ? (
            <div className="mt-5 overflow-x-auto pb-2">
              <div className="flex min-w-max items-end gap-2" style={{ width: `${daily.length * 38}px` }}>
                {daily.map((day) => (
                  <div key={day.date} title={`${dateLabel(day.date)} · پرداخت: ${money(day.gross_toman)} · بازپرداخت: ${money(day.refunds_toman)}`} className="flex w-7 flex-col items-center gap-2">
                    <div className="flex h-36 w-full items-end justify-center gap-1">
                      <div className="w-2.5 rounded-t bg-[#ef783d]" style={{ height: `${barHeight(day.gross_toman)}%` }} />
                      <div className="w-2.5 rounded-t bg-[#263d4c]" style={{ height: `${barHeight(day.refunds_toman)}%` }} />
                    </div>
                    <span className="text-[9px] text-[#899198]">{dateLabel(day.date)}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="mt-5 rounded-xl bg-[#faf8f4] p-4 text-xs text-[#78838a]">{report ? "در این بازه داده‌ای برای نمودار وجود ندارد." : "نمودار به دلیل خطای دریافت در دسترس نیست."}</p>
          )}
        </section>

        <section className="mt-6 rounded-2xl border border-[#e8e1d7] bg-white p-5 sm:p-6">
          <h2 className="text-sm font-black">درآمد به تفکیک دورهٔ اشتراک</h2>
          {report && report.plan_breakdown.length > 0 ? (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[440px] text-right text-xs">
                <thead className="border-b border-[#eee8df] text-[#7b858c]">
                  <tr><th className="py-3 font-semibold">دوره</th><th className="py-3 font-semibold">تعداد پرداخت موفق</th><th className="py-3 font-semibold">مبلغ ثبت‌شده</th></tr>
                </thead>
                <tbody>
                  {report.plan_breakdown.map((row) => (
                    <tr key={row.duration_months} className="border-b border-[#f1ece5] last:border-0">
                      <td className="py-3 font-bold">{row.title}</td>
                      <td className="py-3 tabular-nums">{count(row.payment_count)}</td>
                      <td className="py-3 font-bold tabular-nums">{money(row.gross_toman)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mt-4 text-xs text-[#7b858c]">{report ? "در این بازه پرداخت موفقی ثبت نشده است." : "گزارش تفکیکی در دسترس نیست."}</p>
          )}
        </section>

        <section className="mt-6 rounded-2xl border border-[#efd8c8] bg-[#fff8f3] p-5 sm:p-6">
          <h2 className="text-sm font-black text-[#8f4527]">محدودیت تفسیر ارقام</h2>
          <p className="mt-2 text-xs leading-7 text-[#785e50]">
            «مبلغ پرداخت‌های تأییدشده» بر پایهٔ پاسخ تأیید موفق درگاه و مبلغ تومانی ذخیره‌شده در Foodly است.
            وضعیت واریز نهایی وجه به حساب بانکی یا تسویهٔ درگاه در سامانه ثبت نمی‌شود؛ بنابراین این صفحه مبلغ تسویه‌شدهٔ بانکی را ادعا نمی‌کند.
            خالص این گزارش فقط مبلغ تأییدشده منهای بازپرداختی است که تکمیل آن در Foodly ثبت شده است.
          </p>
          <p className="mt-2 text-xs leading-7 text-[#785e50]">
            دفتر رویداد وضعیت پرداخت از زمان نصب این مرحله فعال است. برای پرداخت‌های قدیمی فقط وضعیت فعلیِ باقی‌مانده قابل بازسازی است؛
            تلاش‌های ناموفقی که پیش‌تر توسط پاک‌سازی ۳۰روزه حذف شده‌اند، در گزارش تاریخی قابل بازیابی نیستند.
          </p>
        </section>

        <footer className="mt-8 border-t border-[#e6dfd5] pt-4 text-[10px] leading-6 text-[#92999d]">
          گزارش فقط‌خواندنی، تجمیعی و محدود به مالک Foodly با نشست تأییدشده و MFA سطح AAL2 است؛ هیچ شناسه یا اطلاعات تماس پرداخت‌کننده در خروجی گزارش برگردانده نمی‌شود.
        </footer>
      </div>
    </main>
  );
}
