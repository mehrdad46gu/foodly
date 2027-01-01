import Link from "next/link";
import { FoodlyLogo } from "@/components/brand/foodly-logo";
import { FeatureCard } from "@/components/marketing/feature-card";

const features = [
  { number: "۰۱", title: "منوی دیجیتال اختصاصی", description: "غذاها، دسته‌بندی‌ها، قیمت‌ها و تصاویر را یک‌جا مدیریت کنید و منوی به‌روز را در اختیار مشتری بگذارید." },
  { number: "۰۲", title: "سفارش با QR میز", description: "مشتری با اسکن کد همان میز، منو را می‌بیند و بدون نصب برنامه سفارش خود را ثبت می‌کند." },
  { number: "۰۳", title: "مدیریت متمرکز سفارش", description: "صندوق سفارش را بررسی می‌کند و پس از تأیید، اقلام به ایستگاه آماده‌سازی مربوط فرستاده می‌شوند." },
  { number: "۰۴", title: "گزارش روشن از فروش", description: "سفارش‌های تحویل‌شده، فروش، غذاهای پرفروش و عملکرد میزها را در پنل مدیریت دنبال کنید." },
  { number: "۰۵", title: "مناسب تلفن همراه", description: "مدیر و کارکنان می‌توانند کارهای روزمره را با مرورگر تلفن همراه انجام دهند؛ سخت‌افزار ویژه اجباری نیست." },
  { number: "۰۶", title: "مدیریت کارکنان", description: "دسترسی اعضای تیم را بر اساس نقش و مسئولیت هر بخش محدود و مدیریت کنید." },
];

const steps = [
  ["۱", "میزها را تعریف کنید", "برای هر میز یک کد QR اختصاصی بسازید."],
  ["۲", "منو را آماده کنید", "غذاها، قیمت‌ها و دسته‌بندی‌ها را ثبت کنید."],
  ["۳", "سفارش‌ها را مدیریت کنید", "سفارش را تأیید کنید و روند آماده‌سازی را ببینید."],
];

function DashboardPreview() {
  return (
    <div className="relative mx-auto w-full max-w-[34rem]">
      <div aria-hidden="true" className="absolute -inset-5 rounded-[2.8rem] bg-gradient-to-br from-[#ffe0cb] via-[#f8eadc] to-[#e9eee8] blur-2xl" />
      <div className="relative overflow-hidden rounded-[2rem] border border-white/80 bg-white p-4 shadow-[0_30px_90px_rgba(80,56,37,0.14)] sm:p-5">
        <div className="flex items-center justify-between border-b border-[#f0ece6] pb-4">
          <div>
            <p className="text-xs text-[#879099]">پیش‌نمایش محیط مدیریت</p>
            <p className="mt-1 font-bold text-[#202a32]">کافه نارنج</p>
          </div>
          <span className="rounded-full bg-[#e8f5ec] px-3 py-1.5 text-xs font-semibold text-[#347b4d]">نمایشی</span>
        </div>
        <div className="grid grid-cols-3 gap-2.5 py-4 sm:gap-3">
          <div className="rounded-2xl bg-[#fff5ef] p-3"><p className="text-[11px] text-[#8b766b]">سفارش امروز</p><p className="mt-2 text-xl font-black text-[#d96630]">۲۸</p></div>
          <div className="rounded-2xl bg-[#f3f5f0] p-3"><p className="text-[11px] text-[#718071]">میزهای فعال</p><p className="mt-2 text-xl font-black text-[#45634c]">۰۶</p></div>
          <div className="rounded-2xl bg-[#f3f4f8] p-3"><p className="text-[11px] text-[#777d91]">در حال آماده‌سازی</p><p className="mt-2 text-xl font-black text-[#505a83]">۰۴</p></div>
        </div>
        <div className="rounded-2xl border border-[#efebe5] p-3.5 sm:p-4">
          <div className="mb-4 flex items-center justify-between"><p className="text-sm font-bold text-[#29333b]">صف سفارش‌ها</p><span className="text-xs text-[#9aa1a7]">آخرین سفارش‌ها</span></div>
          <div className="space-y-3">
            <div className="flex items-center gap-3 rounded-xl bg-[#fff9f4] p-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white text-sm font-bold text-[#d96630]">۲۸</span>
              <div className="min-w-0 flex-1"><p className="text-sm font-bold text-[#303a42]">میز شماره ۴</p><p className="mt-1 text-xs text-[#8c949a]">۲ قلم غذا · ۱ نوشیدنی</p></div>
              <span className="whitespace-nowrap rounded-full bg-[#fff0e4] px-2.5 py-1.5 text-[11px] font-semibold text-[#c76531]">در انتظار بررسی</span>
            </div>
            <div className="flex items-center gap-3 rounded-xl bg-[#f7f8f5] p-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white text-sm font-bold text-[#53745b]">۲۷</span>
              <div className="min-w-0 flex-1"><p className="text-sm font-bold text-[#303a42]">میز شماره ۲</p><p className="mt-1 text-xs text-[#8c949a]">۱ غذای اصلی · ۲ نوشیدنی</p></div>
              <span className="whitespace-nowrap rounded-full bg-[#e9f3e9] px-2.5 py-1.5 text-[11px] font-semibold text-[#4d7956]">در حال آماده‌سازی</span>
            </div>
            <div className="flex items-center gap-3 rounded-xl bg-[#f7f8fa] p-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white text-sm font-bold text-[#63708b]">۲۶</span>
              <div className="min-w-0 flex-1"><p className="text-sm font-bold text-[#303a42]">میز شماره ۷</p><p className="mt-1 text-xs text-[#8c949a]">۲ قلم غذا</p></div>
              <span className="whitespace-nowrap rounded-full bg-[#edf0f7] px-2.5 py-1.5 text-[11px] font-semibold text-[#626d89]">تحویل‌شده</span>
            </div>
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between rounded-2xl bg-[#202a32] px-4 py-3.5 text-white">
          <div><p className="text-xs text-white/60">یک نمای ساده از عملیات روزانه</p><p className="mt-1 text-sm font-semibold">همه‌چیز در یک پنل</p></div>
          <span className="grid size-9 place-items-center rounded-xl bg-white/10 text-lg">↗</span>
        </div>
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <main className="overflow-hidden">
      <header className="relative z-10 mx-auto flex w-full max-w-7xl items-center justify-between px-5 py-5 sm:px-8 lg:px-10">
        <Link href="/" aria-label="صفحه اصلی Foodly"><FoodlyLogo /></Link>
        <nav aria-label="ناوبری اصلی" className="hidden items-center gap-8 text-sm font-medium text-[#65707a] md:flex">
          <Link className="transition hover:text-[#d96630]" href="#features">امکانات</Link>
          <Link className="transition hover:text-[#d96630]" href="#workflow">نحوه کار</Link>
          <Link className="transition hover:text-[#d96630]" href="#about">درباره Foodly</Link>
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/login" className="inline-flex min-h-10 items-center justify-center rounded-full bg-[#ef783d] px-4 text-xs font-bold text-white shadow-[0_8px_20px_rgba(239,120,61,0.2)] transition hover:bg-[#dc672e] sm:min-h-11 sm:px-5 sm:text-sm">ورود به پنل</Link>
          <Link href="#features" className="inline-flex min-h-10 items-center justify-center rounded-full border border-[#e9d7ca] bg-white px-4 text-xs font-bold text-[#a94d25] transition hover:border-[#f0783c] hover:bg-[#fff5ef] sm:min-h-11 sm:px-5 sm:text-sm">امکانات</Link>
        </div>
      </header>

      <section className="relative mx-auto grid w-full max-w-7xl items-center gap-12 px-5 pb-20 pt-10 sm:px-8 sm:pb-28 sm:pt-16 lg:grid-cols-[1fr_0.95fr] lg:gap-16 lg:px-10">
        <div className="relative z-10 max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#f0ddcf] bg-white/80 px-4 py-2 text-xs font-semibold text-[#ad5a32] shadow-sm"><span className="size-2 rounded-full bg-[#f0783c]" />مدیریت ساده‌تر برای کافه‌ها و رستوران‌ها</span>
          <h1 className="mt-7 text-[2.6rem] leading-[1.45] font-black tracking-tight text-[#202a32] sm:text-5xl sm:leading-[1.35] lg:text-[3.6rem]">
            سفارش‌ها را <span className="mx-2 whitespace-nowrap text-[#e66f37]">منظم‌تر</span> مدیریت کنید.
          </h1>
          <p className="mt-6 max-w-xl text-base leading-9 text-[#69727b] sm:text-lg sm:leading-10">
            Foodly منوی دیجیتال، میزها و روند سفارش داخل مجموعه را در یک محیط یکپارچه قرار می‌دهد؛ از اسکن QR مشتری تا مدیریت سفارش در صندوق و ایستگاه‌های آماده‌سازی.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link href="/login" className="inline-flex min-h-12 items-center justify-center rounded-full bg-[#ef783d] px-7 text-sm font-bold text-white shadow-[0_12px_28px_rgba(239,120,61,0.25)] transition hover:-translate-y-0.5 hover:bg-[#dc672e]">ورود مدیران و کارکنان <span aria-hidden="true" className="mr-2 text-lg">←</span></Link>
            <Link href="#features" className="inline-flex min-h-12 items-center justify-center rounded-full border border-[#e8e1d8] bg-white px-7 text-sm font-bold text-[#3b4650] transition hover:border-[#d8bba8] hover:bg-[#fffdf9]">مشاهده امکانات</Link>
          </div>
          <div className="mt-10 flex flex-wrap gap-x-7 gap-y-3 border-t border-[#e9e2d8] pt-6 text-xs font-medium text-[#7d858b]">
            <span className="inline-flex items-center gap-2"><span className="text-[#df713b]">✓</span> بدون نصب برنامه برای مشتری</span>
            <span className="inline-flex items-center gap-2"><span className="text-[#df713b]">✓</span> قابل استفاده با تلفن همراه</span>
          </div>
        </div>
        <DashboardPreview />
      </section>

      <section id="features" className="scroll-mt-10 border-y border-[#eee8df] bg-white/70 py-20 sm:py-24">
        <div className="mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <span className="text-xs font-bold tracking-wide text-[#d96a34]">امکانات اصلی</span>
            <h2 className="mt-4 text-3xl font-black tracking-tight text-[#202a32] sm:text-4xl">ابزارهای ضروری، در یک محیط</h2>
            <p className="mt-4 text-sm leading-8 text-[#737d85] sm:text-base">امکانات Foodly برای ساده‌کردن کارهای روزمره مجموعه طراحی می‌شوند؛ نه اضافه‌کردن مراحل غیرضروری.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => <FeatureCard key={feature.number} {...feature} />)}
          </div>
        </div>
      </section>

      <section id="workflow" className="scroll-mt-10 py-20 sm:py-24">
        <div className="mx-auto grid w-full max-w-7xl gap-12 px-5 sm:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-center lg:px-10">
          <div>
            <span className="text-xs font-bold tracking-wide text-[#d96a34]">شروع کار</span>
            <h2 className="mt-4 text-3xl font-black leading-[1.5] tracking-tight text-[#202a32] sm:text-4xl">مسیر سفارش از میز تا صندوق</h2>
            <p className="mt-5 text-sm leading-8 text-[#737d85] sm:text-base">ساختار کار طوری در نظر گرفته شده که مشتری تجربه ساده‌ای داشته باشد و تیم رستوران نیز کنترل سفارش را از دست ندهد.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {steps.map(([number, title, description]) => (
              <article key={number} className="rounded-[1.6rem] border border-[#e9e3da] bg-white p-6">
                <span className="grid size-10 place-items-center rounded-xl bg-[#fff0e7] text-sm font-black text-[#d96a34]">{number}</span>
                <h3 className="mt-6 font-bold text-[#26323a]">{title}</h3>
                <p className="mt-3 text-sm leading-7 text-[#737d85]">{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="about" className="px-5 pb-20 sm:px-8 sm:pb-24 lg:px-10">
        <div className="mx-auto flex max-w-7xl flex-col gap-7 overflow-hidden rounded-[2rem] bg-[#202a32] px-7 py-10 text-white sm:px-12 sm:py-14 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-bold text-[#ffb18a]">Foodly</p>
            <h2 className="mt-3 text-2xl leading-[1.6] font-black sm:text-3xl">تمرکز روی سرویس بهتر، نه کارهای تکراری.</h2>
            <p className="mt-3 text-sm leading-8 text-white/65">Foodly در حال توسعه است. این صفحه معرفی اولیه محصول و نمونه‌ای از ساختار رابط آن است؛ امکانات عملیاتی پس از تکمیل مراحل فنی فعال می‌شوند.</p>
          </div>
          <Link href="#features" className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-full bg-[#f0783c] px-7 text-sm font-bold text-white transition hover:bg-[#df6b34]">مشاهده امکانات</Link>
        </div>
      </section>

      <footer className="border-t border-[#e9e2d8] bg-[#f7f3ec]">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-5 py-7 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-10">
          <div className="flex items-center gap-5">
            <FoodlyLogo />
            <Link href="/login" className="text-xs font-bold text-[#bd5c2f] transition hover:text-[#e66f37]">ورود به پنل</Link>
          </div>
          <p className="text-xs text-[#818990]">© {new Date().getFullYear()} Foodly. تمامی حقوق محفوظ است.</p>
        </div>
      </footer>
    </main>
  );
}
