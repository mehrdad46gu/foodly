import Link from "next/link";
import type { ReactNode } from "react";
import { requireFoodlyOwner } from "@/lib/subscriptions/owner";
import {
  cancelAnnouncementAction,
  publishAnnouncementNowAction,
  saveAnnouncementDraftAction,
  scheduleAnnouncementAction,
} from "./actions";

export const dynamic = "force-dynamic";

type AnnouncementRow = {
  id: string;
  title: string;
  body: string;
  audience: "all_restaurants" | "active_restaurants" | "active_subscriptions";
  status: "draft" | "scheduled" | "published" | "cancelled" | "failed";
  scheduled_for: string | null;
  published_at: string | null;
  cancelled_at: string | null;
  created_at: string;
  updated_at: string;
};

type AuditRow = {
  id: string;
  announcement_id: string;
  event_type: string;
  from_status: string | null;
  to_status: string;
  details: Record<string, unknown>;
  created_at: string;
};

const audienceLabels = {
  all_restaurants: "همهٔ رستوران‌های ثبت‌شده",
  active_restaurants: "رستوران‌های فعال",
  active_subscriptions: "رستوران‌های دارای اشتراک معتبر",
} as const;

const statusLabels = {
  draft: "پیش‌نویس",
  scheduled: "زمان‌بندی‌شده",
  published: "منتشرشده",
  cancelled: "لغوشده",
  failed: "ناموفق؛ نیازمند بررسی",
} as const;

const eventLabels: Record<string, string> = {
  created: "ایجاد پیش‌نویس",
  updated: "به‌روزرسانی",
  scheduled: "زمان‌بندی انتشار",
  unscheduled: "حذف زمان‌بندی",
  published: "انتشار",
  cancelled: "لغو",
  failed: "انتشار ناموفق",
};

function dateLabel(value: string | null): string {
  if (!value) return "ثبت نشده";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "نامشخص";
  return new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Tehran",
  }).format(parsed);
}

function dateTimeLocalValue(value: string | null): string {
  if (!value) return "";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(value));
  const map = new Map(parts.map((part) => [part.type, part.value]));
  return `${map.get("year")}-${map.get("month")}-${map.get("day")}T${map.get("hour")}:${map.get("minute")}`;
}

function statusTone(status: AnnouncementRow["status"]): string {
  if (status === "published") return "border-[#cfe4d2] bg-[#f0f8f1] text-[#426c4d]";
  if (status === "scheduled") return "border-[#edddc5] bg-[#fff9ef] text-[#89683f]";
  if (status === "failed") return "border-[#efcfc4] bg-[#fff5f1] text-[#a24d35]";
  if (status === "cancelled") return "border-[#e8e2d9] bg-[#f5f2ee] text-[#7d858a]";
  return "border-[#e7e0d7] bg-white text-[#737d84]";
}

function ActionButton({
  children,
  tone = "dark",
  formAction,
}: {
  children: ReactNode;
  tone?: "dark" | "orange" | "outline" | "danger";
  formAction: (formData: FormData) => void | Promise<void>;
}) {
  const tones = {
    dark: "bg-[#202a32] text-white hover:bg-[#34434d]",
    orange: "bg-[#ef783d] text-white hover:bg-[#dd6c35]",
    outline: "border border-[#e5ded4] bg-white text-[#657078] hover:border-[#edb18f]",
    danger: "border border-[#e8c9bf] bg-white text-[#a24d35] hover:bg-[#fff5f1]",
  };
  return (
    <button
      type="submit"
      formAction={formAction}
      className={`inline-flex min-h-10 items-center justify-center rounded-xl px-4 text-[11px] font-bold transition ${tones[tone]}`}
    >
      {children}
    </button>
  );
}

export default async function OwnerAnnouncementsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const query = await searchParams;
  const { admin, profile } = await requireFoodlyOwner();

  const dueResult = await admin.rpc("publish_due_foodly_announcements", { p_limit: 50 });
  const [{ data, error }, { data: auditData, error: auditError }] = await Promise.all([
    admin
      .from("foodly_announcements")
      .select("id, title, body, audience, status, scheduled_for, published_at, cancelled_at, created_at, updated_at")
      .order("created_at", { ascending: false })
      .limit(100),
    admin
      .from("foodly_announcement_audit")
      .select("id, announcement_id, event_type, from_status, to_status, details, created_at")
      .order("created_at", { ascending: false })
      .limit(1000),
  ]);

  const announcements = (data ?? []) as AnnouncementRow[];
  const auditRows = (auditData ?? []) as AuditRow[];
  const auditByAnnouncement = new Map<string, AuditRow[]>();

  for (const audit of auditRows) {
    const rows = auditByAnnouncement.get(audit.announcement_id) ?? [];
    rows.push(audit);
    auditByAnnouncement.set(audit.announcement_id, rows);
  }

  const failedQuery = Boolean(error || auditError || dueResult.error);
  const counts = {
    drafts: announcements.filter((item) => item.status === "draft").length,
    scheduled: announcements.filter((item) => item.status === "scheduled").length,
    published: announcements.filter((item) => item.status === "published").length,
    failed: announcements.filter((item) => item.status === "failed").length,
  };

  const errors: Record<string, string> = {
    input: "عنوان، متن، گروه مخاطبان یا شناسهٔ اطلاعیه معتبر نیست.",
    schedule: "زمان انتشار باید در آینده و بر اساس ساعت تهران باشد.",
    state: "وضعیت اطلاعیه تغییر کرده است. صفحه را تازه‌سازی کنید.",
    operation: "عملیات انجام نشد. دوباره وضعیت را بررسی کنید.",
  };
  const successes: Record<string, string> = {
    draft: "پیش‌نویس ذخیره شد.",
    scheduled: "زمان انتشار ثبت شد. مخاطبان هنگام انتشار نهایی ثبت می‌شوند.",
    published: "اطلاعیه منتشر شد و مخاطبان آن ثبت شدند.",
    cancelled: "اطلاعیه لغو شد و در صندوق مدیران نمایش داده نخواهد شد.",
  };

  return (
    <main className="min-h-screen bg-[#f5f2ec] px-4 py-6 text-[#202a32] sm:px-7 sm:py-9">
      <div className="mx-auto max-w-[1320px]">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link href="/" className="text-2xl font-black tracking-tight">foodly<span className="text-[#ef783d]">.</span></Link>
            <p className="mt-1 text-[11px] text-[#858d92]">اطلاعیه‌های رسمی · فضای مالک مرکزی · {profile.full_name ?? "مالک Foodly"}</p>
          </div>
          <nav aria-label="دسترسی سریع" className="flex flex-wrap gap-2">
            <Link href="/owner" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72]">داشبورد مرکزی</Link>
            <Link href="/owner/restaurants" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72]">کسب‌وکارها</Link>
            <Link href="/owner/subscriptions" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72]">اشتراک‌ها و پرداخت‌ها</Link>
            <Link href="/owner/reviews" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72]">گزارش‌ها</Link>
            <Link href="/owner/messages" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72]">مرکز پیامک‌ها</Link>
          <Link href="/owner/finance" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72] transition hover:border-[#edb18f]">گزارش مالی</Link>
          </nav>
        </header>

        <section className="relative mt-8 overflow-hidden rounded-[1.8rem] bg-[#202a32] px-5 py-7 text-white sm:px-8 sm:py-9">
          <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-20 size-64 rounded-full border-[34px] border-white/[.035]" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 left-[18%] size-64 rounded-full bg-[#ef783d]/10 blur-3xl" />
          <div className="relative max-w-3xl">
            <p className="text-[10px] font-black tracking-[.22em] text-[#ffb58f]">FOODLY · OFFICIAL ANNOUNCEMENTS</p>
            <h1 className="mt-3 text-2xl font-black sm:text-3xl">مرکز اطلاعیه‌های رسمی</h1>
            <p className="mt-3 text-xs leading-7 text-white/65 sm:text-sm">
              پیام‌های رسمی را برای مدیران رستوران‌ها آماده، پیش‌نمایش، زمان‌بندی و منتشر کنید.
              فهرست مخاطبان در لحظهٔ انتشار ثبت می‌شود و سابقهٔ عملیات قابل ممیزی است.
            </p>
          </div>
        </section>

        {query.error && (
          <p role="alert" className="mt-5 rounded-xl border border-[#efd0c1] bg-[#fff7f2] px-4 py-3 text-xs leading-6 text-[#a24d2c]">
            {errors[query.error] ?? "عملیات ناموفق بود."}
          </p>
        )}
        {query.success && (
          <p role="status" className="mt-5 rounded-xl border border-[#d9e8d9] bg-white px-4 py-3 text-xs leading-6 text-[#42684a]">
            {successes[query.success] ?? "عملیات ثبت شد."}
          </p>
        )}
        {failedQuery && (
          <p role="alert" className="mt-5 rounded-xl border border-[#efd0c1] bg-[#fff7f2] px-4 py-3 text-xs leading-6 text-[#a24d2c]">
            بخشی از اطلاعات یا انتشارهای سررسیدشده دریافت/پردازش نشد. وضعیت نامشخص را به‌عنوان موفقیت یا صفر در نظر نگیرید.
          </p>
        )}

        <section className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Metric label="پیش‌نویس" value={counts.drafts} />
          <Metric label="زمان‌بندی‌شده" value={counts.scheduled} />
          <Metric label="منتشرشده" value={counts.published} />
          <Metric label="نیازمند بررسی" value={counts.failed} />
        </section>

        <section className="mt-7 rounded-[1.5rem] border border-[#e9e3da] bg-white p-5 shadow-[0_12px_38px_rgba(70,50,35,.04)] sm:p-7">
          <div>
            <p className="text-[10px] font-black tracking-widest text-[#d66b37]">NEW ANNOUNCEMENT</p>
            <h2 className="mt-2 text-lg font-black">ساخت پیش‌نویس جدید</h2>
            <p className="mt-2 text-xs leading-6 text-[#899197]">پیش‌نویس تا زمان انتشار برای مدیران قابل مشاهده نیست.</p>
          </div>
          <form action={saveAnnouncementDraftAction} className="mt-5 grid gap-4">
            <div>
              <label htmlFor="new-title" className="mb-2 block text-xs font-bold text-[#58656c]">عنوان اطلاعیه</label>
              <input id="new-title" name="title" required minLength={4} maxLength={120} className="min-h-12 w-full rounded-xl border border-[#e9e3da] bg-[#fcfbf9] px-4 text-sm outline-none focus:border-[#ed9b70]" placeholder="مثلاً تغییر در ساعات نگهداری سرویس" />
            </div>
            <div>
              <label htmlFor="new-body" className="mb-2 block text-xs font-bold text-[#58656c]">متن اطلاعیه</label>
              <textarea id="new-body" name="body" required minLength={10} maxLength={5000} rows={5} className="w-full rounded-xl border border-[#e9e3da] bg-[#fcfbf9] p-4 text-sm leading-7 outline-none focus:border-[#ed9b70]" placeholder="متن رسمی و کامل اطلاعیه را وارد کنید." />
              <p className="mt-1 text-[10px] text-[#9aa1a4]">حداکثر ۵۰۰۰ نویسه · متن پس از انتشار قابل ویرایش نیست.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
              <div>
                <label htmlFor="new-audience" className="mb-2 block text-xs font-bold text-[#58656c]">گروه مخاطبان</label>
                <select id="new-audience" name="audience" className="min-h-12 w-full rounded-xl border border-[#e9e3da] bg-white px-3 text-sm">
                  <option value="all_restaurants">همهٔ رستوران‌های ثبت‌شده (به‌جز بایگانی‌شده)</option>
                  <option value="active_restaurants">فقط رستوران‌های فعال</option>
                  <option value="active_subscriptions">فقط اشتراک‌های فعال و منقضی‌نشده</option>
                </select>
              </div>
              <button type="submit" className="min-h-12 rounded-xl bg-[#ef783d] px-6 text-xs font-black text-white transition hover:bg-[#dd6c35]">ذخیرهٔ پیش‌نویس</button>
            </div>
          </form>
        </section>

        <section className="mt-8">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-black">سوابق و اطلاعیه‌ها</h2>
              <p className="mt-1 text-[11px] text-[#879097]">۱۰۰ اطلاعیهٔ اخیر · پیش‌نویس، زمان‌بندی و تاریخچهٔ انتشار</p>
            </div>
            <span className="rounded-full border border-[#e7e0d7] bg-white px-3 py-1.5 text-[10px] font-bold text-[#727d84]">فقط مالک مرکزی</span>
          </div>

          {announcements.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#ddd5ca] bg-white p-10 text-center">
              <h3 className="text-sm font-black">هنوز اطلاعیه‌ای ثبت نشده است</h3>
              <p className="mt-2 text-xs text-[#899197]">اولین اطلاعیه را از فرم بالا ایجاد کنید.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {announcements.map((announcement) => {
                const history = auditByAnnouncement.get(announcement.id) ?? [];
                const publishedAudit = history.find((event) => event.event_type === "published");
                const targetCount = Number(publishedAudit?.details?.recipient_count ?? 0);

                return (
                  <article key={announcement.id} className="rounded-[1.5rem] border border-[#e9e3da] bg-white p-5 shadow-[0_8px_28px_rgba(70,50,35,.035)] sm:p-6">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="break-words text-base font-black text-[#26323a]">{announcement.title}</h3>
                        <p className="mt-2 text-[10px] text-[#899197]">{audienceLabels[announcement.audience]} · ایجاد: {dateLabel(announcement.created_at)}</p>
                      </div>
                      <span className={`rounded-full border px-3 py-1.5 text-[10px] font-bold ${statusTone(announcement.status)}`}>
                        {statusLabels[announcement.status]}
                      </span>
                    </div>

                    <details className="mt-4 rounded-xl bg-[#faf8f4] p-4">
                      <summary className="cursor-pointer text-xs font-bold text-[#5d6970]">پیش‌نمایش متن دقیق اطلاعیه</summary>
                      <div className="mt-3 border-t border-[#eee8df] pt-3">
                        <h4 className="text-sm font-black">{announcement.title}</h4>
                        <p className="mt-2 whitespace-pre-wrap break-words text-xs leading-7 text-[#66717a]">{announcement.body}</p>
                      </div>
                    </details>

                    {announcement.status === "draft" || announcement.status === "scheduled" || announcement.status === "failed" ? (
                      <form action={saveAnnouncementDraftAction} className="mt-4 space-y-3">
                        <input type="hidden" name="announcement_id" value={announcement.id} />
                        <div>
                          <label htmlFor={`title-${announcement.id}`} className="mb-1.5 block text-[10px] font-bold text-[#657078]">ویرایش عنوان</label>
                          <input id={`title-${announcement.id}`} name="title" required minLength={4} maxLength={120} defaultValue={announcement.title} className="min-h-10 w-full rounded-lg border border-[#e9e3da] px-3 text-xs" />
                        </div>
                        <div>
                          <label htmlFor={`body-${announcement.id}`} className="mb-1.5 block text-[10px] font-bold text-[#657078]">ویرایش متن</label>
                          <textarea id={`body-${announcement.id}`} name="body" required minLength={10} maxLength={5000} defaultValue={announcement.body} rows={3} className="w-full rounded-lg border border-[#e9e3da] p-3 text-xs leading-6" />
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <label htmlFor={`audience-${announcement.id}`} className="mb-1.5 block text-[10px] font-bold text-[#657078]">مخاطبان</label>
                            <select id={`audience-${announcement.id}`} name="audience" defaultValue={announcement.audience} className="min-h-10 w-full rounded-lg border border-[#e9e3da] bg-white px-3 text-xs">
                              <option value="all_restaurants">همهٔ رستوران‌های ثبت‌شده</option>
                              <option value="active_restaurants">رستوران‌های فعال</option>
                              <option value="active_subscriptions">اشتراک‌های فعال و معتبر</option>
                            </select>
                          </div>
                          <div>
                            <label htmlFor={`scheduled-${announcement.id}`} className="mb-1.5 block text-[10px] font-bold text-[#657078]">زمان انتشار (ساعت تهران)</label>
                            <input id={`scheduled-${announcement.id}`} name="scheduled_for" type="datetime-local" defaultValue={dateTimeLocalValue(announcement.scheduled_for)} className="min-h-10 w-full rounded-lg border border-[#e9e3da] px-3 text-xs" />
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2 border-t border-[#f0ece6] pt-3">
                          <ActionButton tone="outline" formAction={saveAnnouncementDraftAction}>ذخیره به‌صورت پیش‌نویس</ActionButton>
                          <ActionButton tone="orange" formAction={scheduleAnnouncementAction}>ذخیره و زمان‌بندی</ActionButton>
                          <ActionButton tone="dark" formAction={publishAnnouncementNowAction}>انتشار همین حالا</ActionButton>
                        </div>
                      </form>
                    ) : null}

                    {announcement.status === "scheduled" && (
                      <form action={cancelAnnouncementAction} className="mt-3 flex flex-wrap items-center gap-2">
                        <input type="hidden" name="announcement_id" value={announcement.id} />
                        <input name="reason" required minLength={4} maxLength={500} placeholder="دلیل لغو زمان‌بندی" className="min-h-10 min-w-0 flex-1 rounded-lg border border-[#e9e3da] px-3 text-xs" />
                        <ActionButton tone="danger" formAction={cancelAnnouncementAction}>لغو زمان‌بندی</ActionButton>
                      </form>
                    )}

                    <div className="mt-4 grid gap-2 rounded-xl bg-[#faf8f4] p-3 text-[10px] text-[#7c878d] sm:grid-cols-3">
                      <p>زمان برنامه‌ریزی: <strong className="text-[#58656c]">{dateLabel(announcement.scheduled_for)}</strong></p>
                      <p>زمان انتشار: <strong className="text-[#58656c]">{dateLabel(announcement.published_at)}</strong></p>
                      <p>تعداد مخاطبان ثبت‌شده: <strong className="text-[#58656c]">{publishedAudit ? targetCount.toLocaleString("fa-IR") : "پس از انتشار"}</strong></p>
                    </div>

                    {history.length > 0 && (
                      <details className="mt-3">
                        <summary className="cursor-pointer text-[10px] font-bold text-[#7c878d]">مشاهدهٔ تاریخچهٔ ممیزی ({history.length.toLocaleString("fa-IR")})</summary>
                        <ul className="mt-3 space-y-2 border-r-2 border-[#eadfd3] pr-3">
                          {history.map((event) => (
                            <li key={event.id} className="text-[10px] leading-5 text-[#899197]">
                              <strong className="text-[#5d6970]">{eventLabels[event.event_type] ?? event.event_type}</strong>
                              <span> · {dateLabel(event.created_at)}</span>
                              {typeof event.details.reason === "string" && <p className="text-[#9a6d58]">دلیل: {event.details.reason}</p>}
                              {typeof event.details.recipient_count === "number" && <p>مخاطبان زمان انتشار: {event.details.recipient_count.toLocaleString("fa-IR")}</p>}
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <p className="mt-7 rounded-2xl border border-[#e9e3da] bg-white px-4 py-4 text-[10px] leading-6 text-[#7e898f]">
          زمان‌بندی بر اساس ساعت تهران ثبت می‌شود. در نسخهٔ فعلی انتشار سررسیدشده هنگام درخواست بعدی صفحهٔ مالک یا صندوق اطلاعیهٔ مدیر پردازش می‌شود؛ برای انتشار مستقل از بازشدن صفحات، Worker زمان‌بندی‌شده باید در محیط میزبانی‌شده فعال شود. اطلاعیه‌ها داخل برنامه نمایش داده می‌شوند و این قابلیت به‌معنای ارسال پیامک یا اعلان Push نیست.
        </p>
      </div>
    </main>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <article className="rounded-2xl border border-[#e9e3da] bg-white p-4 shadow-[0_8px_24px_rgba(70,50,35,.035)]">
      <p className="text-[10px] font-bold text-[#899197]">{label}</p>
      <p className="mt-3 text-2xl font-black tabular-nums">{value.toLocaleString("fa-IR")}</p>
    </article>
  );
}
