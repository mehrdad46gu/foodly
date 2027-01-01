"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { FoodlyLogo } from "@/components/brand/foodly-logo";

const links = [
  { href: "/digital-menu", label: "منوی دیجیتال" },
  { href: "/features", label: "امکانات" },
  { href: "/how-it-works", label: "نحوه کار" },
  { href: "/pricing", label: "تعرفه‌ها" },
  { href: "/faq", label: "پرسش‌ها" },
];

export function MarketingHeader() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-[#eee6dc]/90 bg-[#fbf8f2]/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-7 lg:px-10">
        <Link href="/" aria-label="صفحه اصلی Foodly" className="shrink-0">
          <FoodlyLogo />
        </Link>
        <nav aria-label="ناوبری اصلی" className="hidden items-center gap-6 lg:flex">
          {links.map((link) => (
            <Link key={link.href} href={link.href} className="text-xs font-bold text-[#68737a] transition hover:text-[#d86c37]">
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/login" className="inline-flex min-h-10 items-center justify-center rounded-full border border-[#e6d8ca] bg-white px-4 text-xs font-bold text-[#344149] transition hover:border-[#e9783e] sm:px-5">
            ورود
          </Link>
          <Link href="/register" className="hidden min-h-10 items-center justify-center rounded-full bg-[#e9783e] px-5 text-xs font-bold text-white shadow-[0_8px_20px_rgba(233,120,62,0.2)] transition hover:bg-[#d96530] sm:inline-flex">
            شروع همکاری
          </Link>
          <button
            type="button"
            aria-label={open ? "بستن فهرست" : "بازکردن فهرست"}
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
            className="grid size-10 place-items-center rounded-full border border-[#e6d8ca] bg-white text-lg text-[#344149] lg:hidden"
          >
            {open ? "×" : "☰"}
          </button>
        </div>
      </div>
      <nav aria-label="ناوبری موبایل" className="mx-auto flex max-w-7xl gap-5 overflow-x-auto px-4 pb-3 text-[11px] font-bold text-[#68737a] [scrollbar-width:none] lg:hidden sm:px-7">
        {links.map((link) => (
          <Link key={link.href} href={link.href} className="shrink-0 transition hover:text-[#d86c37]">
            {link.label}
          </Link>
        ))}
      </nav>
      {open && (
        <div className="border-t border-[#eee6dc] bg-white px-4 py-3 lg:hidden">
          <div className="mx-auto grid max-w-7xl grid-cols-2 gap-2 sm:grid-cols-3">
            {links.map((link) => (
              <Link key={link.href} href={link.href} onClick={() => setOpen(false)} className="rounded-xl bg-[#fbf8f2] px-4 py-3 text-xs font-bold text-[#46525a]">
                {link.label}
              </Link>
            ))}
            <Link href="/register" onClick={() => setOpen(false)} className="rounded-xl bg-[#fff0e7] px-4 py-3 text-xs font-bold text-[#bf5d31]">
              شروع همکاری
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}

export function MarketingFooter() {
  return (
    <footer className="border-t border-[#e9e1d7] bg-[#f6f1e9]">
      <div className="mx-auto grid max-w-7xl gap-8 px-5 py-10 sm:px-8 md:grid-cols-[1.2fr_1fr] lg:px-10">
        <div>
          <Link href="/" aria-label="صفحه اصلی Foodly"><FoodlyLogo /></Link>
          <p className="mt-4 max-w-lg text-xs leading-7 text-[#7d878d]">
            Foodly؛ منوی دیجیتال و مدیریت سفارش‌های داخل کافه و رستوران، با اولویت تجربهٔ تلفن همراه.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-x-5 gap-y-3 text-xs font-bold text-[#68737a] sm:grid-cols-3">
          {links.map((link) => <Link key={link.href} href={link.href} className="hover:text-[#d86c37]">{link.label}</Link>)}
          <Link href="/login" className="hover:text-[#d86c37]">ورود</Link>
          <Link href="/register" className="hover:text-[#d86c37]">ثبت‌نام</Link>
        </div>
      </div>
      <div className="border-t border-[#e9e1d7] px-5 py-4 text-center text-[10px] text-[#929a9e]">
        © {new Date().getFullYear()} Foodly. تمامی حقوق محفوظ است.
      </div>
    </footer>
  );
}

export function MarketingShell({ children }: { children: ReactNode }) {
  return (
    <>
      <MarketingHeader />
      {children}
      <MarketingFooter />
    </>
  );
}

export function MarketingHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return (
    <div className="mx-auto max-w-3xl text-center">
      <p className="text-xs font-black tracking-wide text-[#d86c37]">{eyebrow}</p>
      <h2 className="mt-4 text-3xl font-black leading-[1.5] tracking-tight text-[#202a32] sm:text-4xl">{title}</h2>
      <p className="mt-4 text-sm leading-8 text-[#737d85] sm:text-base">{description}</p>
    </div>
  );
}
