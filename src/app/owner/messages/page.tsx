import Link from "next/link";
import { requireFoodlyOwner } from "@/lib/subscriptions/owner";
import { SmsOutboxMonitor } from "@/components/owner/sms-outbox-monitor";

export const dynamic = "force-dynamic";

type OutboxRow = {
  id: string;
  event_type: "order_confirmed" | "order_ready" | "subscription_three_days" | "subscription_one_hour";
  event_key: string;
  payload: Record<string, unknown> | null;
  scheduled_for: string;
  available_at: string;
  status: "pending" | "processing" | "sent" | "failed" | "cancelled" | "suppressed";
  attempts: number;
  max_attempts: number;
  last_error_code: string | null;
  provider_message_id: string | null;
  sent_at: string | null;
  created_at: string;
  order_id: string | null;
  subscription_id: string | null;
};

export default async function OwnerSmsOutboxPage() {
  const { admin, profile } = await requireFoodlyOwner();
  const { data, error } = await admin
    .from("sms_outbox")
    .select("id, event_type, event_key, payload, scheduled_for, available_at, status, attempts, max_attempts, last_error_code, provider_message_id, sent_at, created_at, order_id, subscription_id")
    .order("created_at", { ascending: false })
    .limit(300);

  const rows = ((data ?? []) as OutboxRow[]).map((row) => ({
    ...row,
    payload: row.payload && typeof row.payload === "object" && !Array.isArray(row.payload)
      ? row.payload
      : {},
  }));

  return (
    <main className="min-h-screen bg-[#f5f2ec] px-4 py-6 text-[#202a32] sm:px-7 sm:py-9">
      <div className="mx-auto max-w-[1320px]">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link href="/" className="text-2xl font-black tracking-tight text-[#202a32]">foodly<span className="text-[#ef783d]">.</span></Link>
            <p className="mt-1 text-[11px] text-[#858d92]">عملیات پیامک‌ها · فضای مالک مرکزی · {profile.full_name ?? "مالک Foodly"}</p>
          </div>
          <nav className="flex flex-wrap items-center gap-2">
            <Link href="/owner" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72] transition hover:border-[#edb18f]">داشبورد مرکزی</Link>
            <Link href="/owner/restaurants" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72] transition hover:border-[#edb18f]">کسب‌وکارها</Link>
            <Link href="/owner/subscriptions" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72] transition hover:border-[#edb18f] hover:text-[#b65b31]">اشتراک‌ها و پرداخت‌ها</Link>
            <Link href="/owner/reviews" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72] transition hover:border-[#edb18f] hover:text-[#b65b31]">رسیدگی به گزارش‌ها</Link>
                      <Link href="/owner/announcements" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72] transition hover:border-[#edb18f]">اطلاعیه‌های رسمی</Link>
          <Link href="/owner/finance" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72] transition hover:border-[#edb18f]">گزارش مالی</Link>
          </nav>
        </header>
        <SmsOutboxMonitor rows={rows} initialError={Boolean(error)} />
      </div>
    </main>
  );
}
