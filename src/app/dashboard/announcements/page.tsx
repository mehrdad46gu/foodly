import { redirect } from "next/navigation";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getCurrentUserContext } from "@/lib/auth/context";
import { markFoodlyAnnouncementReadAction } from "./actions";
import { AnnouncementInboxRefresh } from "./refresh";

export const dynamic = "force-dynamic";

type InboxRow = {
  recipient_id: string;
  announcement_id: string;
  title: string;
  body: string;
  audience: string;
  published_at: string;
  read_at: string | null;
  received_at: string;
};

function dateLabel(value: string) {
  return new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Tehran",
  }).format(new Date(value));
}

const audienceLabels: Record<string, string> = {
  all_restaurants: "اطلاعیهٔ عمومی Foodly",
  active_restaurants: "ویژهٔ رستوران‌های فعال",
  active_subscriptions: "ویژهٔ اشتراک‌های فعال",
};

export default async function RestaurantAnnouncementInboxPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const context = await getCurrentUserContext();
  if (context.membership.role !== "manager") redirect("/no-access");

  const query = await searchParams;
  const admin = createSupabaseAdminClient();

  // Scheduled items are materialized by a trusted server-side function before
  // the manager inbox is read. The page refreshes while open, but this is not
  // a background push or SMS delivery channel.
  const dueResult = await admin.rpc("publish_due_foodly_announcements", { p_limit: 50 });
  const { data, error } = await context.supabase.rpc("list_my_foodly_announcements", {
    p_limit: 100,
  });
  const announcements = Array.isArray(data) ? data as InboxRow[] : [];
  const unreadCount = announcements.filter((announcement) => !announcement.read_at).length;

  return (
    <div className="space-y-6">
      <AnnouncementInboxRefresh />
      <header className="relative overflow-hidden rounded-[1.7rem] bg-[#202a32] px-5 py-7 text-white sm:px-8 sm:py-9">
        <div aria-hidden="true" className="pointer-events-none absolute -left-12 -top-20 size-64 rounded-full border-[34px] border-white/[.04]" />
        <div className="relative">
          <p className="text-[10px] font-black tracking-[.22em] text-[#ffb58f]">FOODLY · OFFICIAL UPDATES</p>
          <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-2xl font-black sm:text-3xl">اطلاعیه‌های رسمی Foodly</h1>
              <p className="mt-3 max-w-2xl text-xs leading-7 text-white/65">
                اطلاعیه‌های مربوط به سرویس، تغییرات و پیام‌های رسمی را از اینجا دریافت کنید.
                این صندوق فقط برای مدیر اصلی رستوران فعال است.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
              <p className="text-[10px] text-white/55">خوانده‌نشده</p>
              <p className="mt-1 text-2xl font-black tabular-nums">{unreadCount.toLocaleString("fa-IR")}</p>
            </div>
          </div>
        </div>
      </header>

      {query.error === "read" && (
        <p role="alert" className="rounded-xl border border-[#efcfc4] bg-[#fff5f1] px-4 py-3 text-xs text-[#a24d35]">
          ثبت وضعیت خواندن انجام نشد. صفحه را تازه‌سازی کنید.
        </p>
      )}
      {query.success === "read" && (
        <p role="status" className="rounded-xl border border-[#d9e8d9] bg-white px-4 py-3 text-xs text-[#42684a]">
          وضعیت اطلاعیه به‌روزرسانی شد.
        </p>
      )}
      {(error || dueResult.error) && (
        <p role="alert" className="rounded-xl border border-[#efcfc4] bg-[#fff5f1] px-4 py-3 text-xs leading-6 text-[#a24d35]">
          دریافت صندوق یا پردازش اطلاعیه‌های سررسیدشده با خطا روبه‌رو شد. صفحه را دوباره بارگذاری کنید.
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-black">صندوق اطلاعیه‌ها</h2>
          <p className="mt-1 text-[11px] text-[#899197]">جدیدترین پیام‌ها در ابتدا نمایش داده می‌شوند.</p>
        </div>
        <span className="rounded-full border border-[#e7e0d7] bg-white px-3 py-1.5 text-[10px] font-bold text-[#727d84]">
          {announcements.length.toLocaleString("fa-IR")} اطلاعیه
        </span>
      </div>

      {announcements.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-[#ddd5ca] bg-white p-10 text-center">
          <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-[#fff0e6] text-2xl text-[#d66b37]">✳</div>
          <h2 className="mt-4 text-sm font-black text-[#39464e]">اطلاعیهٔ جدیدی وجود ندارد</h2>
          <p className="mt-2 text-xs leading-6 text-[#899197]">در صورت انتشار پیام رسمی، آن را در همین صفحه مشاهده خواهید کرد.</p>
        </section>
      ) : (
        <div className="space-y-3">
          {announcements.map((announcement) => (
            <article
              key={announcement.recipient_id}
              className={announcement.read_at
                ? "rounded-2xl border border-[#e9e3da] bg-white p-5"
                : "rounded-2xl border border-[#efc5aa] bg-white p-5 shadow-[0_10px_30px_rgba(70,50,35,.045)]"}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full bg-[#fff2e9] px-3 py-1.5 text-[10px] font-bold text-[#a65a35]">
                  {audienceLabels[announcement.audience] ?? "اطلاعیه رسمی"}
                </span>
                {announcement.read_at ? (
                  <span className="text-[10px] font-bold text-[#7d8981]">خوانده‌شده</span>
                ) : (
                  <span className="rounded-full bg-[#fff5f0] px-3 py-1.5 text-[10px] font-bold text-[#a24d35]">جدید</span>
                )}
              </div>
              <h3 className="mt-4 text-base font-black text-[#26323a]">{announcement.title}</h3>
              <p className="mt-3 whitespace-pre-wrap break-words text-xs leading-8 text-[#647078]">{announcement.body}</p>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#f0ece6] pt-3">
                <p className="text-[10px] text-[#929a9e]">انتشار: {dateLabel(announcement.published_at)}</p>
                {!announcement.read_at && (
                  <form action={markFoodlyAnnouncementReadAction}>
                    <input type="hidden" name="recipient_id" value={announcement.recipient_id} />
                    <button type="submit" className="min-h-10 rounded-xl bg-[#202a32] px-4 text-[11px] font-bold text-white transition hover:bg-[#34434d]">
                      خواندم
                    </button>
                  </form>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      <p className="text-[10px] leading-6 text-[#92999e]">
        این صندوق در زمان بازبودن صفحه هر ۳۰ ثانیه تازه‌سازی می‌شود. دریافت اطلاعیه پس از بسته‌شدن مرورگر از طریق Push یا پیامک در این مرحله فعال نیست.
      </p>
    </div>
  );
}
