import type { ReactNode } from "react";
import Link from "next/link";
import { getCurrentUserContext } from "@/lib/auth/context";
import { logoutAction } from "./actions";

// The authenticated workspace depends on the request cookies and Supabase session.
export const dynamic = "force-dynamic";

const roleNames: Record<string, string> = {
  manager: "مدیر رستوران",
  cashier: "صندوق‌دار",
  station: "کارمند ایستگاه",
};

export default async function DashboardLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  const context = await getCurrentUserContext();

  return (
    <div className="min-h-screen bg-[#f7f4ee]">
      <header className="border-b border-[#e9e2d8] bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <div className="flex items-center gap-4">
            <Link href="/dashboard" className="text-xl font-black tracking-tight text-[#202a32]">
              foodly<span className="text-[#ef783d]">.</span>
            </Link>
            <span className="hidden h-7 w-px bg-[#ece6dd] sm:block" />
            <div>
              <p className="text-sm font-bold text-[#303a42]">{context.restaurant.name}</p>
              <p className="mt-1 text-[11px] text-[#858d93]">{roleNames[context.membership.role] ?? "عضو رستوران"}</p>
            </div>
          </div>

          <nav aria-label="ناوبری پنل" className="flex flex-wrap items-center gap-2 text-xs font-semibold sm:gap-3">
            <Link href="/dashboard" className="rounded-full px-3 py-2 text-[#5e6971] hover:bg-[#fff3eb] hover:text-[#bd5b2e]">نمای کلی</Link>
            {context.membership.role === "manager" && <Link href="/subscription" className="rounded-full px-3 py-2 text-[#5e6971] hover:bg-[#fff3eb] hover:text-[#bd5b2e]">اشتراک و فاکتورها</Link>}
            {context.membership.role === "manager" && (
              <Link href="/dashboard/staff" className="rounded-full px-3 py-2 text-[#5e6971] hover:bg-[#fff3eb] hover:text-[#bd5b2e]">کارکنان</Link>
            )}
            <Link href="/dashboard/devices" className="rounded-full px-3 py-2 text-[#5e6971] hover:bg-[#fff3eb] hover:text-[#bd5b2e]">دستگاه‌ها</Link>
            <form action={logoutAction}>
              <button type="submit" className="rounded-full border border-[#f0d7c8] px-3 py-2 text-[#b9562d] hover:bg-[#fff5ef]">خروج</button>
            </form>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-10">
        {children}
      </main>
    </div>
  );
}
