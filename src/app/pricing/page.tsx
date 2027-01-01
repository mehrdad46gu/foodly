import Link from "next/link";
import { MarketingHeading, MarketingShell } from "@/components/marketing/marketing-chrome";

export const metadata = {
  title: "تعرفه اشتراک Foodly",
  description: "تعرفه پایه اشتراک ماهانه Foodly برای منوی دیجیتال و مدیریت سفارش داخل کافه و رستوران.",
};

const included = [
  "منوی دیجیتال و دسته‌بندی محصولات",
  "QR اختصاصی برای هر میز",
  "سبد سفارش و پیگیری سفارش داخل مجموعه",
  "مدیریت صندوق و ایستگاه‌های آماده‌سازی",
  "مدیریت نقش‌ها و دسترسی کارکنان",
  "گزارش‌های عملیاتی و مالی متناسب با نقش",
];

export default function PricingPage() {
  return (
    <MarketingShell>
      <main>
        <section className="bg-[#fbf8f2] px-5 py-16 sm:px-8 sm:py-20">
          <div className="mx-auto max-w-7xl">
            <MarketingHeading eyebrow="اشتراک شفاف" title="امکانات اصلی، در یک اشتراک" description="پرداخت مربوط به استفادهٔ مدیر مجموعه از Foodly است؛ مشتری برای ثبت سفارش غذا پرداخت آنلاین انجام نمی‌دهد." />
            <div className="mx-auto mt-12 grid max-w-5xl gap-6 lg:grid-cols-[1fr_0.85fr]">
              <div className="rounded-[2rem] border border-[#eadccf] bg-white p-7 shadow-[0_22px_65px_rgba(80,56,37,0.07)] sm:p-9">
                <p className="text-sm font-black text-[#c16035]">اشتراک پایه</p>
                <div className="mt-5 flex items-end gap-2"><span className="text-5xl font-black tracking-tight text-[#202a32]">۳۰۰٬۰۰۰</span><span className="pb-2 text-sm font-bold text-[#737d85]">تومان / ماه</span></div>
                <p className="mt-3 text-xs leading-6 text-[#91999e]">قیمت پایهٔ یک‌ماهه طبق تصمیم محصول. قیمت دوره‌های طولانی‌تر باید از پنل مرکزی تنظیم شود.</p>
                <div className="my-7 h-px bg-[#eee6dc]" />
                <ul className="grid gap-4 sm:grid-cols-2">{included.map((feature) => <li key={feature} className="flex items-start gap-2 text-xs leading-6 text-[#556168]"><span className="font-black text-[#d86c37]">✓</span>{feature}</li>)}</ul>
                <div className="mt-8 rounded-2xl bg-[#fff5ed] p-4 text-xs leading-7 text-[#9b5a39]">اتصال پرداخت آنلاین و فعال‌سازی ثبت‌نام پیامکی هنوز انجام نشده است؛ بنابراین این صفحه اعلام تعرفه است، نه تأیید فعال‌بودن خرید.</div>
              </div>
              <aside className="rounded-[2rem] bg-[#202c32] p-7 text-white sm:p-9">
                <p className="text-xs font-black text-[#ffb18a]">قبل از شروع</p>
                <h2 className="mt-4 text-2xl font-black leading-[1.5]">ابتدا تجربهٔ منو را ببینید.</h2>
                <p className="mt-4 text-sm leading-8 text-white/65">منوی دیجیتال مهم‌ترین نقطهٔ تماس مشتری با Foodly است. پیش‌نمایش تعاملی کافه نارنج کمک می‌کند پیش از بررسی اشتراک، تجربهٔ مشتری را لمس کنید.</p>
                <Link href="/digital-menu" className="mt-8 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-[#e9783e] px-5 text-sm font-bold text-white hover:bg-[#d96530]">مشاهدهٔ منوی دیجیتال</Link>
              </aside>
            </div>
          </div>
        </section>
      </main>
    </MarketingShell>
  );
}
