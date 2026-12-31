"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { moderateCustomerReviewAction } from "@/app/owner/reviews/actions";

type CaseStatus = "pending" | "in_review" | "actioned" | "dismissed";
type VisibilityStatus = "visible" | "hidden";
type ReportReason = "inappropriate" | "spam" | "false_information" | "other";

type CaseReport = {
  id: string;
  reason: ReportReason;
  details: string;
  createdAt: string;
  caseStatus: CaseStatus;
  resolutionNote: string | null;
  resolvedAt: string | null;
  reportingOrderNumber: number | null;
};

type CaseAction = {
  id: string;
  action: "review_started" | "reports_dismissed" | "review_hidden" | "review_restored";
  reason: string;
  from_visibility_status: VisibilityStatus;
  to_visibility_status: VisibilityStatus;
  affected_reports: number;
  created_at: string;
};

type ReviewCase = {
  reviewId: string;
  restaurantName: string;
  restaurantSlug: string;
  menuItemName: string;
  customerDisplayName: string;
  rating: number;
  comment: string;
  responseText: string | null;
  reviewCreatedAt: string;
  visibilityStatus: VisibilityStatus;
  moderationReason: string | null;
  moderatedAt: string | null;
  caseStatus: CaseStatus;
  reportCount: number;
  pendingCount: number;
  inReviewCount: number;
  reports: CaseReport[];
  actions: CaseAction[];
  latestReportAt: string;
};

type Filter = "all" | CaseStatus;

const statusLabels: Record<CaseStatus, string> = {
  pending: "در انتظار بررسی",
  in_review: "در حال بررسی",
  actioned: "اقدام انجام شد",
  dismissed: "رد گزارش‌ها",
};

const reasonLabels: Record<ReportReason, string> = {
  inappropriate: "محتوای نامناسب",
  spam: "هرزنامه یا تبلیغ",
  false_information: "اطلاعات نادرست",
  other: "سایر موارد",
};

const actionLabels: Record<CaseAction["action"], string> = {
  review_started: "بررسی پرونده آغاز شد",
  reports_dismissed: "گزارش‌ها رد شدند",
  review_hidden: "نظر از انتشار عمومی خارج شد",
  review_restored: "نمایش عمومی نظر بازگردانده شد",
};

const statusStyles: Record<CaseStatus, string> = {
  pending: "border-[#f2d5a5] bg-[#fff7e9] text-[#96601e]",
  in_review: "border-[#c9d9ee] bg-[#f0f6ff] text-[#3e6796]",
  actioned: "border-[#c9e2d4] bg-[#eff8f2] text-[#3f7557]",
  dismissed: "border-[#e3e1dd] bg-[#f5f4f1] text-[#70777b]",
};

const reasonStyles: Record<ReportReason, string> = {
  inappropriate: "bg-[#fff0ea] text-[#a85332]",
  spam: "bg-[#f3efff] text-[#7055a1]",
  false_information: "bg-[#fff7e8] text-[#8d6a25]",
  other: "bg-[#eef3f4] text-[#64767c]",
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("fa-IR", {
    timeZone: "Asia/Tehran",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function StatusBadge({ status }: { status: CaseStatus }) {
  return (
    <span className={"inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold " + statusStyles[status]}>
      <span className="size-1.5 rounded-full bg-current" />
      {statusLabels[status]}
    </span>
  );
}

function MetricCard({
  label,
  value,
  note,
  icon,
  accent,
}: {
  label: string;
  value: number;
  note: string;
  icon: "inbox" | "clock" | "eye" | "flag";
  accent: string;
}) {
  const paths = {
    inbox: <><path d="M4 4h16v13h-4l-2 3h-4l-2-3H4z" /><path d="M4 13h5l2 3h2l2-3h5" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    eye: <><path d="M2.5 12s3.2-6 9.5-6 9.5 6 9.5 6-3.2 6-9.5 6-9.5-6-9.5-6Z" /><circle cx="12" cy="12" r="2.5" /></>,
    flag: <><path d="M5 21V4" /><path d="M5 4c5-3 9 3 14 0v10c-5 3-9-3-14 0" /></>,
  };

  return (
    <article className="relative overflow-hidden rounded-[1.35rem] border border-[#ebe5dc] bg-white p-4 shadow-[0_8px_24px_rgba(47,54,57,0.025)] sm:p-5">
      <span className={"absolute right-0 top-5 h-10 w-1 rounded-l-full " + accent} />
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold text-[#899196] sm:text-[11px]">{label}</p>
          <p className="mt-2 text-2xl font-black tabular-nums tracking-tight text-[#25313a] sm:text-3xl">{value.toLocaleString("fa-IR")}</p>
          <p className="mt-1 text-[10px] leading-5 text-[#a0a5a7]">{note}</p>
        </div>
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#f7f4ef] text-[#7d898e]">
          <svg viewBox="0 0 24 24" className="size-5 fill-none stroke-current" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[icon]}</svg>
        </span>
      </div>
    </article>
  );
}

export function CentralReviewModeration({
  cases,
  initialError,
}: {
  cases: ReviewCase[];
  initialError: boolean;
}) {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [actionError, setActionError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isPending, startTransition] = useTransition();

  const stats = useMemo(() => ({
    total: cases.length,
    open: cases.filter((item) => item.caseStatus === "pending" || item.caseStatus === "in_review").length,
    hidden: cases.filter((item) => item.visibilityStatus === "hidden").length,
    reports: cases.reduce((sum, item) => sum + item.reportCount, 0),
  }), [cases]);

  const filteredCases = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    return cases.filter((item) => {
      if (filter !== "all" && item.caseStatus !== filter) return false;
      if (!term) return true;
      return [
        item.restaurantName,
        item.menuItemName,
        item.customerDisplayName,
        item.comment,
        ...item.reports.map((report) => report.details),
        ...item.reports.map((report) => reasonLabels[report.reason]),
      ].join(" ").toLocaleLowerCase().includes(term);
    });
  }, [cases, filter, search]);

  const selectedCase = filteredCases.find((item) => item.reviewId === selectedId) ?? filteredCases[0] ?? null;

  function chooseCase(reviewId: string) {
    setSelectedId(reviewId);
    setReason("");
    setActionError("");
    setSuccessMessage("");
  }

  function runAction(action: "start_review" | "dismiss_reports" | "hide_review" | "restore_review") {
    if (!selectedCase) return;
    if (initialError) {
      setActionError("برای تصمیم‌گیری باید جزئیات کامل پرونده بارگذاری شده باشد.");
      return;
    }
    const cleanReason = reason.trim();
    if (cleanReason.length < 4 || cleanReason.length > 1000) {
      setActionError("دلیل تصمیم باید بین ۴ تا ۱۰۰۰ نویسه باشد.");
      return;
    }

    const confirmationText: Partial<Record<typeof action, string>> = {
      dismiss_reports: "گزارش‌های باز این پرونده رد شوند؟",
      hide_review: "این نظر از منوی عمومی تمام کافه‌ها پنهان شود؟",
      restore_review: "نمایش عمومی این نظر دوباره فعال شود؟",
    };
    const confirmation = confirmationText[action];
    if (confirmation && !window.confirm(confirmation)) return;

    setActionError("");
    setSuccessMessage("");
    startTransition(() => {
      void (async () => {
        try {
          const result = await moderateCustomerReviewAction({
            reviewId: selectedCase.reviewId,
            action,
            reason: cleanReason,
          });
          if (!result.ok) {
            setActionError(result.error);
            return;
          }
          setReason("");
          setSuccessMessage("تصمیم ثبت شد و در تاریخچهٔ پرونده قرار گرفت.");
          router.refresh();
        } catch {
          setActionError("ارتباط با سرور برقرار نشد. وضعیت پرونده را دوباره بررسی کنید.");
        }
      })();
    });
  }

  return (
    <section className="mt-7 space-y-6">
      <div className="relative isolate overflow-hidden rounded-[1.8rem] bg-[#202a32] px-5 py-7 text-white shadow-[0_20px_55px_rgba(32,42,50,0.12)] sm:px-8 sm:py-9 lg:px-10">
        <div aria-hidden="true" className="pointer-events-none absolute -left-20 -top-32 -z-10 size-80 rounded-full border-[48px] border-white/[0.035]" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 right-[30%] -z-10 size-72 rounded-full bg-[#f0783c]/15 blur-3xl" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#f3a277]/25 bg-[#f0783c]/10 px-3 py-1.5 text-[10px] font-bold text-[#ffbe9c]">
              <span className="size-1.5 rounded-full bg-[#f39a6b]" />
              پشتیبانی و اعتماد پلتفرم
            </span>
            <h1 className="mt-4 text-2xl font-black tracking-tight sm:text-3xl">مرکز رسیدگی به گزارش‌ها</h1>
            <p className="mt-3 max-w-xl text-xs leading-7 text-white/60 sm:text-sm">
              گزارش‌های مشتریان را بررسی کنید، تصمیم مستدل ثبت کنید و وضعیت انتشار نظرها را با تاریخچهٔ کامل مدیریت کنید.
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-3.5 backdrop-blur-sm">
            <p className="text-[10px] text-white/50">پرونده‌های نیازمند توجه</p>
            <p className="mt-1 text-2xl font-black tabular-nums text-[#ffc19f]">{stats.open.toLocaleString("fa-IR")}</p>
          </div>
        </div>
        <div className="relative mt-7 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/10 pt-5 text-[10px] text-white/45">
          <span>دسترسی محدود به مالک مرکزی</span>
          <span className="text-white/20">•</span>
          <span>ثبت غیرقابل‌حذف تصمیم‌ها</span>
          <span className="text-white/20">•</span>
          <span>منطقه زمانی تهران</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <MetricCard label="پرونده‌های بارگذاری‌شده" value={stats.total} note="گروه‌بندی‌شده از آخرین ۴۰۰ گزارش" icon="inbox" accent="bg-[#d9a06e]" />
        <MetricCard label="باز یا در حال بررسی" value={stats.open} note="نیازمند تصمیم" icon="clock" accent="bg-[#d79e49]" />
        <MetricCard label="نظرهای پنهان‌شده" value={stats.hidden} note="خارج از انتشار عمومی" icon="eye" accent="bg-[#7896b3]" />
        <MetricCard label="گزارش‌های بارگذاری‌شده" value={stats.reports} note="داده‌های آخرین ۴۰۰ گزارش" icon="flag" accent="bg-[#a38fc4]" />
      </div>

      {initialError && (
        <div role="alert" className="rounded-2xl border border-[#efd0c1] bg-[#fff7f2] px-4 py-3 text-xs leading-6 text-[#a24d2c]">
          بخشی از اطلاعات پرونده‌ها بارگذاری نشده است. تصمیم‌گیری را تا دریافت اطلاعات کامل انجام ندهید.
        </div>
      )}
      {successMessage && <p role="status" className="rounded-xl border border-[#cfe4d5] bg-[#f3faf5] px-4 py-3 text-xs font-semibold text-[#477557]">{successMessage}</p>}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,0.92fr)_minmax(420px,1.08fr)]">
        <section className="min-w-0 overflow-hidden rounded-[1.55rem] border border-[#e9e3da] bg-white shadow-[0_12px_35px_rgba(47,54,57,0.035)]">
          <div className="border-b border-[#f0ebe4] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-black text-[#2e3a42]">صف پرونده‌ها</h2>
                <p className="mt-1 text-[10px] text-[#92999e]">{filteredCases.length.toLocaleString("fa-IR")} پرونده در این نما</p>
              </div>
              <span className="rounded-lg bg-[#f7f4ee] px-2.5 py-1.5 text-[9px] font-bold text-[#7f898e]">مرتب‌شده بر اساس آخرین گزارش</span>
            </div>

            <label className="relative mt-4 block">
              <svg viewBox="0 0 24 24" className="absolute right-3 top-1/2 size-4 -translate-y-1/2 fill-none stroke-[#98a0a3]" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4 4" />
              </svg>
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="جست‌وجوی کافه، غذا، مشتری یا متن گزارش..."
                className="min-h-11 w-full rounded-xl border border-[#eae5dd] bg-[#fcfbf9] pr-10 pl-3 text-[11px] outline-none transition placeholder:text-[#adb2b3] focus:border-[#e9a47e] focus:bg-white"
              />
            </label>

            <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
              {([
                ["all", "همه"],
                ["pending", "جدید"],
                ["in_review", "در حال بررسی"],
                ["actioned", "اقدام‌شده"],
                ["dismissed", "ردشده"],
              ] as [Filter, string][]).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setFilter(value)}
                  aria-pressed={filter === value}
                  className={"shrink-0 rounded-full px-3 py-2 text-[10px] font-bold transition " + (
                    filter === value
                      ? "bg-[#26343c] text-white shadow-sm"
                      : "bg-[#f5f3ee] text-[#7f898e] hover:bg-[#ece8df]"
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="max-h-[820px] space-y-2 overflow-y-auto p-3 sm:p-4">
            {filteredCases.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#ded8ce] bg-[#fcfbf8] px-5 py-12 text-center">
                <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-[#f0eee8] text-[#8d9699]">
                  <svg viewBox="0 0 24 24" className="size-6 fill-none stroke-current" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M4 5h16v14H4z" /><path d="m8 10 2.5 2.5L16 8" />
                  </svg>
                </span>
                <p className="mt-4 text-xs font-black text-[#58656c]">پرونده‌ای در این فیلتر وجود ندارد</p>
                <p className="mt-1 text-[10px] leading-5 text-[#9ba2a4]">فیلتر یا عبارت جست‌وجو را تغییر دهید.</p>
              </div>
            ) : filteredCases.map((item) => {
              const active = selectedCase?.reviewId === item.reviewId;
              return (
                <button
                  key={item.reviewId}
                  type="button"
                  onClick={() => chooseCase(item.reviewId)}
                  className={"group w-full rounded-2xl border p-4 text-right transition " + (
                    active
                      ? "border-[#e6a47e] bg-[#fffaf6] shadow-[0_8px_24px_rgba(181,104,64,0.07)]"
                      : "border-[#eee9e1] bg-white hover:border-[#dfc7b6] hover:bg-[#fdfbf8]"
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-[10px] font-bold text-[#b16b48]">{item.restaurantName}</p>
                      <h3 className="mt-1 truncate text-sm font-black text-[#303c44]">{item.menuItemName}</h3>
                    </div>
                    <StatusBadge status={item.caseStatus} />
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[10px] text-[#8a9498]">
                      <span className="font-bold text-[#5e6b72]">{item.customerDisplayName}</span>
                      <span className="text-[#d6d3cd]">·</span>
                      <span className="tracking-wider text-[#d69a42]">{"★".repeat(item.rating)}{"☆".repeat(5 - item.rating)}</span>
                    </div>
                    <span className="text-[9px] text-[#a0a6a8]">{formatDate(item.latestReportAt)}</span>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    <span className="rounded-lg bg-[#f4f1eb] px-2 py-1 text-[9px] font-bold text-[#727e83]">{item.reportCount.toLocaleString("fa-IR")} گزارش</span>
                    {item.reports.slice(0, 2).map((report) => (
                      <span key={report.id} className={"rounded-lg px-2 py-1 text-[9px] font-semibold " + reasonStyles[report.reason]}>{reasonLabels[report.reason]}</span>
                    ))}
                    {item.visibilityStatus === "hidden" && <span className="rounded-lg bg-[#f0f1f2] px-2 py-1 text-[9px] font-bold text-[#68757a]">پنهان از عموم</span>}
                  </div>
                  <div className={"mt-3 h-0.5 rounded-full transition " + (active ? "bg-[#e7a17b]" : "bg-transparent group-hover:bg-[#eee0d5]")} />
                </button>
              );
            })}
          </div>
        </section>

        <section className="min-w-0 overflow-hidden rounded-[1.55rem] border border-[#e9e3da] bg-white shadow-[0_12px_35px_rgba(47,54,57,0.035)]">
          {!selectedCase ? (
            <div className="grid min-h-[420px] place-items-center p-8 text-center">
              <div>
                <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-[#f5f2ec] text-[#8e999d]">
                  <svg viewBox="0 0 24 24" className="size-7 fill-none stroke-current" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 4h14v16H5z" /><path d="M8 8h8M8 12h8M8 16h4" />
                  </svg>
                </span>
                <h2 className="mt-4 text-sm font-black text-[#43515a]">پرونده‌ای برای نمایش نیست</h2>
                <p className="mt-2 text-[10px] text-[#9aa1a4]">با ثبت گزارش جدید، جزئیات آن در این قسمت قابل بررسی است.</p>
              </div>
            </div>
          ) : (
            <>
              <header className="border-b border-[#f0ebe4] bg-gradient-to-l from-[#fffaf5] to-white p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[9px] font-black tracking-[0.12em] text-[#b16b48]">پروندهٔ بررسی</p>
                    <h2 className="mt-1 text-lg font-black text-[#29363e]">{selectedCase.menuItemName}</h2>
                    <p className="mt-1 text-[10px] text-[#8b969a]">{selectedCase.restaurantName} · {selectedCase.customerDisplayName}</p>
                  </div>
                  <StatusBadge status={selectedCase.caseStatus} />
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2">
                  <div className="rounded-xl border border-[#f0e8de] bg-white/80 p-3">
                    <p className="text-[9px] text-[#999fa1]">امتیاز نظر</p>
                    <p className="mt-1 text-sm font-black tracking-widest text-[#d49a42]">{"★".repeat(selectedCase.rating)}{"☆".repeat(5 - selectedCase.rating)}</p>
                  </div>
                  <div className="rounded-xl border border-[#f0e8de] bg-white/80 p-3">
                    <p className="text-[9px] text-[#999fa1]">تعداد گزارش</p>
                    <p className="mt-1 text-sm font-black tabular-nums text-[#34424a]">{selectedCase.reportCount.toLocaleString("fa-IR")}</p>
                  </div>
                  <div className="rounded-xl border border-[#f0e8de] bg-white/80 p-3">
                    <p className="text-[9px] text-[#999fa1]">وضعیت انتشار</p>
                    <p className={"mt-1 text-[11px] font-black " + (selectedCase.visibilityStatus === "hidden" ? "text-[#a34c32]" : "text-[#4d8060]")}>
                      {selectedCase.visibilityStatus === "hidden" ? "پنهان" : "عمومی"}
                    </p>
                  </div>
                </div>
              </header>

              <div className="max-h-[980px] space-y-5 overflow-y-auto p-4 sm:p-6">
                <section>
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-xs font-black text-[#36444c]">نظر ثبت‌شده</h3>
                    <span className="text-[9px] text-[#9ba2a5]">{formatDate(selectedCase.reviewCreatedAt)}</span>
                  </div>
                  <blockquote className="mt-3 rounded-2xl border border-[#eee8df] bg-[#fbf9f5] p-4 text-xs leading-7 text-[#59666d]">
                    {selectedCase.comment || "مشتری برای این غذا امتیاز ثبت کرده اما متنی ننوشته است."}
                  </blockquote>
                  {selectedCase.responseText && (
                    <div className="mt-2 rounded-xl border-r-2 border-[#e5a078] bg-[#fffaf5] p-3">
                      <p className="text-[9px] font-black text-[#a56a4c]">پاسخ صاحب کافه</p>
                      <p className="mt-1 whitespace-pre-wrap text-[11px] leading-6 text-[#68747a]">{selectedCase.responseText}</p>
                    </div>
                  )}
                </section>

                <section>
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-xs font-black text-[#36444c]">گزارش‌های دریافت‌شده</h3>
                    <span className="text-[9px] text-[#9ba2a5]">{selectedCase.reports.length.toLocaleString("fa-IR")} گزارش مستقل</span>
                  </div>
                  <div className="mt-3 space-y-2">
                    {selectedCase.reports.map((report, index) => (
                      <article key={report.id} className="rounded-2xl border border-[#eee9e2] p-3.5 sm:p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={"rounded-lg px-2.5 py-1 text-[9px] font-bold " + reasonStyles[report.reason]}>{reasonLabels[report.reason]}</span>
                            <span className="text-[9px] text-[#a0a6a8]">گزارش {index + 1}</span>
                          </div>
                          <span className="text-[9px] text-[#9ba2a5]">{formatDate(report.createdAt)}</span>
                        </div>
                        <p className="mt-3 whitespace-pre-wrap text-[11px] leading-6 text-[#627077]">{report.details || "گزارش بدون توضیح تکمیلی ثبت شده است."}</p>
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#f2eee8] pt-2.5">
                          <span className="text-[9px] text-[#989fa2]">
                            {report.reportingOrderNumber ? "سفارش گزارش‌دهنده #" + report.reportingOrderNumber.toLocaleString("fa-IR") : "شماره سفارش در دسترس نیست"}
                          </span>
                          <span className={"text-[9px] font-bold " + (report.caseStatus === "pending" ? "text-[#a16a2a]" : report.caseStatus === "in_review" ? "text-[#4c739c]" : "text-[#778287]")}>
                            {statusLabels[report.caseStatus]}
                          </span>
                        </div>
                        {report.resolutionNote && <p className="mt-2 rounded-lg bg-[#f7f6f2] px-3 py-2 text-[10px] leading-5 text-[#7d878b]">یادداشت تصمیم: {report.resolutionNote}</p>}
                      </article>
                    ))}
                  </div>
                </section>

                {selectedCase.moderationReason && (
                  <section className="rounded-xl border border-[#e9e5dd] bg-[#f8f6f1] p-3.5">
                    <p className="text-[10px] font-black text-[#4c5a60]">آخرین دلیل وضعیت انتشار</p>
                    <p className="mt-1 text-[11px] leading-6 text-[#788388]">{selectedCase.moderationReason}</p>
                    {selectedCase.moderatedAt && <p className="mt-1 text-[9px] text-[#a0a6a8]">{formatDate(selectedCase.moderatedAt)}</p>}
                  </section>
                )}

                <section>
                  <h3 className="text-xs font-black text-[#36444c]">تاریخچهٔ تصمیم‌ها</h3>
                  {selectedCase.actions.length === 0 ? (
                    <p className="mt-3 rounded-xl bg-[#faf8f4] p-3 text-[10px] text-[#9aa1a4]">هنوز تصمیمی برای این پرونده ثبت نشده است.</p>
                  ) : (
                    <ol className="mt-3 space-y-3 border-r border-[#e7ded2] pr-4">
                      {selectedCase.actions.map((action) => (
                        <li key={action.id} className="relative">
                          <span className="absolute -right-[21px] top-1 size-2.5 rounded-full border-2 border-white bg-[#d8895d] shadow-[0_0_0_1px_#e5c4af]" />
                          <p className="text-[10px] font-black text-[#4f5c63]">{actionLabels[action.action]}</p>
                          <p className="mt-1 text-[10px] leading-6 text-[#7b858a]">{action.reason}</p>
                          <p className="mt-1 text-[9px] text-[#a2a8aa]">{formatDate(action.created_at)} · {action.affected_reports.toLocaleString("fa-IR")} گزارش متأثر</p>
                        </li>
                      ))}
                    </ol>
                  )}
                </section>

                <section className="rounded-[1.25rem] border border-[#e9e1d7] bg-[#faf8f4] p-4 sm:p-5">
                  <div>
                    <p className="text-[9px] font-black tracking-wider text-[#b16b48]">تصمیم مالک مرکزی</p>
                    <h3 className="mt-1 text-sm font-black text-[#344149]">ثبت نتیجهٔ رسیدگی</h3>
                    <p className="mt-1 text-[10px] leading-6 text-[#8d9699]">
                      دلیل تصمیم در تاریخچه باقی می‌ماند. پنهان‌کردن، نظر را از منوی عمومی خارج می‌کند اما داده و سابقهٔ آن را حذف نمی‌کند.
                    </p>
                  </div>

                  <label className="mt-4 block text-[10px] font-bold text-[#58656b]">
                    دلیل یا یادداشت رسیدگی
                    <textarea
                      value={reason}
                      onChange={(event) => setReason(event.target.value)}
                      maxLength={1000}
                      rows={3}
                      placeholder="شواهد بررسی و دلیل تصمیم را بنویسید..."
                      className="mt-2 w-full resize-y rounded-xl border border-[#e5ded4] bg-white px-3 py-3 text-[11px] leading-6 outline-none transition placeholder:text-[#b0b5b5] focus:border-[#e5a27c]"
                    />
                  </label>
                  <div className="mt-1 flex items-center justify-between gap-2 text-[9px] text-[#a3a9aa]">
                    <span>حداقل ۴ نویسه · حداکثر ۱۰۰۰</span>
                    <span>{reason.length.toLocaleString("fa-IR")} / ۱۰۰۰</span>
                  </div>

                  {actionError && <p role="alert" className="mt-3 rounded-lg bg-[#fff0ea] px-3 py-2 text-[10px] leading-5 text-[#a54c2f]">{actionError}</p>}
                  <div className="mt-4 flex flex-wrap gap-2">
                    {(selectedCase.caseStatus === "pending") && (
                      <button type="button" disabled={isPending || initialError || reason.trim().length < 4} onClick={() => runAction("start_review")} className="min-h-10 rounded-xl bg-[#2b4658] px-3.5 text-[10px] font-bold text-white transition hover:bg-[#385c73] disabled:cursor-not-allowed disabled:opacity-40">
                        شروع بررسی
                      </button>
                    )}
                    {(selectedCase.caseStatus === "pending" || selectedCase.caseStatus === "in_review") && (
                      <>
                        <button type="button" disabled={isPending || initialError || reason.trim().length < 4} onClick={() => runAction("dismiss_reports")} className="min-h-10 rounded-xl border border-[#dedbd4] bg-white px-3.5 text-[10px] font-bold text-[#657077] transition hover:bg-[#f1efea] disabled:cursor-not-allowed disabled:opacity-40">
                          رد گزارش‌ها
                        </button>
                        {selectedCase.visibilityStatus === "visible" && (
                          <button type="button" disabled={isPending || initialError || reason.trim().length < 4} onClick={() => runAction("hide_review")} className="min-h-10 rounded-xl bg-[#b9573c] px-3.5 text-[10px] font-bold text-white transition hover:bg-[#9e482f] disabled:cursor-not-allowed disabled:opacity-40">
                            پنهان‌کردن نظر
                          </button>
                        )}
                      </>
                    )}
                    {selectedCase.visibilityStatus === "hidden" && (
                      <button type="button" disabled={isPending || initialError || reason.trim().length < 4} onClick={() => runAction("restore_review")} className="min-h-10 rounded-xl bg-[#47775b] px-3.5 text-[10px] font-bold text-white transition hover:bg-[#386349] disabled:cursor-not-allowed disabled:opacity-40">
                        بازگرداندن نمایش عمومی
                      </button>
                    )}
                  </div>
                  {isPending && <p className="mt-3 text-[10px] text-[#8b969a]">در حال ثبت تصمیم و تاریخچهٔ آن...</p>}
                </section>
              </div>
            </>
          )}
        </section>
      </div>
    </section>
  );
}
