import Image from "next/image";
import Link from "next/link";
import { FoodlyLogo } from "@/components/brand/foodly-logo";

const photos = {
  hero: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1600&q=88",
  coffee: "https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=900&q=85",
  brunch: "https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=1000&q=85",
  pasta: "https://images.unsplash.com/photo-1555949258-eb67b1ef0ceb?auto=format&fit=crop&w=1000&q=85",
  salad: "https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?auto=format&fit=crop&w=1000&q=85",
  pizza: "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=1000&q=85",
  interior: "https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=1200&q=85",
};

const features = [
  {
    number: "۰۱",
    title: "منوی دیجیتال با هویت کافه",
    description: "دسته‌بندی‌ها، توضیحات، قیمت و تصویر هر محصول را مدیریت کنید و ظاهر منو را با یکی از قالب‌های Foodly هماهنگ کنید.",
    detail: "مدیریت منو",
  },
  {
    number: "۰۲",
    title: "QR اختصاصی برای هر میز",
    description: "برای میزها کد جداگانه بسازید. مشتری با اسکن همان کد، منوی کافه را بدون نصب برنامه در تلفن خود می‌بیند.",
    detail: "میزها و QR",
  },
  {
    number: "۰۳",
    title: "کنترل سفارش در صندوق",
    description: "سفارش تازه ابتدا در صندوق بررسی می‌شود و پس از تأیید، برای آماده‌سازی به بخش مربوط می‌رود.",
    detail: "مدیریت سفارش",
  },
  {
    number: "۰۴",
    title: "هماهنگی ایستگاه‌های آماده‌سازی",
    description: "هر ایستگاه فقط اقلام مربوط به خودش را می‌بیند و وضعیت آماده‌شدن آن‌ها برای صندوق قابل پیگیری است.",
    detail: "آشپزخانه",
  },
  {
    number: "۰۵",
    title: "دسترسی متناسب با نقش کارکنان",
    description: "برای مدیر، صندوق‌دار و کارکنان هر بخش، دسترسی‌های متناسب با مسئولیت تعریف می‌شود.",
    detail: "تیم و دسترسی",
  },
  {
    number: "۰۶",
    title: "گزارش فروش و عملکرد",
    description: "گزارش سفارش‌های تحویل‌شده، فروش و عملکرد میزها را در محیط مدیریت دنبال کنید.",
    detail: "گزارش‌ها",
  },
];

const workflow = [
  ["۱", "میزها را تعریف کنید", "برای هر میز یک QR اختصاصی بسازید و کد را روی میز قرار دهید."],
  ["۲", "منو را بسازید", "دسته‌بندی‌ها، محصولات، توضیحات، قیمت‌ها و تصاویر را وارد کنید."],
  ["۳", "مشتری سفارش می‌دهد", "مشتری QR میز را اسکن می‌کند، منو را می‌بیند و سفارش را ثبت می‌کند."],
  ["۴", "تیم سفارش را پیش می‌برد", "صندوق سفارش را بررسی می‌کند و روند آماده‌سازی تا تحویل را پیگیری می‌کند."],
];

const faqs = [
  {
    question: "آیا مشتری باید برنامه‌ای نصب کند؟",
    answer: "خیر. مشتری QR روی میز را با دوربین تلفن اسکن می‌کند و منو در مرورگر باز می‌شود.",
  },
  {
    question: "آیا Foodly برای سفارش بیرون‌بر یا ارسال غذاست؟",
    answer: "خیر. تمرکز نسخهٔ فعلی Foodly روی سفارش داخل مجموعه و میزهای همان کافه یا رستوران است.",
  },
  {
    question: "آیا برای استفاده حتماً به دستگاه صندوق یا نمایشگر آشپزخانه نیاز داریم؟",
    answer: "خیر. طراحی محصول اولویت را به استفاده از تلفن همراه و مرورگر می‌دهد. ابزارهای جانبی می‌توانند در صورت نیاز به مجموعه اضافه شوند.",
  },
  {
    question: "قیمت اشتراک چقدر است؟",
    answer: "قیمت پایهٔ درنظرگرفته‌شده برای اشتراک Foodly ماهانه ۳۰۰٬۰۰۰ تومان است. فعال‌سازی پرداخت آنلاین هنوز در دست تکمیل است.",
  },
  {
    question: "آیا می‌توانم کارکنان و سطح دسترسی آن‌ها را مدیریت کنم؟",
    answer: "بله. ساختار محصول برای نقش‌های مختلف مانند مدیر، صندوق‌دار و کارکنان ایستگاه‌های آماده‌سازی در نظر گرفته شده است.",
  },
  {
    question: "چرا ثبت‌نام یا ورود پیامکی ممکن است فعلاً کامل نباشد؟",
    answer: "ورود دستگاه جدید و ساخت حساب به تأیید شماره تلفن وابسته است. اتصال نهایی سرویس پیامک هنوز انجام نشده و تا آن زمان این بخش ممکن است در دسترس نباشد.",
  },
];

function Photo({
  src,
  alt,
  className = "",
  priority = false,
}: {
  src: string;
  alt: string;
  className?: string;
  priority?: boolean;
}) {
  return (
    <div className={"relative overflow-hidden " + className}>
      <Image
        src={src}
        alt={alt}
        fill
        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 700px"
        priority={priority}
        className="object-cover"
      />
    </div>
  );
}

function SectionHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="text-xs font-black tracking-wide text-[#d86c37]">{eyebrow}</p>
      <h2 className="mt-4 text-3xl font-black leading-[1.5] tracking-tight text-[#202a32] sm:text-4xl">{title}</h2>
      <p className="mt-4 text-sm leading-8 text-[#737d85] sm:text-base">{description}</p>
    </div>
  );
}

function MenuPreview() {
  return (
    <div className="relative mx-auto w-full max-w-[21rem]">
      <div className="absolute -inset-5 rounded-[3rem] bg-[#edc4a7]/35 blur-2xl" />
      <div className="relative rounded-[2.2rem] border-[7px] border-[#222d34] bg-white p-3 shadow-[0_28px_70px_rgba(26,35,40,0.2)]">
        <div className="mx-auto mb-3 h-1.5 w-16 rounded-full bg-[#d6dadd]" />
        <div className="overflow-hidden rounded-[1.5rem] bg-[#fbf7f0]">
          <Photo src={photos.brunch} alt="تصویر نمونه از صبحانه کافه" className="h-32 w-full" />
          <div className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-semibold text-[#a66a4c]">منوی نمونه</p>
                <p className="mt-1 text-lg font-black text-[#26343a]">کافه نارنج</p>
              </div>
              <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-[#a95c36]">منو</span>
            </div>
            <div className="mt-4 flex gap-2 overflow-hidden text-[10px] font-semibold">
              <span className="rounded-full bg-[#e9783e] px-3 py-2 text-white">پیشنهادها</span>
              <span className="rounded-full bg-white px-3 py-2 text-[#68737a]">نوشیدنی</span>
              <span className="rounded-full bg-white px-3 py-2 text-[#68737a]">غذای اصلی</span>
            </div>
            <div className="mt-4 space-y-3">
              <div className="flex items-center gap-3 rounded-2xl bg-white p-2.5">
                <Photo src={photos.pasta} alt="تصویر نمونه پاستا" className="size-[4.3rem] shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-black text-[#303b40]">پاستا آلفردو</p>
                  <p className="mt-1 text-[10px] leading-5 text-[#899197]">توضیح کوتاه محصول</p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-2xl bg-white p-2.5">
                <Photo src={photos.coffee} alt="تصویر نمونه قهوه" className="size-[4.3rem] shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-black text-[#303b40]">لاته</p>
                  <p className="mt-1 text-[10px] leading-5 text-[#899197]">توضیح کوتاه محصول</p>
                </div>
              </div>
            </div>
            <p className="mt-3 text-center text-[9px] text-[#9aa1a5]">این تصویر فقط پیش‌نمایش طراحی است.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function DashboardPreview() {
  return (
    <div className="relative w-full rounded-[2rem] border border-white/10 bg-[#202c32] p-4 shadow-[0_28px_75px_rgba(22,31,36,0.2)] sm:p-6">
      <div className="flex items-center justify-between border-b border-white/10 pb-4">
        <div>
          <p className="text-[10px] text-white/45">پیش‌نمایش نمایشی</p>
          <p className="mt-1 text-sm font-black text-white">مرکز مدیریت سفارش‌ها</p>
        </div>
        <span className="rounded-full bg-[#31463b] px-3 py-1.5 text-[10px] font-bold text-[#bce0bf]">نمونه رابط</span>
      </div>
      <div className="grid grid-cols-3 gap-2 py-4">
        <div className="rounded-2xl bg-white/[0.07] p-3">
          <p className="text-[9px] text-white/50">سفارش‌ها</p>
          <p className="mt-2 text-xl font-black text-white">۲۸</p>
        </div>
        <div className="rounded-2xl bg-white/[0.07] p-3">
          <p className="text-[9px] text-white/50">میزهای فعال</p>
          <p className="mt-2 text-xl font-black text-white">۰۶</p>
        </div>
        <div className="rounded-2xl bg-white/[0.07] p-3">
          <p className="text-[9px] text-white/50">در آماده‌سازی</p>
          <p className="mt-2 text-xl font-black text-white">۰۴</p>
        </div>
      </div>
      <div className="rounded-2xl bg-[#f9f7f2] p-3.5">
        <div className="mb-3 flex items-center justify-between">
          <p className="text-xs font-black text-[#29343a]">نمونه صف سفارش</p>
          <span className="text-[9px] text-[#92999d]">اطلاعات ساختگی</span>
        </div>
        <div className="space-y-2">
          <div className="flex items-center gap-3 rounded-xl bg-white p-3">
            <span className="grid size-8 place-items-center rounded-lg bg-[#fff0e5] text-xs font-black text-[#d96a34]">۲۸</span>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold text-[#303b40]">میز شماره ۴</p>
              <p className="mt-1 text-[9px] text-[#8b9499]">۲ قلم غذا · ۱ نوشیدنی</p>
            </div>
            <span className="rounded-full bg-[#fff1e8] px-2 py-1 text-[9px] font-bold text-[#b95d32]">در انتظار</span>
          </div>
          <div className="flex items-center gap-3 rounded-xl bg-white p-3">
            <span className="grid size-8 place-items-center rounded-lg bg-[#edf4ed] text-xs font-black text-[#527555]">۲۷</span>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold text-[#303b40]">میز شماره ۲</p>
              <p className="mt-1 text-[9px] text-[#8b9499]">۱ غذای اصلی · ۲ نوشیدنی</p>
            </div>
            <span className="rounded-full bg-[#edf4ed] px-2 py-1 text-[9px] font-bold text-[#527555]">در حال آماده‌سازی</span>
          </div>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between rounded-2xl bg-[#e9783e] px-4 py-3">
        <p className="text-xs font-bold text-white">کنترل سفارش در یک محیط متمرکز</p>
        <span aria-hidden="true" className="text-lg text-white">←</span>
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <main className="overflow-hidden">
      <header className="relative z-20 mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-5 sm:px-8 lg:px-10">
        <Link href="/" aria-label="صفحه اصلی Foodly"><FoodlyLogo /></Link>
        <nav aria-label="ناوبری اصلی" className="hidden items-center gap-7 text-xs font-bold text-[#657079] lg:flex">
          <Link className="transition hover:text-[#d96630]" href="#features">امکانات</Link>
          <Link className="transition hover:text-[#d96630]" href="#how-it-works">نحوه کار</Link>
          <Link className="transition hover:text-[#d96630]" href="#menu-preview">منوی دیجیتال</Link>
          <Link className="transition hover:text-[#d96630]" href="#pricing">قیمت اشتراک</Link>
          <Link className="transition hover:text-[#d96630]" href="#faq">پرسش‌های متداول</Link>
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/login" className="inline-flex min-h-10 items-center justify-center rounded-full border border-[#e8d9cd] bg-white px-4 text-xs font-bold text-[#354149] transition hover:border-[#e9783e] sm:min-h-11 sm:px-5">ورود</Link>
          <Link href="/register" className="inline-flex min-h-10 items-center justify-center rounded-full bg-[#e9783e] px-4 text-xs font-bold text-white shadow-[0_8px_20px_rgba(233,120,62,0.22)] transition hover:bg-[#d96530] sm:min-h-11 sm:px-5">شروع همکاری</Link>
        </div>
        <nav aria-label="ناوبری موبایل" className="order-3 flex w-full items-center gap-6 overflow-x-auto border-t border-[#eee7de] pt-3 text-[11px] font-bold text-[#657079] lg:hidden">
          <Link className="shrink-0" href="#features">امکانات</Link>
          <Link className="shrink-0" href="#how-it-works">نحوه کار</Link>
          <Link className="shrink-0" href="#menu-preview">منوی دیجیتال</Link>
          <Link className="shrink-0" href="#pricing">قیمت اشتراک</Link>
          <Link className="shrink-0" href="#faq">پرسش‌های متداول</Link>
        </nav>
      </header>

      <section className="relative mx-auto grid w-full max-w-7xl items-center gap-12 px-5 pb-20 pt-8 sm:px-8 sm:pb-28 sm:pt-14 lg:grid-cols-[0.96fr_1.04fr] lg:gap-14 lg:px-10">
        <div className="pointer-events-none absolute -right-40 -top-24 size-[28rem] rounded-full bg-[#f5d6c2]/35 blur-3xl" />
        <div className="relative z-10 max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#f0ddcf] bg-white/85 px-4 py-2 text-[11px] font-bold text-[#ad5a32] shadow-sm">
            <span className="size-2 rounded-full bg-[#ef783d]" />
            راهکار مدیریت سفارش داخل کافه و رستوران
          </span>
          <h1 className="mt-7 text-[2.55rem] leading-[1.45] font-black tracking-tight text-[#202a32] sm:text-5xl sm:leading-[1.35] lg:text-[3.65rem]">
            تجربهٔ سفارش بهتر،
            <span className="block text-[#e9783e]">مدیریت منظم‌تر.</span>
          </h1>
          <p className="mt-6 max-w-xl text-base leading-9 text-[#69727b] sm:text-lg sm:leading-10">
            منوی دیجیتال، QR میزها و روند مدیریت سفارش را در یک محیط یکپارچه قرار دهید. مشتری با تلفن همراه سفارش می‌دهد و تیم شما روند آماده‌سازی را از صندوق تا تحویل دنبال می‌کند.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link href="/login" className="inline-flex min-h-12 items-center justify-center rounded-full bg-[#e9783e] px-7 text-sm font-bold text-white shadow-[0_12px_28px_rgba(233,120,62,0.25)] transition hover:-translate-y-0.5 hover:bg-[#d96530]">ورود به پنل <span aria-hidden="true" className="mr-2 text-lg">←</span></Link>
            <Link href="#how-it-works" className="inline-flex min-h-12 items-center justify-center rounded-full border border-[#e8e1d8] bg-white px-7 text-sm font-bold text-[#3b4650] transition hover:border-[#d8bba8]">Foodly چطور کار می‌کند؟</Link>
          </div>
          <div className="mt-9 flex flex-wrap gap-x-6 gap-y-3 border-t border-[#e9e2d8] pt-6 text-xs font-semibold text-[#7d858b]">
            <span className="inline-flex items-center gap-2"><span className="text-[#dd713c]">✓</span> بدون نصب برنامه برای مشتری</span>
            <span className="inline-flex items-center gap-2"><span className="text-[#dd713c]">✓</span> مناسب استفاده با تلفن همراه</span>
            <span className="inline-flex items-center gap-2"><span className="text-[#dd713c]">✓</span> ویژهٔ سفارش داخل مجموعه</span>
          </div>
        </div>

        <div className="relative min-h-[25rem] sm:min-h-[33rem]">
          <div className="absolute inset-0 overflow-hidden rounded-[2.5rem] shadow-[0_28px_75px_rgba(61,47,36,0.18)]">
            <Photo src={photos.hero} alt="فضای داخلی یک رستوران مدرن با میزهای چیده‌شده" className="h-full w-full" priority />
            <div className="absolute inset-0 bg-gradient-to-t from-[#1c292d]/75 via-[#1c292d]/5 to-transparent" />
            <div className="absolute bottom-0 right-0 p-6 text-white sm:p-8">
              <p className="text-xs font-bold text-white/70">یک تجربهٔ منسجم در سالن</p>
              <p className="mt-2 text-2xl font-black sm:text-3xl">از اسکن QR تا تحویل سفارش</p>
            </div>
          </div>
          <div className="absolute -bottom-7 -right-2 w-[58%] max-w-[17rem] rounded-[1.5rem] border border-white/80 bg-white p-3 shadow-[0_18px_55px_rgba(43,38,32,0.17)] sm:-right-6 sm:bottom-8">
            <Photo src={photos.pizza} alt="تصویر غذا برای نمونه منوی کافه" className="h-28 rounded-[1.1rem] sm:h-36" />
            <div className="flex items-center justify-between gap-2 px-1 pt-3">
              <div><p className="text-[10px] text-[#969da1]">منوی تصویری</p><p className="mt-1 text-xs font-black text-[#2d3940]">تصاویر محصولات</p></div>
              <span className="rounded-full bg-[#fff0e7] px-3 py-1.5 text-[10px] font-bold text-[#bd6136]">نمونه</span>
            </div>
          </div>
          <div className="absolute -left-1 top-7 max-w-[11rem] rounded-2xl border border-white/80 bg-white/95 p-4 shadow-[0_16px_45px_rgba(43,38,32,0.13)] sm:-left-7 sm:top-12">
            <span className="grid size-9 place-items-center rounded-xl bg-[#fff0e7] text-lg text-[#d96a34]">⌁</span>
            <p className="mt-3 text-xs font-black text-[#27333a]">QR جداگانه برای هر میز</p>
            <p className="mt-1 text-[10px] leading-5 text-[#828c91]">بدون نصب برنامه برای مشتری</p>
          </div>
        </div>
      </section>

      <section className="border-y border-[#eee7de] bg-white">
        <div className="mx-auto grid max-w-7xl gap-5 px-5 py-7 sm:grid-cols-3 sm:px-8 lg:px-10">
          <div className="flex items-center gap-3 border-b border-[#f0ebe4] pb-4 sm:border-b-0 sm:border-l sm:pb-0 sm:pl-5">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#fff1e7] text-lg text-[#d96a34]">01</span>
            <div><p className="text-sm font-black text-[#2c373e]">برای مشتری ساده</p><p className="mt-1 text-xs text-[#828b91]">مشاهده منو با اسکن QR</p></div>
          </div>
          <div className="flex items-center gap-3 border-b border-[#f0ebe4] pb-4 sm:border-b-0 sm:border-l sm:pb-0 sm:pl-5">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#eef4ed] text-lg text-[#547458]">02</span>
            <div><p className="text-sm font-black text-[#2c373e]">برای تیم شفاف</p><p className="mt-1 text-xs text-[#828b91]">پیگیری مرحله‌های سفارش</p></div>
          </div>
          <div className="flex items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#f0f1f7] text-lg text-[#68718c]">03</span>
            <div><p className="text-sm font-black text-[#2c373e]">برای مدیر قابل پیگیری</p><p className="mt-1 text-xs text-[#828b91]">گزارش و مدیریت یکپارچه</p></div>
          </div>
        </div>
      </section>

      <section id="features" className="scroll-mt-8 bg-[#fbf8f2] py-20 sm:py-24">
        <div className="mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-10">
          <SectionHeading
            eyebrow="امکانات اصلی"
            title="ابزارهای مهم کافه، کنار هم"
            description="Foodly برای کارهای واقعی داخل مجموعه طراحی شده است؛ از ساخت منو و تعریف میز تا بررسی سفارش‌ها و هماهنگی تیم."
          />
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => (
              <article key={feature.number} className="group rounded-[1.6rem] border border-[#ece5db] bg-white p-6 transition duration-200 hover:-translate-y-1 hover:border-[#f0c5ac] hover:shadow-[0_18px_45px_rgba(47,37,27,0.07)] sm:p-7">
                <div className="flex items-center justify-between">
                  <span className="grid size-11 place-items-center rounded-2xl bg-[#fff0e7] text-sm font-black text-[#dc6b35]">{feature.number}</span>
                  <span className="text-[10px] font-bold text-[#b0a69b]">{feature.detail}</span>
                </div>
                <h3 className="mt-7 text-base font-black text-[#202a32]">{feature.title}</h3>
                <p className="mt-3 text-sm leading-8 text-[#69727b]">{feature.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="menu-preview" className="scroll-mt-8 overflow-hidden bg-white py-20 sm:py-24">
        <div className="mx-auto grid w-full max-w-7xl items-center gap-14 px-5 sm:px-8 lg:grid-cols-2 lg:gap-20 lg:px-10">
          <div className="order-2 lg:order-1">
            <MenuPreview />
          </div>
          <div className="order-1 lg:order-2">
            <p className="text-xs font-black text-[#d86c37]">تجربهٔ مشتری</p>
            <h2 className="mt-4 text-3xl font-black leading-[1.5] tracking-tight text-[#202a32] sm:text-4xl">منویی که قبل از سفارش، اشتها را بیدار می‌کند.</h2>
            <p className="mt-5 text-sm leading-8 text-[#737d85] sm:text-base">مشتری با اسکن QR میز، منوی کافه را در مرورگر تلفن همراه می‌بیند. تصاویر، توضیحات و دسته‌بندی‌ها کمک می‌کنند انتخاب غذا روشن‌تر و سریع‌تر شود.</p>
            <div className="mt-7 space-y-4">
              <div className="flex gap-3"><span className="mt-1 grid size-6 shrink-0 place-items-center rounded-full bg-[#eaf3e9] text-xs font-black text-[#527555]">✓</span><div><p className="text-sm font-bold text-[#303b40]">یک منوی اصلی برای مجموعه</p><p className="mt-1 text-xs leading-6 text-[#879096]">محتوای منو را یک‌بار مدیریت کنید و ظاهر آن را انتخاب کنید.</p></div></div>
              <div className="flex gap-3"><span className="mt-1 grid size-6 shrink-0 place-items-center rounded-full bg-[#eaf3e9] text-xs font-black text-[#527555]">✓</span><div><p className="text-sm font-bold text-[#303b40]">تصویر و توضیح برای هر محصول</p><p className="mt-1 text-xs leading-6 text-[#879096]">اطلاعات کاربردی هر محصول را به مشتری نشان دهید.</p></div></div>
              <div className="flex gap-3"><span className="mt-1 grid size-6 shrink-0 place-items-center rounded-full bg-[#eaf3e9] text-xs font-black text-[#527555]">✓</span><div><p className="text-sm font-bold text-[#303b40]">نمایش وضعیت موجودی</p><p className="mt-1 text-xs leading-6 text-[#879096]">محصول ناموجود مشخص می‌شود تا مشتری برای آن سفارش ثبت نکند.</p></div></div>
            </div>
            <Link href="/login" className="mt-8 inline-flex min-h-11 items-center justify-center rounded-full bg-[#202c32] px-6 text-xs font-bold text-white transition hover:bg-[#34434a]">ورود به پنل مدیریت</Link>
          </div>
        </div>
      </section>

      <section className="bg-[#f3eee6] py-20 sm:py-24">
        <div className="mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:items-center">
            <div>
              <p className="text-xs font-black text-[#d86c37]">مدیریت پشت صحنه</p>
              <h2 className="mt-4 text-3xl font-black leading-[1.5] tracking-tight text-[#202a32] sm:text-4xl">وقتی سفارش‌ها روشن باشند، کار تیم هم منظم‌تر پیش می‌رود.</h2>
              <p className="mt-5 text-sm leading-8 text-[#737d85]">صندوق نقطهٔ کنترل سفارش است. پس از بررسی و تأیید، اقلام به بخش آماده‌سازی مربوط می‌روند و وضعیت هر بخش برای صندوق قابل مشاهده است.</p>
              <div className="mt-6 grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-[#e5dbce] bg-white/80 p-4"><p className="text-sm font-black text-[#303b40]">صندوق</p><p className="mt-2 text-xs leading-6 text-[#879096]">بررسی، تأیید و پیگیری سفارش</p></div>
                <div className="rounded-2xl border border-[#e5dbce] bg-white/80 p-4"><p className="text-sm font-black text-[#303b40]">ایستگاه‌ها</p><p className="mt-2 text-xs leading-6 text-[#879096]">مشاهده و آماده‌سازی اقلام مربوط</p></div>
              </div>
            </div>
            <DashboardPreview />
          </div>
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-8 bg-white py-20 sm:py-24">
        <div className="mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-10">
          <SectionHeading
            eyebrow="جریان کار"
            title="از میز مشتری تا پایان سفارش"
            description="مراحل ساده و قابل پیگیری، بدون نیاز به نصب اپلیکیشن برای مشتری."
          />
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {workflow.map(([number, title, description], index) => (
              <article key={number} className="relative rounded-[1.5rem] border border-[#ece5db] bg-[#fffdfa] p-6">
                <span className="grid size-11 place-items-center rounded-2xl bg-[#e9783e] text-sm font-black text-white">{number}</span>
                <h3 className="mt-6 text-base font-black text-[#26323a]">{title}</h3>
                <p className="mt-3 text-sm leading-8 text-[#737d85]">{description}</p>
                {index < workflow.length - 1 && <span aria-hidden="true" className="absolute -left-2 top-9 hidden text-xl text-[#e4a17a] lg:block">←</span>}
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-[#fbf8f2] py-20 sm:py-24">
        <div className="mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-10">
          <SectionHeading
            eyebrow="فضای کافه"
            title="منو فقط فهرست نام غذاها نیست"
            description="تصویر خوب به مشتری کمک می‌کند انتخاب دقیق‌تری داشته باشد. برای همین نمایش تصویری منو بخشی از تجربهٔ Foodly است."
          />
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="overflow-hidden rounded-[1.5rem] bg-white shadow-sm">
              <Photo src={photos.coffee} alt="فنجان قهوه روی میز کافه" className="h-56 w-full transition duration-500 hover:scale-[1.03]" />
              <div className="p-4"><p className="text-sm font-black text-[#303b40]">نوشیدنی‌ها</p><p className="mt-1 text-xs text-[#899197]">تصاویر واضح برای انتخاب بهتر</p></div>
            </div>
            <div className="overflow-hidden rounded-[1.5rem] bg-white shadow-sm">
              <Photo src={photos.brunch} alt="صبحانه و خوراکی‌های کافه" className="h-56 w-full transition duration-500 hover:scale-[1.03]" />
              <div className="p-4"><p className="text-sm font-black text-[#303b40]">صبحانه و میان‌وعده</p><p className="mt-1 text-xs text-[#899197]">چیدمان دسته‌بندی‌شدهٔ منو</p></div>
            </div>
            <div className="overflow-hidden rounded-[1.5rem] bg-white shadow-sm">
              <Photo src={photos.pasta} alt="بشقاب پاستا" className="h-56 w-full transition duration-500 hover:scale-[1.03]" />
              <div className="p-4"><p className="text-sm font-black text-[#303b40]">غذاهای اصلی</p><p className="mt-1 text-xs text-[#899197]">توضیحات و تصویر هر محصول</p></div>
            </div>
            <div className="overflow-hidden rounded-[1.5rem] bg-white shadow-sm">
              <Photo src={photos.salad} alt="سالاد تازه و رنگارنگ" className="h-56 w-full transition duration-500 hover:scale-[1.03]" />
              <div className="p-4"><p className="text-sm font-black text-[#303b40]">سالاد و پیش‌غذا</p><p className="mt-1 text-xs text-[#899197]">نمایش منظم گروه‌های مختلف</p></div>
            </div>
          </div>
        </div>
      </section>

      <section id="pricing" className="scroll-mt-8 bg-white py-20 sm:py-24">
        <div className="mx-auto grid w-full max-w-7xl gap-10 px-5 sm:px-8 lg:grid-cols-[1fr_0.8fr] lg:items-center lg:px-10">
          <div>
            <p className="text-xs font-black text-[#d86c37]">اشتراک Foodly</p>
            <h2 className="mt-4 text-3xl font-black leading-[1.5] tracking-tight text-[#202a32] sm:text-4xl">هزینهٔ مشخص، امکانات یکپارچه.</h2>
            <p className="mt-5 max-w-xl text-sm leading-8 text-[#737d85]">مدل قیمت‌گذاری پایهٔ Foodly ماهانه است. تمام بخش‌های اصلی محصول در یک اشتراک قرار می‌گیرند و پرداخت این اشتراک مربوط به مدیر مجموعه است، نه سفارش غذای مشتری.</p>
            <div className="mt-6 flex flex-wrap gap-3 text-xs font-semibold text-[#6f7a80]">
              <span className="rounded-full bg-[#f5f1e9] px-4 py-2">مناسب کافه و رستوران</span>
              <span className="rounded-full bg-[#f5f1e9] px-4 py-2">بدون پرداخت مشتری هنگام سفارش</span>
            </div>
          </div>
          <div className="rounded-[2rem] border border-[#eddfd2] bg-[#fffdfa] p-7 shadow-[0_20px_60px_rgba(80,56,37,0.08)] sm:p-9">
            <p className="text-sm font-black text-[#d86c37]">اشتراک ماهانه</p>
            <div className="mt-4 flex items-end gap-2">
              <span className="text-4xl font-black tracking-tight text-[#202a32] sm:text-5xl">۳۰۰٬۰۰۰</span>
              <span className="pb-1 text-sm font-bold text-[#737d85]">تومان / ماه</span>
            </div>
            <div className="my-7 h-px bg-[#eee5db]" />
            <ul className="space-y-4 text-sm text-[#48545b]">
              <li className="flex items-start gap-3"><span className="font-black text-[#d86c37]">✓</span> منوی دیجیتال و QR اختصاصی میزها</li>
              <li className="flex items-start gap-3"><span className="font-black text-[#d86c37]">✓</span> مدیریت سفارش و ایستگاه‌های آماده‌سازی</li>
              <li className="flex items-start gap-3"><span className="font-black text-[#d86c37]">✓</span> نقش‌ها و سطح دسترسی کارکنان</li>
              <li className="flex items-start gap-3"><span className="font-black text-[#d86c37]">✓</span> گزارش‌های مدیریتی</li>
            </ul>
            <Link href="/register" className="mt-8 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-[#e9783e] px-5 text-sm font-bold text-white transition hover:bg-[#d96530]">شروع ثبت‌نام</Link>
            <p className="mt-4 text-center text-[11px] leading-6 text-[#939a9e]">ثبت‌نام پیامکی و پرداخت آنلاین تا اتصال سرویس‌های مربوط فعال نمی‌شوند.</p>
          </div>
        </div>
      </section>

      <section id="faq" className="scroll-mt-8 bg-[#f3eee6] py-20 sm:py-24">
        <div className="mx-auto grid w-full max-w-7xl gap-12 px-5 sm:px-8 lg:grid-cols-[0.7fr_1.3fr] lg:px-10">
          <div>
            <p className="text-xs font-black text-[#d86c37]">پاسخ پرسش‌ها</p>
            <h2 className="mt-4 text-3xl font-black leading-[1.5] tracking-tight text-[#202a32] sm:text-4xl">پرسش‌های متداول</h2>
            <p className="mt-4 text-sm leading-8 text-[#737d85]">پاسخ پرسش‌های رایج دربارهٔ سفارش داخل مجموعه، کار با تلفن همراه و اشتراک.</p>
            <Photo src={photos.interior} alt="فضای داخلی یک کافه" className="mt-8 hidden h-52 w-full rounded-[1.6rem] lg:block" />
          </div>
          <div className="space-y-3">
            {faqs.map((faq) => (
              <details key={faq.question} className="group rounded-2xl border border-[#e6dbce] bg-white px-5 py-4 open:shadow-sm">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-bold text-[#303b40] marker:hidden">
                  {faq.question}
                  <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-[#fff0e7] text-base font-bold text-[#d86c37] transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 border-t border-[#f0ebe4] pt-3 text-sm leading-8 text-[#737d85]">{faq.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="px-5 pb-20 pt-16 sm:px-8 sm:pb-24 lg:px-10">
        <div className="mx-auto flex max-w-7xl flex-col gap-8 overflow-hidden rounded-[2rem] bg-[#202c32] px-7 py-10 text-white sm:px-12 sm:py-14 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-black text-[#ffb18a]">Foodly برای کافهٔ شما</p>
            <h2 className="mt-3 text-2xl font-black leading-[1.6] sm:text-3xl">سفارش‌های داخل مجموعه را با دید روشن‌تری مدیریت کنید.</h2>
            <p className="mt-3 text-sm leading-8 text-white/65">برای مشاهدهٔ محیط مدیریت، از مسیر ورود استفاده کنید. برخی مراحل راه‌اندازی از جمله تأیید پیامکی و پرداخت آنلاین هنوز در دست تکمیل هستند.</p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            <Link href="/login" className="inline-flex min-h-12 items-center justify-center rounded-full bg-[#e9783e] px-7 text-sm font-bold text-white transition hover:bg-[#d96530]">ورود به پنل</Link>
            <Link href="#features" className="inline-flex min-h-12 items-center justify-center rounded-full border border-white/20 px-7 text-sm font-bold text-white transition hover:bg-white/10">مرور امکانات</Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-[#e9e2d8] bg-[#f7f3ec]">
        <div className="mx-auto grid w-full max-w-7xl gap-8 px-5 py-9 sm:px-8 md:grid-cols-[1fr_auto] lg:px-10">
          <div>
            <Link href="/" aria-label="صفحه اصلی Foodly"><FoodlyLogo /></Link>
            <p className="mt-4 max-w-lg text-xs leading-7 text-[#818990]">Foodly؛ منوی دیجیتال و مدیریت سفارش‌های داخل کافه و رستوران. طراحی‌شده با اولویت استفاده از تلفن همراه.</p>
          </div>
          <div className="flex flex-wrap items-start gap-x-6 gap-y-3 text-xs font-bold text-[#69727b]">
            <Link className="hover:text-[#d96630]" href="#features">امکانات</Link>
            <Link className="hover:text-[#d96630]" href="#how-it-works">نحوه کار</Link>
            <Link className="hover:text-[#d96630]" href="#pricing">قیمت اشتراک</Link>
            <Link className="hover:text-[#d96630]" href="#faq">پرسش‌ها</Link>
            <Link className="hover:text-[#d96630]" href="/login">ورود</Link>
          </div>
        </div>
        <div className="border-t border-[#e9e2d8] px-5 py-4 text-center text-[10px] text-[#939a9e]">© {new Date().getFullYear()} Foodly. تمامی حقوق محفوظ است.</div>
      </footer>
    </main>
  );
}
