import type { ReactNode } from "react";
import Link from "next/link";
import { getCurrentUserContext } from "@/lib/auth/context";
import { logoutAction } from "./actions";
import { FoodlyLogo } from "@/components/brand/foodly-logo";
import { NotificationCenter } from "@/components/dashboard/notification-center";

export const dynamic = "force-dynamic";
const roleNames: Record<string, string> = { manager: "مدیر رستوران", cashier: "صندوق‌دار", station: "کارمند ایستگاه" };
const navigation = [
  { href: "/dashboard", label: "نمای کلی", icon: "⌂", roles: ["manager", "cashier", "station"] },
  { href: "/dashboard/menu", label: "مدیریت منو", icon: "▤", roles: ["manager", "cashier"] },
  { href: "/dashboard/tables", label: "میزها و QR", icon: "▦", roles: ["manager", "cashier"] },
  { href: "/dashboard/orders", label: "سفارش‌ها", icon: "≋", roles: ["manager", "cashier"] },
  { href: "/dashboard/inventory", label: "موجودی انبار", icon: "▣", roles: ["manager", "cashier"] },
  { href: "/dashboard/reports", label: "گزارش‌ها", icon: "▥", roles: ["manager", "cashier"] },
  { href: "/dashboard/reviews", label: "نظر مشتریان", icon: "☆", roles: ["manager"] },
  { href: "/dashboard/announcements", label: "اطلاعیه‌های رسمی", icon: "▣", roles: ["manager"] },
  { href: "/dashboard/station", label: "ایستگاه آماده‌سازی", icon: "♨", roles: ["station"] },
  { href: "/dashboard/settings", label: "ظاهر و ساعات کاری", icon: "✳", roles: ["manager", "cashier"] },
  { href: "/dashboard/staff", label: "کارکنان", icon: "♧", roles: ["manager"] },
  { href: "/dashboard/devices", label: "دستگاه‌ها", icon: "▣", roles: ["manager", "cashier", "station"] },
];

export default async function DashboardLayout({ children }: Readonly<{ children: ReactNode }>) {
  const context = await getCurrentUserContext();
  const role = context.membership.role;
  const items = navigation.filter((item) => item.roles.includes(role));
  return (
    <div className="min-h-screen bg-[#f7f5f0] text-[#202a32]">
      <div className="mx-auto flex min-h-screen max-w-[1600px]">
        <aside className="hidden w-[260px] shrink-0 border-l border-[#ebe5dc] bg-white px-5 py-7 lg:flex lg:flex-col">
          <Link href="/dashboard" className="mb-9 inline-flex"><FoodlyLogo /></Link>
          <div className="mb-6 rounded-2xl bg-[#fbf4ec] p-4">
            <p className="text-[11px] font-semibold text-[#9a7560]">فضای کاری</p>
            <p className="mt-2 truncate text-sm font-black">{context.restaurant.name}</p>
            <p className="mt-1 text-[11px] text-[#8b9296]">{roleNames[role] ?? "عضو رستوران"}</p>
          </div>
          <p className="mb-3 px-3 text-[10px] font-bold tracking-wider text-[#a3a8a8]">مدیریت مجموعه</p>
          <nav className="space-y-1.5" aria-label="ناوبری پنل">
            {items.map((item) => <Link key={item.href} href={item.href}
              className={"flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition " +
                (item.href === "/dashboard" ? "bg-[#fff0e6] text-[#c45e30]" : "text-[#66717a] hover:bg-[#f8f6f2] hover:text-[#29343c]")}>
              <span className="grid size-8 place-items-center rounded-lg bg-white text-base shadow-sm">{item.icon}</span>{item.label}
            </Link>)}
          </nav>
          <div className="mt-auto rounded-2xl bg-[#202a32] p-4 text-white">
            <p className="text-xs font-bold">Foodly</p><p className="mt-2 text-[11px] leading-6 text-white/60">محیط مدیریت سفارش، منو، انبار و گزارش‌های رستوران</p>
            <Link href="/" className="mt-3 inline-flex text-[11px] font-semibold text-[#ffb58f]">مشاهده سایت اصلی ←</Link>
          </div>
        </aside>
        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 border-b border-[#ebe5dc] bg-white/90 backdrop-blur-xl">
            <div className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-7">
              <div className="flex items-center gap-3 lg:hidden">
                <Link href="/dashboard"><FoodlyLogo compact /></Link>
                <div className="min-w-0"><p className="truncate text-sm font-black">{context.restaurant.name}</p><p className="text-[10px] text-[#899197]">{roleNames[role] ?? "عضو رستوران"}</p></div>
              </div>
              <div className="hidden lg:block"><p className="text-xs text-[#8a9297]">پنل مدیریت</p><p className="mt-1 text-sm font-bold">روز خوبی برای مدیریت بهتر مجموعه است.</p></div>
              <div className="flex items-center gap-2">
                <NotificationCenter role={role} />
                {role === "manager" && <Link href="/subscription" className="rounded-full border border-[#eee2d8] px-3 py-2 text-[11px] font-bold text-[#8d573b] hover:bg-[#fff8f2]">اشتراک</Link>}
                <form action={logoutAction}><button type="submit" className="rounded-full bg-[#202a32] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#34434d]">خروج</button></form>
              </div>
            </div>
            <nav className="flex gap-1 overflow-x-auto border-t border-[#f1ede7] px-3 py-2 lg:hidden" aria-label="ناوبری موبایل">
              {items.map((item) => <Link key={item.href} href={item.href} className="shrink-0 rounded-full px-3 py-2 text-[11px] font-semibold text-[#647078] hover:bg-[#fff0e6] hover:text-[#bd5b2e]">{item.label}</Link>)}
            </nav>
          </header>
          <main className="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-7 sm:py-8 lg:px-10 lg:py-10">{children}</main>
        </div>
      </div>
    </div>
  );
}
