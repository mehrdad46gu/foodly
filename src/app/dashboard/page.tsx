import Link from "next/link";
import { getCurrentUserContext } from "@/lib/auth/context";
export const dynamic = "force-dynamic";

function Metric({ label, value, note, href }: { label: string; value: string; note: string; href: string }) {
  return <Link href={href} className="group rounded-[1.4rem] border border-[#ebe5dc] bg-white p-5 transition hover:-translate-y-0.5 hover:border-[#edc2a8] hover:shadow-[0_16px_40px_rgba(68,49,32,0.07)]">
    <p className="text-xs font-semibold text-[#899197]">{label}</p><p className="mt-3 text-3xl font-black tracking-tight text-[#25313a] tabular-nums">{value}</p>
    <p className="mt-2 text-[11px] text-[#9a9fa1]">{note}</p><span className="mt-4 inline-flex text-xs font-bold text-[#d66b37]">مدیریت بخش ←</span>
  </Link>;
}

export default async function DashboardPage() {
  const { restaurant, membership, profile, supabase } = await getCurrentUserContext();
  const canManage = membership.role === "manager" || membership.role === "cashier";
  const [metricsResult, settings, announcementResult] = await Promise.all([
    canManage
      ? supabase.rpc("get_restaurant_dashboard_metrics")
      : Promise.resolve({ data: null, error: null }),
    canManage
      ? supabase.from("restaurant_settings").select("public_menu_enabled, active_theme").eq("restaurant_id", restaurant.id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    membership.role === "manager"
      ? supabase.rpc("list_my_foodly_announcements", { p_limit: 100 })
      : Promise.resolve({ data: [], error: null }),
  ]);
  type DashboardMetrics = {
    categories_count: number | null;
    items_count: number | null;
    active_tables_count: number | null;
    active_orders_count: number | null;
    low_stock_count: number | null;
  };
  const metrics = metricsResult.data as DashboardMetrics | null;
  const metricValue = (key: keyof DashboardMetrics) =>
    metricsResult.error || !metrics || (metrics[key] === null || metrics[key] === undefined)
      ? "—"
      : String(metrics[key]);
  const announcementRows = Array.isArray(announcementResult.data)
    ? announcementResult.data as { read_at: string | null }[]
    : [];
  const unreadAnnouncementsCount = announcementResult.error
    ? "—"
    : String(announcementRows.filter((announcement) => !announcement.read_at).length);
  const menuStatusLabel = settings.error || !settings.data
    ? "وضعیت نامشخص است"
    : settings.data.public_menu_enabled
      ? "منو قابل مشاهده است"
      : "نمایش منو غیرفعال است";
  const menuThemeLabel = settings.error || !settings.data
    ? "نامشخص"
    : settings.data.active_theme === "midnight"
      ? "سرمه‌ای"
      : settings.data.active_theme === "minimal"
        ? "ساده"
        : "نارنجی روشن";
  const greeting = profile?.full_name ? "سلام " + profile.full_name : "به فضای کاری Foodly خوش آمدید";
  return <div className="space-y-7">
    <section className="relative overflow-hidden rounded-[1.8rem] bg-[#202a32] px-6 py-7 text-white sm:px-9 sm:py-9">
      <div aria-hidden="true" className="pointer-events-none absolute -left-12 -top-20 size-64 rounded-full border-[35px] border-white/[0.04]" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 right-[42%] size-72 rounded-full bg-[#f0783c]/15 blur-3xl" />
      <div className="relative flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl"><span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[10px] font-bold text-[#ffc09c]">فضای مدیریت مجموعه</span>
          <h1 className="mt-4 text-2xl font-black tracking-tight sm:text-3xl">{greeting}</h1>
          <p className="mt-3 text-sm leading-8 text-white/65">اطلاعات سفارش‌ها، منو، موجودی و عملکرد {restaurant.name} را از یک محیط یکپارچه مدیریت کنید.</p>
        </div>
        {canManage && <Link href="/dashboard/menu" className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[#f0783c] px-5 text-sm font-black text-white shadow-[0_8px_24px_rgba(240,120,60,0.22)] transition hover:bg-[#df6b34]">شروع مدیریت منو ←</Link>}
      </div>
      <div className="relative mt-7 flex flex-wrap items-center gap-3 border-t border-white/10 pt-5 text-[11px] text-white/55"><span className="inline-flex items-center gap-2"><span className="size-2 rounded-full bg-[#82c69a]" />حساب فعال</span><span className="text-white/20">•</span><span>{membership.role === "manager" ? "دسترسی مدیر" : membership.role === "cashier" ? "دسترسی صندوق‌دار" : "دسترسی ایستگاه"}</span><span className="text-white/20">•</span><span>منطقه زمانی تهران</span></div>
    </section>
    {canManage ? <>
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <Metric label="دسته‌بندی‌های منو" value={metricValue("categories_count")} note="دسته‌بندی‌های ثبت‌شده" href="/dashboard/menu" />
        <Metric label="آیتم‌های منو" value={metricValue("items_count")} note="غذاها و نوشیدنی‌ها" href="/dashboard/menu" />
        <Metric label="میزهای فعال" value={metricValue("active_tables_count")} note="میزهای آماده استفاده" href="/dashboard/tables" />
        <Metric label="سفارش‌های باز" value={metricValue("active_orders_count")} note="در انتظار تأیید یا آماده‌سازی" href="/dashboard/orders" />
        <Metric label="مواد نیازمند تأمین" value={metricValue("low_stock_count")} note="بر اساس حد هشدار انبار" href="/dashboard/inventory" />
        <Metric label="گزارش عملکرد" value="مشاهده" note="فروش، میزها و ساعات شلوغ" href="/dashboard/reports" />
        {membership.role === "manager" && <Metric label="اطلاعیه‌های رسمی" value={unreadAnnouncementsCount} note="پیام‌های رسمی خوانده‌نشدهٔ Foodly" href="/dashboard/announcements" />}
      </section>
      <section className="grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
        <div className="rounded-[1.5rem] border border-[#ebe5dc] bg-white p-6 sm:p-7">
          <div className="flex items-center justify-between gap-3"><div><p className="text-[10px] font-bold text-[#d66b37]">قدم بعدی</p><h2 className="mt-2 text-lg font-black">راه‌اندازی منوی کافه</h2></div><span className="grid size-11 place-items-center rounded-2xl bg-[#fff0e6] text-xl text-[#d66b37]">✳</span></div>
          <p className="mt-3 max-w-xl text-xs leading-7 text-[#858e94]">ابتدا دسته‌بندی‌ها و آیتم‌ها را وارد کنید، سپس ظاهر منو را انتخاب کنید و میزها را بسازید. مشتری از طریق نشانی عمومی یا QR میز منو را می‌بیند.</p>
          <div className="mt-6 grid gap-2 sm:grid-cols-3">
            <Link href="/dashboard/menu" className="rounded-xl bg-[#fbf7f1] p-4 transition hover:bg-[#fff0e6]"><span className="text-lg">01</span><p className="mt-2 text-xs font-bold">ساخت منو</p></Link>
            <Link href="/dashboard/settings" className="rounded-xl bg-[#fbf7f1] p-4 transition hover:bg-[#fff0e6]"><span className="text-lg">02</span><p className="mt-2 text-xs font-bold">انتخاب ظاهر</p></Link>
            <Link href="/dashboard/tables" className="rounded-xl bg-[#fbf7f1] p-4 transition hover:bg-[#fff0e6]"><span className="text-lg">03</span><p className="mt-2 text-xs font-bold">ساخت میز و QR</p></Link>
          </div>
        </div>
        <div className="rounded-[1.5rem] border border-[#ebe5dc] bg-[#fffaf5] p-6 sm:p-7">
          <p className="text-[10px] font-bold text-[#c36a3c]">وضعیت منوی عمومی</p><h2 className="mt-2 text-lg font-black">{menuStatusLabel}</h2>
          <p className="mt-3 text-xs leading-7 text-[#8c8f8e]">قالب فعال: {menuThemeLabel}</p>
          <Link href="/dashboard/settings" className="mt-5 inline-flex rounded-full border border-[#e8d5c6] bg-white px-4 py-2.5 text-xs font-bold text-[#a95b32]">تنظیم ظاهر و نمایش</Link>
        </div>
      </section>
    </> : <section className="rounded-[1.5rem] border border-[#ebe5dc] bg-white p-6"><h2 className="text-lg font-black">فضای کاری ایستگاه</h2><p className="mt-2 text-sm leading-7 text-[#818a90]">سفارش‌های تأییدشده و اقلام مربوط به ایستگاه خود را از این بخش مدیریت کنید.</p><Link href="/dashboard/station" className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-[#f0783c] px-4 text-xs font-black text-white">ورود به صف ایستگاه ←</Link></section>}
    <section className="flex flex-col gap-2 rounded-2xl border border-[#ebe5dc] bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-xs font-bold">گام بعدی Foodly</p><p className="mt-1 text-[11px] text-[#8b9499]">گزارش‌های فروش، کنترل مواد اولیه و سود تخمینی در دسترس است.</p></div><span className="text-[10px] font-bold text-[#c36a3c]">مرحله ۷ از ۹</span></section>
  </div>;
}
