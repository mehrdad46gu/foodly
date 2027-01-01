import Image from "next/image";
import Link from "next/link";
import { InteractiveMenuShowcase } from "@/components/marketing/interactive-menu-showcase";
import { MarketingHeading, MarketingShell } from "@/components/marketing/marketing-chrome";

export const metadata = {
  title: "منوی دیجیتال کافه و رستوران",
  description: "پیش‌نمایش تعاملی منوی Foodly؛ نمایش تصویری محصولات، دسته‌بندی عمودی، جست‌وجو و فیلتر موجودی و قیمت.",
};

const principles = [
  ["یک منوی اصلی", "اطلاعات غذا، قیمت و موجودی یک‌بار ثبت می‌شوند و در قالب انتخاب‌شدهٔ همان رستوران نمایش داده می‌شوند."],
  ["تصویر و جزئیات محصول", "هر غذا می‌تواند تصویر، توضیح، قیمت، زمان آماده‌سازی و ایستگاه مربوط به خودش را داشته باشد."],
  ["دسته‌بندی عمودی", "مشتری بدون شلوغی و با ساختار روشن میان گروه‌های منو حرکت می‌کند."],
  ["جست‌وجو و فیلتر", "پیدا کردن محصول با جست‌وجوی نام و فیلتر دسته، قیمت و موجودی انجام می‌شود."],
  ["نمایش دقیق ناموجودی", "محصول ناموجود در دستهٔ خودش باقی می‌ماند، به انتهای فهرست می‌رود و برچسب «ناموجود» می‌گیرد."],
  ["یادداشت برای هر غذا", "مشتری می‌تواند توضیح یا درخواست مرتبط با یک قلم غذا را جداگانه ثبت کند."],
];

export default function DigitalMenuPage() {
  return (
    <MarketingShell>
      <main>
        <section className="overflow-hidden bg-[#fbf8f2] px-5 pb-12 pt-12 sm:px-8 sm:pb-16 sm:pt-16">
          <div className="mx-auto max-w-7xl">
            <div className="mx-auto max-w-3xl text-center">
              <span className="inline-flex rounded-full border border-[#efd9ca] bg-white px-4 py-2 text-[10px] font-black text-[#a65a35]">قلب تجربهٔ مشتری</span>
              <h1 className="mt-5 text-3xl font-black leading-[1.5] tracking-tight text-[#202a32] sm:text-5xl">منوی دیجیتال، فقط یک فهرست نام غذاها نیست.</h1>
              <p className="mx-auto mt-5 max-w-2xl text-sm leading-8 text-[#737d85] sm:text-base">
                یک تجربهٔ موبایلی تصویری و منظم؛ مشتری QR میز را اسکن می‌کند، محصول را می‌بیند، جزئیات را می‌خواند و سفارش داخل مجموعه را آماده می‌کند.
              </p>
            </div>
            <div className="mt-12 rounded-[2.3rem] border border-[#eee3d8] bg-white/80 px-3 py-8 shadow-[0_30px_90px_rgba(62,43,28,0.08)] sm:px-8 sm:py-12">
              <InteractiveMenuShowcase />
            </div>
            <p className="mt-4 text-center text-[10px] leading-6 text-[#9aa1a5]">کافه نارنج، تصاویر، محصولات و قیمت‌ها صرفاً دادهٔ نمایشی‌اند؛ این صفحه سفارشی به رستوران ارسال نمی‌کند.</p>
          </div>
        </section>

        <section className="bg-white py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
            <MarketingHeading eyebrow="جزئیات تجربه" title="هر انتخاب باید برای مشتری روشن باشد" description="منو به‌جای انباشتن اطلاعات، جزئیات لازم را در جای درست نمایش می‌دهد." />
            <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {principles.map(([title, body], index) => (
                <article key={title} className="rounded-[1.6rem] border border-[#eee6dc] bg-[#fffdfa] p-6 sm:p-7">
                  <span className="grid size-10 place-items-center rounded-xl bg-[#fff0e7] text-xs font-black text-[#c06035]">{String(index + 1).padStart(2, "0")}</span>
                  <h2 className="mt-5 text-base font-black text-[#29363d]">{title}</h2>
                  <p className="mt-3 text-sm leading-8 text-[#78838a]">{body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-[#f3eee6] py-20 sm:py-24">
          <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 sm:px-8 lg:grid-cols-2 lg:px-10">
            <div>
              <p className="text-xs font-black text-[#d86c37]">از دید مدیر کافه</p>
              <h2 className="mt-4 text-3xl font-black leading-[1.5] text-[#202a32]">ظاهر زیبا باید از مدیریت ساده پشتیبانی کند.</h2>
              <p className="mt-5 text-sm leading-8 text-[#737d85]">
                مدیر محتوای منو را از یک محل مدیریت می‌کند: دسته‌بندی‌ها، اطلاعات محصول، قیمت، تصویر، موجودی و قالب نمایشی. تغییرات محصول در همهٔ نمایش‌های همان رستوران یکسان باقی می‌مانند.
              </p>
              <ul className="mt-6 space-y-3 text-sm text-[#58646b]">
                <li>✓ بارگذاری لوگو و تصویر کاور</li>
                <li>✓ بارگذاری تصویر اختصاصی هر غذا</li>
                <li>✓ انتخاب یک قالب ثابت از قالب‌های آماده</li>
                <li>✓ پیش‌نمایش موبایل، تبلت و دسکتاپ</li>
              </ul>
            </div>
            <div className="relative min-h-[20rem] overflow-hidden rounded-[2rem] shadow-[0_25px_70px_rgba(58,46,35,0.15)]">
              <Image src="https://images.unsplash.com/photo-1498837167922-ddd27525d352?auto=format&fit=crop&w=1400&q=88" alt="چیدمان تصویری غذاها برای منوی کافه" fill unoptimized sizes="(max-width: 1024px) 100vw, 50vw" className="object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#182328]/55 to-transparent" />
              <p className="absolute bottom-6 right-6 text-xl font-black text-white">منوی تصویری با هویت کافه</p>
            </div>
          </div>
        </section>

        <section className="bg-[#202c32] px-5 py-16 text-white sm:px-8">
          <div className="mx-auto flex max-w-7xl flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-black text-[#ffb18a]">ادامهٔ آشنایی</p>
              <h2 className="mt-3 text-2xl font-black">منو بخشی از یک جریان کامل سفارش است.</h2>
              <p className="mt-3 text-sm leading-7 text-white/65">مراحل استفاده از QR تا تحویل سفارش را ببینید.</p>
            </div>
            <Link href="/how-it-works" className="inline-flex min-h-12 items-center justify-center rounded-full bg-[#e9783e] px-7 text-sm font-bold text-white hover:bg-[#d96530]">مشاهدهٔ نحوهٔ کار</Link>
          </div>
        </section>
      </main>
    </MarketingShell>
  );
}
