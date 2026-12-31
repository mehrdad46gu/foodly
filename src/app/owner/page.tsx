import Link from "next/link";
import { requireFoodlyOwner } from "@/lib/subscriptions/owner";

export const dynamic = "force-dynamic";

type Metric = {
  label: string;
  value: number | null;
  hint: string;
  href: string;
  tone: "dark" | "orange" | "neutral";
};

function number(value: number | null) {
  return value === null ? "—" : new Intl.NumberFormat("fa-IR").format(value);
}

function MetricCard({ metric }: { metric: Metric }) {
  const tones = {
    dark: "bg-[#202a32] text-white border-[#202a32]",
    orange: "bg-[#fff2e9] text-[#9c4c28] border-[#f1d8c8]",
    neutral: "bg-white text-[#26323a] border-[#e9e3da]",
  };

  return (
    <Link href={metric.href} className={`group rounded-2xl border p-5 transition hover:-translate-y-0.5 hover:shadow-lg ${tones[metric.tone]}`}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-bold opacity-75">{metric.label}</p>
        <span aria-hidden="true" className="text-lg opacity-50 transition group-hover:-translate-x-1">↙</span>
      </div>
      <p className="mt-5 text-3xl font-black tabular-nums">{number(metric.value)}</p>
      <p className="mt-2 text-[11px] leading-6 opacity-65">{metric.hint}</p>
    </Link>
  );
}

export default async function FoodlyOwnerDashboard() {
  const { admin, profile } = await requireFoodlyOwner();

  const results = await Promise.all([
    admin.from("restaurants").select("id", { count: "exact", head: true }),
    admin.from("subscriptions").select("id", { count: "exact", head: true }).eq("status", "active"),
    admin.from("subscription_payments").select("id", { count: "exact", head: true }),
    admin.from("subscription_refund_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
    admin.from("customer_food_review_reports").select("id", { count: "exact", head: true }).in("case_status", ["pending", "in_review"]),
    admin.from("sms_outbox").select("id", { count: "exact", head: true }).in("status", ["pending", "failed"]),
  ]);

  const failed = results.some((result) => Boolean(result.error));
  const counts = results.map((result) => result.error ? null : result.count ?? 0);

  const metrics: Metric[] = [
    { label: "کسب‌وکارهای ثبت‌شده", value: counts[0], hint: "تعداد کل رستوران‌ها و کافه‌های ثبت‌شده", href: "/owner/restaurants", tone: "dark" },
    { label: "اشتراک‌های فعال", value: counts[1], hint: "اشتراک‌هایی که اکنون وضعیت فعال دارند", href: "/owner/subscriptions", tone: "orange" },
    { label: "تراکنش‌های ثبت‌شده", value: counts[2], hint: "تعداد کل رکوردهای پرداخت؛ نه فقط پرداخت موفق", href: "/owner/subscriptions", tone: "neutral" },
    { label: "بازپرداخت‌های در انتظار", value: counts[3], hint: "درخواست‌هایی که هنوز بررسی نهایی نشده‌اند", href: "/owner/subscriptions", tone: "neutral" },
    { label: "گزارش‌های باز نظر", value: counts[4], hint: "پرونده‌های در انتظار یا در حال بررسی", href: "/owner/reviews", tone: "orange" },
    { label: "پیامک‌های نیازمند رسیدگی", value: counts[5], hint: "پیامک‌های در صف یا ناموفق؛ ارسال واقعی ممکن است غیرفعال باشد", href: "/owner/messages", tone: "neutral" },
  ];

  return (
    <main className="min-h-screen bg-[#f5f2ec] px-4 py-6 text-[#202a32] sm:px-7 sm:py-9">
      <div className="mx-auto max-w-[1320px]">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link href="/" className="text-2xl font-black tracking-tight">foodly<span className="text-[#ef783d]">.</span></Link>
            <p className="mt-1 text-[11px] text-[#858d92]">داشبورد مالک مرکزی · {profile.full_name ?? "مالک Foodly"}</p>
          </div>
          <nav aria-label="دسترسی سریع" className="flex flex-wrap gap-2">
            <Link href="/owner/restaurants" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72] transition hover:border-[#edb18f]">کسب‌وکارها</Link>
            <Link href="/owner/subscriptions" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72] transition hover:border-[#edb18f]">اشتراک‌ها و پرداخت‌ها</Link>
            <Link href="/owner/reviews" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72] transition hover:border-[#edb18f]">رسیدگی به گزارش‌ها</Link>
            <Link href="/owner/messages" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72] transition hover:border-[#edb18f]">مرکز پیامک‌ها</Link>
                      <Link href="/owner/announcements" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72] transition hover:border-[#edb18f]">اطلاعیه‌های رسمی</Link>
          </nav>
        </header>

        <section className="relative mt-8 overflow-hidden rounded-[28px] bg-[#202a32] p-6 text-white sm:p-9">
          <div aria-hidden="true" className="pointer-events-none absolute -left-12 -top-20 h-64 w-64 rounded-full border border-white/10" />
          <div aria-hidden="true" className="pointer-events-none absolute -left-2 -top-10 h-44 w-44 rounded-full border border-white/10" />
          <div className="relative max-w-2xl">
            <p className="text-[10px] font-bold tracking-[0.24em] text-[#f3a174]">FOODLY / CENTRAL CONTROL</p>
            <h1 className="mt-4 text-2xl font-black leading-relaxed sm:text-4xl">نمای کلی سامانه</h1>
            <p className="mt-3 max-w-xl text-xs leading-7 text-white/65 sm:text-sm">
              وضعیت کلی کسب‌وکارها، اشتراک‌ها و کارهای نیازمند رسیدگی را از یک نقطه دنبال کنید.
              این صفحه فقط خلاصهٔ عملیاتی است؛ جزئیات هر بخش در میزکار اختصاصی آن قرار دارد.
            </p>
          </div>
          <div className="relative mt-7 flex flex-wrap gap-2">
            <Link href="/owner/subscriptions" className="rounded-xl bg-[#ef783d] px-4 py-3 text-xs font-black text-white transition hover:bg-[#dc6b34]">مدیریت اشتراک‌ها</Link>
            <Link href="/owner/reviews" className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-xs font-bold text-white transition hover:bg-white/10">بررسی گزارش‌ها</Link>
          </div>
        </section>

        {failed && (
          <div role="alert" className="mt-5 rounded-2xl border border-[#efd0c1] bg-[#fff7f2] px-4 py-3 text-xs leading-6 text-[#a24d2c]">
            بخشی از آمار دریافت نشد. مقدار «—» به معنی خطای دریافت است، نه صفر. صفحه را تازه‌سازی کنید.
          </div>
        )}

        <section className="mt-7">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-black">شاخص‌های اصلی</h2>
              <p className="mt-1 text-[11px] text-[#879097]">آمار زنده از پایگاه داده · بدون نمایش اطلاعات شخصی مشتریان</p>
            </div>
            <span className="rounded-full border border-[#e7e0d7] bg-white px-3 py-1.5 text-[10px] font-bold text-[#727d84]">نمای مالک</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {metrics.map((metric) => <MetricCard key={metric.label} metric={metric} />)}
          </div>
        </section>

        <section className="mt-7 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          <Link href="/owner/restaurants" className="rounded-2xl border border-[#e9e3da] bg-white p-5 transition hover:border-[#edb18f]">
            <p className="text-xs font-black">کسب‌وکارهای ثبت‌شده</p>
            <p className="mt-2 text-[11px] leading-6 text-[#7b858c]">جست‌وجو و مشاهدهٔ وضعیت عملیاتی و اشتراک کافه‌ها و رستوران‌ها.</p>
            <span className="mt-4 inline-block text-[11px] font-black text-[#bd5b2e]">ورود به بخش ←</span>
          </Link>
          <Link href="/owner/subscriptions" className="rounded-2xl border border-[#e9e3da] bg-white p-5 transition hover:border-[#edb18f]">
            <p className="text-xs font-black">اشتراک و درآمد</p>
            <p className="mt-2 text-[11px] leading-6 text-[#7b858c]">قیمت دوره‌ها، کدهای تخفیف، پرداخت‌های نیازمند بررسی و درخواست‌های بازپرداخت.</p>
            <span className="mt-4 inline-block text-[11px] font-black text-[#bd5b2e]">ورود به بخش ←</span>
          </Link>
          <Link href="/owner/reviews" className="rounded-2xl border border-[#e9e3da] bg-white p-5 transition hover:border-[#edb18f]">
            <p className="text-xs font-black">پشتیبانی و نظرات</p>
            <p className="mt-2 text-[11px] leading-6 text-[#7b858c]">رسیدگی به گزارش‌ها، ثبت تصمیم مستند و مشاهدهٔ تاریخچهٔ ممیزی.</p>
            <span className="mt-4 inline-block text-[11px] font-black text-[#bd5b2e]">ورود به بخش ←</span>
          </Link>
          <Link href="/owner/messages" className="rounded-2xl border border-[#e9e3da] bg-white p-5 transition hover:border-[#edb18f]">
            <p className="text-xs font-black">عملیات پیامک</p>
            <p className="mt-2 text-[11px] leading-6 text-[#7b858c]">وضعیت صف رویدادی، تلاش‌ها و خطاهای امن؛ ارسال واقعی هنوز به ارائه‌دهنده و worker نیاز دارد.</p>
            <span className="mt-4 inline-block text-[11px] font-black text-[#bd5b2e]">ورود به بخش ←</span>
          </Link>
          <Link href="/owner/announcements" className="rounded-2xl border border-[#e9e3da] bg-white p-5 transition hover:border-[#edb18f]">
            <p className="text-xs font-black">اطلاعیه‌های رسمی</p>
            <p className="mt-2 text-[11px] leading-6 text-[#7b858c]">ساخت پیش‌نویس، زمان‌بندی انتشار و پیگیری سابقهٔ اطلاعیه‌های Foodly.</p>
            <span className="mt-4 inline-block text-[11px] font-black text-[#bd5b2e]">ورود به بخش ←</span>
          </Link>
          <Link href="/owner/finance" className="rounded-2xl border border-[#e9e3da] bg-white p-5 transition hover:border-[#edb18f]">
            <p className="text-xs font-black">گزارش مالی مرکزی</p>
            <p className="mt-2 text-[11px] leading-6 text-[#7b858c]">درآمد تأییدشده، پرداخت‌های ناموفق، بازپرداخت‌ها و مقایسهٔ بازه‌ها.</p>
            <span className="mt-4 inline-block text-[11px] font-black text-[#bd5b2e]">ورود به گزارش مالی ←</span>
          </Link>
        </section>

        <footer className="mt-8 border-t border-[#e6dfd5] pt-4 text-[10px] leading-6 text-[#92999d]">
          داشبورد مرکزی فقط برای مالک Foodly با نشست تأییدشده و MFA سطح AAL2 در دسترس است.
        </footer>
      </div>
    </main>
  );
}
