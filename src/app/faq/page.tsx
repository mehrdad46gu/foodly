import Link from "next/link";
import { MarketingHeading, MarketingShell } from "@/components/marketing/marketing-chrome";

export const metadata = {
  title: "پرسش‌های متداول Foodly",
  description: "پاسخ به پرسش‌های رایج درباره منوی دیجیتال، QR میزها، سفارش‌ها، کارکنان و اشتراک Foodly.",
};

const questions = [
  ["آیا مشتری باید برنامه‌ای نصب کند؟", "خیر. مشتری QR روی میز را اسکن می‌کند و منو در مرورگر تلفن همراه باز می‌شود."],
  ["آیا مشتری می‌تواند از خانه سفارش ثبت کند؟", "خیر. محدودهٔ نسخهٔ اول سفارش داخل مجموعه است و ثبت سفارش به QR معتبر میز نیاز دارد."],
  ["آیا مشتری می‌تواند قالب منو را انتخاب کند؟", "خیر. مدیر یک قالب آماده برای مجموعه انتخاب می‌کند و تمام مشتریان همان قالب را می‌بینند."],
  ["اگر یک غذا ناموجود باشد چه اتفاقی می‌افتد؟", "غذا در دستهٔ خودش باقی می‌ماند، به انتهای فهرست همان دسته منتقل می‌شود و با برچسب ناموجود نمایش داده می‌شود؛ امکان افزودن آن غیرفعال است."],
  ["آیا می‌توان برای هر غذا توضیح جداگانه نوشت؟", "بله. یادداشت مشتری به هر قلم غذا وابسته است تا توضیحات مربوط به همان محصول برای تیم قابل مشاهده باشد."],
  ["آیا سفارش مستقیماً به آشپزخانه می‌رود؟", "خیر. سفارش جدید ابتدا فقط در صف صندوق دیده می‌شود. پس از تأیید صندوق، اقلام به ایستگاه‌های مربوط ارسال می‌شوند."],
  ["آیا Foodly سفارش بیرون‌بر و ارسال دارد؟", "خیر. این قابلیت‌ها خارج از محدودهٔ نسخهٔ اول هستند."],
  ["آیا مشتری هنگام سفارش غذا پرداخت آنلاین دارد؟", "خیر. پرداخت آنلاین غذا وجود ندارد. درگاه فقط برای اشتراک مجموعه در نظر گرفته شده است و هنوز فعال نشده."],
  ["اشتراک پایه چقدر است؟", "قیمت پایهٔ یک‌ماهه ۳۰۰٬۰۰۰ تومان است. قیمت دوره‌های سه و شش‌ماهه از تنظیمات مرکزی تعیین می‌شود."],
  ["چرا ثبت‌نام پیامکی ممکن است در دسترس نباشد؟", "ارائه‌دهندهٔ پیامک و مسیر OTP هنوز فعال نشده‌اند. تا تکمیل و آزمون اتصال، ثبت‌نام و برخی مسیرهای بازیابی در دسترس کامل نیستند."],
];

export default function FAQPage() {
  return (
    <MarketingShell>
      <main>
        <section className="bg-[#fbf8f2] px-5 py-16 sm:px-8 sm:py-20">
          <div className="mx-auto max-w-5xl">
            <MarketingHeading eyebrow="راهنمای سریع" title="پرسش‌های متداول" description="پاسخ‌ها بر اساس محدوده و تصمیم‌های ثبت‌شدهٔ محصول Foodly نوشته شده‌اند." />
            <div className="mt-12 space-y-3">
              {questions.map(([question, answer], index) => (
                <details key={question} className="group rounded-2xl border border-[#e9e1d7] bg-white px-5 py-4 open:shadow-sm sm:px-6">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-bold text-[#303b40] marker:hidden">
                    <span><span className="ml-3 text-[10px] font-black text-[#c16a3f]">{String(index + 1).padStart(2, "0")}</span>{question}</span>
                    <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-[#fff0e7] text-lg text-[#d86c37] transition group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-4 border-t border-[#f0ebe4] pt-4 text-sm leading-8 text-[#737d85]">{answer}</p>
                </details>
              ))}
            </div>
            <div className="mt-10 rounded-[1.7rem] bg-[#202c32] p-6 text-white sm:p-8">
              <h2 className="text-xl font-black">برای آشنایی بیشتر</h2>
              <p className="mt-3 text-sm leading-7 text-white/65">صفحات امکانات و نحوهٔ کار، مسیر محصول را با جزئیات نشان می‌دهند.</p>
              <div className="mt-5 flex flex-wrap gap-3"><Link href="/features" className="rounded-full bg-[#e9783e] px-6 py-3 text-xs font-bold text-white">امکانات</Link><Link href="/how-it-works" className="rounded-full border border-white/20 px-6 py-3 text-xs font-bold text-white">نحوهٔ کار</Link></div>
            </div>
          </div>
        </section>
      </main>
    </MarketingShell>
  );
}
