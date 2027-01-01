import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { FoodlyLogo } from "@/components/brand/foodly-logo";

type AuthShellProps = {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
};

export function AuthShell({ eyebrow, title, description, children }: AuthShellProps) {
  return (
    <main className="grid min-h-screen bg-[#fbf8f2] lg:grid-cols-[0.92fr_1.08fr]">
      <aside className="relative hidden min-h-screen overflow-hidden bg-[#202c32] lg:block">
        <div aria-hidden="true" className="absolute inset-0">
          <Image
            src="https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=1500&q=88"
            alt=""
            fill
            priority
            sizes="50vw"
            className="object-cover opacity-70"
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-[#182328] via-[#182328]/55 to-[#182328]/20" />
        <div className="relative flex min-h-screen flex-col justify-between p-10 xl:p-14">
          <Link href="/" aria-label="صفحه اصلی Foodly" className="w-fit">
            <FoodlyLogo light />
          </Link>
          <div className="max-w-lg text-white">
            <p className="text-xs font-bold text-[#ffbd99]">مدیریت ساده‌تر برای کافه‌ها</p>
            <h2 className="mt-4 text-3xl font-black leading-[1.6] xl:text-4xl">
              از منوی دیجیتال تا مدیریت سفارش، همه‌چیز در یک مسیر روشن.
            </h2>
            <p className="mt-5 text-sm leading-8 text-white/75">
              محیط مدیریت Foodly با اولویت استفاده از تلفن همراه طراحی شده است تا کارهای روزانهٔ مجموعه در دسترس و قابل پیگیری باشند.
            </p>
            <div className="mt-8 flex flex-wrap gap-2 text-[11px] font-semibold text-white/80">
              <span className="rounded-full border border-white/25 bg-white/10 px-3 py-2">منوی دیجیتال</span>
              <span className="rounded-full border border-white/25 bg-white/10 px-3 py-2">QR میزها</span>
              <span className="rounded-full border border-white/25 bg-white/10 px-3 py-2">مدیریت سفارش</span>
            </div>
          </div>
          <p className="text-[10px] text-white/55">© {new Date().getFullYear()} Foodly</p>
        </div>
      </aside>

      <section className="flex min-h-screen items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center justify-between">
            <Link href="/" aria-label="صفحه اصلی Foodly" className="lg:hidden">
              <FoodlyLogo />
            </Link>
            <Link href="/" className="mr-auto text-xs font-semibold text-[#9a6a50] transition hover:text-[#d86c37]">
              بازگشت به صفحه اصلی
            </Link>
          </div>
          <div className="rounded-[2rem] border border-[#ece5dc] bg-white p-6 shadow-[0_24px_70px_rgba(80,56,37,0.08)] sm:p-9">
            <p className="text-xs font-black text-[#dc6b35]">{eyebrow}</p>
            <h1 className="mt-3 text-2xl font-black text-[#202a32] sm:text-[1.8rem]">{title}</h1>
            <p className="mt-3 text-sm leading-8 text-[#737d85]">{description}</p>
            {children}
          </div>
          <p className="mt-6 text-center text-[10px] leading-6 text-[#a0a5a7]">
            استفاده از Foodly برای مدیران و کارکنان مجموعه‌های ثبت‌شده است.
          </p>
        </div>
      </section>
    </main>
  );
}
