import Link from "next/link";
import { MarketingHeading, MarketingShell } from "@/components/marketing/marketing-chrome";

export const metadata = {
  title: "امکانات Foodly",
  description: "منوی دیجیتال، QR میزها، مدیریت سفارش، ایستگاه‌های آماده‌سازی، دسترسی کارکنان و گزارش‌های Foodly.",
};

const featureGroups = [
  { number: "01", title: "منوی دیجیتال و مدیریت محصولات", description: "دسته‌بندی، تصویر، توضیح، قیمت و وضعیت موجودی هر محصول را از یک محیط مدیریت کنید.", points: ["قالب‌های نمایشی ثابت", "پیش‌نمایش موبایل، تبلت و دسکتاپ", "جست‌وجو و فیلتر منوی مشتری"] },
  { number: "02", title: "میزها و QR اختصاصی", description: "برای هر میز یک QR مستقل تعریف کنید تا مشتری از همان میز وارد منو و فرایند سفارش شود.", points: ["مدیریت میزها از پنل", "امکان غیرفعال‌سازی و انتقال QR", "گروه‌بندی سفارش‌ها بر اساس میز"] },
  { number: "03", title: "صف صندوق و کنترل سفارش", description: "سفارش تازه ابتدا در صندوق بررسی می‌شود؛ تا پیش از تأیید صندوق، برای ایستگاه آماده‌سازی ارسال نمی‌شود.", points: ["تأیید یا رد سفارش با دلیل", "ثبت تحویل نهایی", "تاریخچه و وضعیت قابل پیگیری"] },
  { number: "04", title: "ایستگاه‌های آماده‌سازی", description: "هر ایستگاه فقط اقلام اختصاص‌یافته به خودش را می‌بیند و وضعیت آماده‌شدن را به صندوق منتقل می‌کند.", points: ["دسترسی محدود به ایستگاه", "تاریخچهٔ سفارش‌های همان ایستگاه", "یادداشت‌های مرتبط با غذای هر سفارش"] },
  { number: "05", title: "کارکنان و سطح دسترسی", description: "مدیر می‌تواند اعضای تیم را بر اساس نقش و مسئولیت عملیاتی مدیریت کند.", points: ["مدیر و صندوق‌دار", "کارکنان ایستگاه", "حفظ سوابق پس از حذف دسترسی"] },
  { number: "06", title: "گزارش‌ها و موجودی", description: "گزارش فروش بر مبنای سفارش‌های تحویل‌شده و تغییرات موجودی با ثبت گردش قابل پیگیری هستند.", points: ["گزارش فروش و سفارش", "هشدار کمبود موجودی", "تاریخچهٔ ورود، خروج و اصلاح"] },
];

export default function FeaturesPage() {
  return (
    <MarketingShell>
      <main>
        <section className="bg-[#fbf8f2] px-5 py-16 sm:px-8 sm:py-20">
          <div className="mx-auto max-w-7xl">
            <MarketingHeading eyebrow="امکانات محصول" title="ابزارهای روزمرهٔ کافه، در یک جریان منظم" description="Foodly برای سفارش داخل مجموعه ساخته شده است؛ از نمایش منو تا آماده‌سازی و ثبت تحویل سفارش." />
            <div className="mt-14 grid gap-4 lg:grid-cols-2">
              {featureGroups.map((item) => (
                <article key={item.number} className="rounded-[1.8rem] border border-[#e9e1d7] bg-white p-6 sm:p-8">
                  <div className="flex items-center justify-between">
                    <span className="grid size-11 place-items-center rounded-2xl bg-[#fff0e7] text-sm font-black text-[#c06035]">{item.number}</span>
                    <span className="text-[10px] font-bold text-[#a0a5a7]">FOODLY PLATFORM</span>
                  </div>
                  <h2 className="mt-6 text-xl font-black text-[#26323a]">{item.title}</h2>
                  <p className="mt-3 text-sm leading-8 text-[#737d85]">{item.description}</p>
                  <ul className="mt-5 grid gap-2 sm:grid-cols-2">
                    {item.points.map((point) => <li key={point} className="rounded-xl bg-[#fbf8f2] px-3 py-3 text-xs font-semibold text-[#657179]"><span className="ml-2 text-[#d86c37]">✓</span>{point}</li>)}
                  </ul>
                  {item.number === "01" && <Link href="/digital-menu" className="mt-6 inline-flex text-xs font-black text-[#bd6136]">دیدن پیش‌نمایش منو ←</Link>}
                </article>
              ))}
            </div>
          </div>
        </section>
        <section className="bg-[#202c32] px-5 py-16 text-white sm:px-8">
          <div className="mx-auto flex max-w-7xl flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div><h2 className="text-2xl font-black">می‌خواهید جریان کار را مرحله‌به‌مرحله ببینید؟</h2><p className="mt-3 text-sm leading-7 text-white/65">از اسکن QR تا آماده‌شدن سفارش را مرور کنید.</p></div>
            <Link href="/how-it-works" className="inline-flex min-h-12 items-center justify-center rounded-full bg-[#e9783e] px-7 text-sm font-bold text-white">نحوهٔ کار Foodly</Link>
          </div>
        </section>
      </main>
    </MarketingShell>
  );
}
