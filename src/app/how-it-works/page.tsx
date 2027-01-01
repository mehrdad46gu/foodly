import Link from "next/link";
import { MarketingHeading, MarketingShell } from "@/components/marketing/marketing-chrome";

export const metadata = {
  title: "نحوه کار Foodly",
  description: "مسیر سفارش داخل کافه با Foodly از تعریف میز و QR تا تأیید صندوق و تحویل نهایی.",
};

const steps = [
  ["01", "میزها را تعریف کنید", "مدیر میزهای مجموعه را در پنل ایجاد می‌کند و برای هر میز QR اختصاصی می‌سازد."],
  ["02", "منو را آماده کنید", "دسته‌بندی‌ها، تصاویر، توضیحات، قیمت و موجودی محصولات در منوی واحد رستوران ثبت می‌شوند."],
  ["03", "مشتری QR میز را اسکن می‌کند", "منو در مرورگر تلفن همراه باز می‌شود. مشتری بدون نصب برنامه، محصولات را بررسی و انتخاب می‌کند."],
  ["04", "سبد و یادداشت غذا تکمیل می‌شود", "مشتری اقلام موردنظر را به سبد اضافه می‌کند و برای هر غذا می‌تواند یادداشت جداگانه بنویسد."],
  ["05", "صندوق سفارش را بررسی می‌کند", "سفارش تازه ابتدا در صف صندوق قرار می‌گیرد. صندوق‌دار آن را تأیید یا با دلیل رد می‌کند."],
  ["06", "ایستگاه‌ها آماده‌سازی را انجام می‌دهند", "پس از تأیید صندوق، هر ایستگاه اقلام مربوط به خودش را می‌بیند و وضعیت آماده‌شدن را ثبت می‌کند."],
  ["07", "صندوق تحویل نهایی را ثبت می‌کند", "وقتی اقلام لازم آماده شدند، صندوق سفارش را تا تحویل به مشتری پیگیری و نتیجه را ثبت می‌کند."],
];

export default function HowItWorksPage() {
  return (
    <MarketingShell>
      <main>
        <section className="bg-[#fbf8f2] px-5 py-16 sm:px-8 sm:py-20">
          <div className="mx-auto max-w-7xl">
            <MarketingHeading eyebrow="جریان واقعی کار" title="از QR روی میز تا تحویل سفارش" description="مراحل طوری مرتب شده‌اند که مشتری مسیر ساده‌ای داشته باشد و تیم رستوران بداند هر سفارش در اختیار چه بخشی است." />
            <div className="relative mx-auto mt-14 max-w-4xl">
              <div aria-hidden="true" className="absolute bottom-7 right-[21px] top-7 hidden w-px bg-[#e8c9b4] sm:block" />
              <div className="space-y-4">
                {steps.map(([number, title, description]) => (
                  <article key={number} className="relative flex gap-4 rounded-[1.5rem] border border-[#e9e1d7] bg-white p-5 shadow-[0_8px_28px_rgba(47,37,27,0.035)] sm:gap-6 sm:p-6">
                    <span className="relative z-10 grid size-11 shrink-0 place-items-center rounded-2xl bg-[#e9783e] text-xs font-black text-white shadow-[0_8px_20px_rgba(233,120,62,0.2)]">{number}</span>
                    <div><h2 className="text-base font-black text-[#29363d]">{title}</h2><p className="mt-2 text-sm leading-8 text-[#778289]">{description}</p></div>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>
        <section className="bg-[#f3eee6] px-5 py-16 sm:px-8">
          <div className="mx-auto max-w-7xl text-center">
            <h2 className="text-2xl font-black text-[#27343a]">یک نقطهٔ کنترل مهم در جریان سفارش</h2>
            <p className="mx-auto mt-4 max-w-2xl text-sm leading-8 text-[#737d85]">سفارش پیش از تأیید صندوق وارد صف ایستگاه‌های آماده‌سازی نمی‌شود. این نقطهٔ کنترل، بخشی از منطق اصلی Foodly است.</p>
            <Link href="/features" className="mt-6 inline-flex min-h-11 items-center justify-center rounded-full border border-[#decebf] bg-white px-6 text-xs font-black text-[#a85a35]">مرور امکانات</Link>
          </div>
        </section>
      </main>
    </MarketingShell>
  );
}
