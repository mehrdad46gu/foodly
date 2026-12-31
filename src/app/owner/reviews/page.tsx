import Link from "next/link";
import { requireFoodlyOwner } from "@/lib/subscriptions/owner";
import { CentralReviewModeration } from "@/components/owner/central-review-moderation";

export const dynamic = "force-dynamic";

type ReportRow = {
  id: string;
  restaurant_id: string;
  review_id: string;
  reporting_order_id: string;
  reason: "inappropriate" | "spam" | "false_information" | "other";
  details: string;
  created_at: string;
  case_status: "pending" | "in_review" | "actioned" | "dismissed";
  resolution_note: string | null;
  resolved_by: string | null;
  resolved_at: string | null;
};

type ReviewRow = {
  id: string;
  restaurant_id: string;
  menu_item_name: string;
  customer_display_name: string;
  rating: number;
  comment: string;
  response_text: string | null;
  created_at: string;
  visibility_status: "visible" | "hidden";
  moderation_reason: string | null;
  moderated_at: string | null;
};

type RestaurantRow = { id: string; name: string; slug: string };
type OrderRow = { id: string; order_number: number; local_order_date: string };
type ActionRow = {
  id: string;
  review_id: string;
  action: "review_started" | "reports_dismissed" | "review_hidden" | "review_restored";
  reason: string;
  from_visibility_status: "visible" | "hidden";
  to_visibility_status: "visible" | "hidden";
  affected_reports: number;
  created_at: string;
};

type CaseStatus = "pending" | "in_review" | "actioned" | "dismissed";

function deriveCaseStatus(reports: ReportRow[]): CaseStatus {
  const statuses = new Set(reports.map((report) => report.case_status));
  if (statuses.has("pending")) return "pending";
  if (statuses.has("in_review")) return "in_review";
  if (statuses.has("actioned")) return "actioned";
  return "dismissed";
}

export default async function OwnerReviewModerationPage() {
  const { admin, profile } = await requireFoodlyOwner();

  const { data: rawReports, error: reportsError } = await admin
    .from("customer_food_review_reports")
    .select("id, restaurant_id, review_id, reporting_order_id, reason, details, created_at, case_status, resolution_note, resolved_by, resolved_at")
    .order("created_at", { ascending: false })
    .limit(400);

  const reports = (rawReports ?? []) as ReportRow[];
  const reviewIds = [...new Set(reports.map((report) => report.review_id))];
  const restaurantIds = [...new Set(reports.map((report) => report.restaurant_id))];
  const orderIds = [...new Set(reports.map((report) => report.reporting_order_id))];

  let reviews: ReviewRow[] = [];
  let restaurants: RestaurantRow[] = [];
  let orders: OrderRow[] = [];
  let actions: ActionRow[] = [];
  let dataError = Boolean(reportsError);

  if (reviewIds.length > 0) {
    const { data, error } = await admin
      .from("customer_food_reviews")
      .select("id, restaurant_id, menu_item_name, customer_display_name, rating, comment, response_text, created_at, visibility_status, moderation_reason, moderated_at")
      .in("id", reviewIds);
    reviews = (data ?? []) as ReviewRow[];
    dataError = dataError || Boolean(error);

    const { data: actionData, error: actionError } = await admin
      .from("customer_food_review_moderation_actions")
      .select("id, review_id, action, reason, from_visibility_status, to_visibility_status, affected_reports, created_at")
      .in("review_id", reviewIds)
      .order("created_at", { ascending: false })
      .limit(500);
    actions = (actionData ?? []) as ActionRow[];
    dataError = dataError || Boolean(actionError);
  }

  if (restaurantIds.length > 0) {
    const { data, error } = await admin
      .from("restaurants")
      .select("id, name, slug")
      .in("id", restaurantIds);
    restaurants = (data ?? []) as RestaurantRow[];
    dataError = dataError || Boolean(error);
  }

  if (orderIds.length > 0) {
    const { data, error } = await admin
      .from("orders")
      .select("id, order_number, local_order_date")
      .in("id", orderIds);
    orders = (data ?? []) as OrderRow[];
    dataError = dataError || Boolean(error);
  }

  const reviewMap = new Map(reviews.map((review) => [review.id, review]));
  const restaurantMap = new Map(restaurants.map((restaurant) => [restaurant.id, restaurant]));
  const orderMap = new Map(orders.map((order) => [order.id, order]));
  const reportsByReview = new Map<string, ReportRow[]>();

  for (const report of reports) {
    const existing = reportsByReview.get(report.review_id) ?? [];
    existing.push(report);
    reportsByReview.set(report.review_id, existing);
  }

  const cases = [...reportsByReview.entries()]
    .flatMap(([reviewId, caseReports]) => {
      const review = reviewMap.get(reviewId);
      if (!review) return [];
      const restaurant = restaurantMap.get(review.restaurant_id);
      const caseActions = actions.filter((action) => action.review_id === reviewId);
      const sortedReports = [...caseReports].sort((a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );

      return [{
        reviewId,
        restaurantName: restaurant?.name ?? "مجموعهٔ نامشخص",
        restaurantSlug: restaurant?.slug ?? "",
        menuItemName: review.menu_item_name,
        customerDisplayName: review.customer_display_name,
        rating: Number(review.rating),
        comment: review.comment,
        responseText: review.response_text,
        reviewCreatedAt: review.created_at,
        visibilityStatus: review.visibility_status,
        moderationReason: review.moderation_reason,
        moderatedAt: review.moderated_at,
        caseStatus: deriveCaseStatus(caseReports),
        reportCount: caseReports.length,
        pendingCount: caseReports.filter((item) => item.case_status === "pending").length,
        inReviewCount: caseReports.filter((item) => item.case_status === "in_review").length,
        reports: sortedReports.map((report) => ({
          id: report.id,
          reason: report.reason,
          details: report.details,
          createdAt: report.created_at,
          caseStatus: report.case_status,
          resolutionNote: report.resolution_note,
          resolvedAt: report.resolved_at,
          reportingOrderNumber: orderMap.get(report.reporting_order_id)?.order_number ?? null,
        })),
        actions: caseActions,
        latestReportAt: sortedReports[0]?.created_at ?? review.created_at,
      }];
    })
    .sort((a, b) => new Date(b.latestReportAt).getTime() - new Date(a.latestReportAt).getTime());

  return (
    <main className="min-h-screen bg-[#f5f2ec] px-4 py-6 text-[#202a32] sm:px-7 sm:py-9">
      <div className="mx-auto max-w-[1440px]">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link href="/" className="text-2xl font-black tracking-tight text-[#202a32]">foodly<span className="text-[#ef783d]">.</span></Link>
            <p className="mt-1 text-[11px] text-[#858d92]">فضای مالک مرکزی · {profile.full_name ?? "مالک Foodly"}</p>
          </div>
          <nav className="flex items-center gap-2">
            <Link href="/owner" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72] transition hover:border-[#edb18f]">داشبورد مرکزی</Link>
            <Link href="/owner/restaurants" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72] transition hover:border-[#edb18f]">کسب‌وکارها</Link>
            <Link href="/owner/subscriptions" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72] transition hover:border-[#edb18f] hover:text-[#b65b31]">اشتراک‌ها و پرداخت‌ها</Link>
            <Link href="/" className="rounded-xl bg-[#202a32] px-3 py-2.5 text-[11px] font-bold text-white transition hover:bg-[#34434d]">سایت اصلی</Link>
                      <Link href="/owner/announcements" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72] transition hover:border-[#edb18f]">اطلاعیه‌های رسمی</Link>
          <Link href="/owner/finance" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72] transition hover:border-[#edb18f]">گزارش مالی</Link>
          </nav>
        </header>

        {dataError && (
          <div role="alert" className="mt-6 rounded-2xl border border-[#efd0c1] bg-[#fff7f2] px-4 py-3 text-xs leading-6 text-[#a24d2c]">
            دریافت کامل پرونده‌ها انجام نشد. صفحه را تازه‌سازی کنید؛ هیچ تغییری در اطلاعات ثبت نشده است.
          </div>
        )}

        <CentralReviewModeration cases={cases} initialError={dataError} />
      </div>
    </main>
  );
}
