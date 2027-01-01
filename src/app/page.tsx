import Link from "next/link";
import { InteractiveMenuShowcase } from "@/components/marketing/interactive-menu-showcase";
import { MarketingHeading, MarketingShell } from "@/components/marketing/marketing-chrome";

export const metadata = {
  title: "منوی دیجیتال و مدیریت سفارش کافه و رستوران",
  description: "Foodly تجربهٔ منوی دیجیتال، QR اختصاصی میزها و مدیریت سفارش داخل کافه و رستوران را یکپارچه می‌کند.",
};

const pathways = [
  {
    number: "01",
    title: "منوی دیجیتال",
    description: "منوی تصویری، دسته‌بندی عمودی، جست‌وجو و فیلتر قیمت و موجودی.",
    href: "/digital-menu",
    action: "تجربهٔ منو",
  },
  {
    number: "02",
    title: "امکانات Foodly",
    description: "میزها، سفارش‌ها، ایستگاه‌های آماده‌سازی، کارکنان و گزارش‌ها.",
    href: "/features",
    action: "مشاهدهٔ امکانات",
  },
  {
    number: "03",
    title: "نحوهٔ کار",
    description: "از ساخت QR هر میز تا تأیید سفارش در صندوق و آماده‌سازی.",
    href: "/how-it-works",
    action: "دیدن مراحل",
  },
];

export default function HomePage() {
  return (
    <MarketingShell>
      <main>
        <section className="relative isolate overflow-hidden bg-[#fbf8f2]">
          <div aria-hidden="true" className="absolute -right-40 -top-32 -z-10 size-[34rem] rounded-full bg-[#f4d5c0]/45 blur-3xl" />
          <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 pb-16 pt-10 sm:px-8 sm:pb-20 sm:pt-14 lg:grid-cols-[0.92fr_1.08fr] lg:gap-14 lg:px-10">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#efd9ca] bg-white/90 px-4 py-2 text-[11px] font-bold text-[#a65a35] shadow-sm">
                <span className="size-2 rounded-full bg-[#e9783e]" />
                پلتفرم سفارش داخل کافه و رستوران
              </span>
              <h1 className="mt-7 text-[2.45rem] font-black leading-[1.45] tracking-tight text-[#202a32] sm:text-5xl sm:leading-[1.35] lg:text-[3.65rem]">
                منوی شما،
                <span className="block text-[#e9783e]">در مرکز تجربهٔ مشتری.</span>
              </h1>
              <p className="mt-6 max-w-xl text-sm leading-9 text-[#69747b] sm:text-base sm:leading-10">
                Foodly منوی دیجیتال، QR اختصاصی میزها و مدیریت سفارش‌های داخل مجموعه را در یک مسیر ساده کنار هم قرار می‌دهد؛ از انتخاب مشتری تا پیگیری تیم.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/digital-menu" className="inline-flex min-h-12 items-center justify-center rounded-full bg-[#e9783e] px-7 text-sm font-bold text-white shadow-[0_12px_28px_rgba(233,120,62,0.22)] transition hover:-translate-y-0.5 hover:bg-[#d96530]">
                  تجربهٔ منوی دیجیتال <span aria-hidden="true" className="mr-2 text-lg">←</span>
                </Link>
                <Link href="/features" className="inline-flex min-h-12 items-center justify-center rounded-full border border-[#e7ddd1] bg-white px-7 text-sm font-bold text-[#344149] transition hover:border-[#d4bba7]">
                  شناخت امکانات
                </Link>
              </div>
              <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 border-t border-[#e9e1d7] pt-6 text-xs font-semibold text-[#7c878d]">
                <span><b className="ml-2 text-[#d96a34]">✓</b>بدون نصب برنامه برای مشتری</span>
                <span><b className="ml-2 text-[#d96a34]">✓</b>ویژهٔ سفارش داخل مجموعه</span>
                <span><b className="ml-2 text-[#d96a34]">✓</b>اولویت با تلفن همراه</span>
              </div>
            </div>
            <div className="relative mx-auto w-full max-w-[430px]">
              <div className="absolute -inset-8 rounded-[4rem] bg-[radial-gradient(ellipse_at_center,rgba(231,132,79,0.18),transparent_68%)] blur-2xl" />
              <div className="relative">
                <InteractiveMenuShowcase compact />
                <div className="absolute -bottom-4 -left-2 hidden rounded-2xl border border-white/80 bg-white/95 px-4 py-3 shadow-[0_14px_40px_rgba(43,38,32,0.12)] sm:block">
                  <p className="text-[9px] text-[#929a9e]">پیش‌نمایش تعاملی</p>
                  <p className="mt-1 text-xs font-black text-[#303b40]">کافه نارنج · منوی نمونه</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="border-y border-[#eee6dc] bg-white">
          <div className="mx-auto grid max-w-7xl gap-5 px-5 py-7 sm:grid-cols-3 sm:px-8 lg:px-10">
            <div className="flex items-center gap-3 border-b border-[#f0ebe4] pb-4 sm:border-b-0 sm:border-l sm:pb-0 sm:pl-5">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#fff0e7] text-sm font-black text-[#d96a34]">01</span>
              <div><p className="text-sm font-black text-[#2c373e]">مشتری راحت انتخاب می‌کند</p><p className="mt-1 text-xs text-[#828b91]">منوی تصویری با QR میز</p></div>
            </div>
            <div className="flex items-center gap-3 border-b border-[#f0ebe4] pb-4 sm:border-b-0 sm:border-l sm:pb-0 sm:pl-5">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#eef4ed] text-sm font-black text-[#547458]">02</span>
              <div><p className="text-sm font-black text-[#2c373e]">تیم هماهنگ‌تر کار می‌کند</p><p className="mt-1 text-xs text-[#828b91]">پیگیری سفارش از صندوق تا تحویل</p></div>
            </div>
            <div className="flex items-center gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#f0f1f7] text-sm font-black text-[#68718c]">03</span>
              <div><p className="text-sm font-black text-[#2c373e]">مدیر دید روشن‌تری دارد</p><p className="mt-1 text-xs text-[#828b91]">مدیریت و گزارش در یک محیط</p></div>
            </div>
          </div>
        </section>

        <section className="bg-[#fbf8f2] py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
            <MarketingHeading
              eyebrow="مسیرهای اصلی Foodly"
              title="هر بخش، جای خودش را دارد"
              description="به‌جای یک صفحهٔ طولانی و شلوغ، هر موضوع در صفحهٔ اختصاصی خودش توضیح داده شده است."
            />
            <div className="mt-12 grid gap-4 md:grid-cols-3">
              {pathways.map((item) => (
                <Link key={item.href} href={item.href} className="group rounded-[1.7rem] border border-[#e9e1d7] bg-white p-6 transition hover:-translate-y-1 hover:border-[#efc3a8] hover:shadow-[0_18px_50px_rgba(47,37,27,0.07)] sm:p-7">
                  <span className="grid size-11 place-items-center rounded-2xl bg-[#fff0e7] text-sm font-black text-[#dc6b35]">{item.number}</span>
                  <h2 className="mt-6 text-lg font-black text-[#26323a]">{item.title}</h2>
                  <p className="mt-3 min-h-[3rem] text-sm leading-8 text-[#748087]">{item.description}</p>
                  <span className="mt-6 inline-flex items-center text-xs font-black text-[#c16035] transition group-hover:gap-2">{item.action} <span aria-hidden="true" className="mr-2">←</span></span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-[#202c32] px-5 py-16 text-white sm:px-8 sm:py-20">
          <div className="mx-auto flex max-w-7xl flex-col gap-7 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-black text-[#ffb18a]">شروع آشنایی با Foodly</p>
              <h2 className="mt-3 text-2xl font-black leading-[1.6] sm:text-3xl">اول منو را ببینید؛ بعد تصویر کامل محصول را بشناسید.</h2>
              <p className="mt-3 text-sm leading-8 text-white/65">در پیش‌نمایش کافه نارنج می‌توانید دسته‌ها، جست‌وجو، فیلترها و سبد نمونه را امتحان کنید.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/digital-menu" className="inline-flex min-h-12 items-center justify-center rounded-full bg-[#e9783e] px-7 text-sm font-bold text-white transition hover:bg-[#d96530]">مشاهدهٔ منوی دیجیتال</Link>
              <Link href="/pricing" className="inline-flex min-h-12 items-center justify-center rounded-full border border-white/20 px-7 text-sm font-bold text-white transition hover:bg-white/10">تعرفهٔ اشتراک</Link>
            </div>
          </div>
        </section>
      </main>
    </MarketingShell>
  );
}
