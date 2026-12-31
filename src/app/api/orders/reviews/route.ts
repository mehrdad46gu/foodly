import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type ReviewBody = {
  action?: unknown;
  orderId?: unknown;
  customerAccessToken?: unknown;
  menuItemId?: unknown;
  reviewId?: unknown;
  rating?: unknown;
  comment?: unknown;
  reason?: unknown;
  details?: unknown;
};

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const tokenPattern = /^[a-f0-9]{64}$/i;

const messages: Record<string, string> = {
  invalid_customer_review: "امتیاز یا متن نظر معتبر نیست.",
  customer_review_order_not_found: "سفارش یا کد پیگیری معتبر نیست.",
  customer_review_order_not_delivered: "ثبت نظر فقط پس از تحویل سفارش ممکن است.",
  customer_review_item_not_ordered: "فقط برای غذای ثبت‌شده در همین سفارش می‌توانید نظر بدهید.",
  customer_review_edit_window_closed: "مهلت ۲۴ ساعته ویرایش یا حذف این نظر تمام شده است.",
  customer_review_already_deleted: "این نظر قبلاً حذف شده است.",
  customer_review_not_found: "نظر موردنظر پیدا نشد.",
  invalid_customer_review_report: "اطلاعات گزارش نظر معتبر نیست.",
  customer_review_not_reportable: "این نظر قابل گزارش نیست.",
};

function publicError(message: string) {
  const key = Object.keys(messages).find((candidate) => message.includes(candidate));
  return key ? messages[key] : "عملیات نظر انجام نشد. دوباره تلاش کنید.";
}

export async function POST(request: Request) {
  let body: ReviewBody;
  try {
    body = await request.json() as ReviewBody;
  } catch {
    return NextResponse.json({ error: "درخواست قابل خواندن نیست." }, { status: 400 });
  }

  if (
    typeof body.orderId !== "string" ||
    !uuidPattern.test(body.orderId) ||
    typeof body.customerAccessToken !== "string" ||
    !tokenPattern.test(body.customerAccessToken) ||
    !["list", "save", "delete", "report"].includes(String(body.action))
  ) {
    return NextResponse.json({ error: "اطلاعات دسترسی به نظر معتبر نیست." }, { status: 400 });
  }

  if (body.action === "save" && (
    typeof body.menuItemId !== "string" ||
    !uuidPattern.test(body.menuItemId) ||
    !Number.isInteger(body.rating) ||
    Number(body.rating) < 1 ||
    Number(body.rating) > 5 ||
    typeof body.comment !== "string" ||
    body.comment.length > 1000
  )) {
    return NextResponse.json({ error: messages.invalid_customer_review }, { status: 400 });
  }

  if (body.action === "delete" && (
    typeof body.reviewId !== "string" || !uuidPattern.test(body.reviewId)
  )) {
    return NextResponse.json({ error: "شناسه نظر معتبر نیست." }, { status: 400 });
  }

  if (body.action === "report" && (
    typeof body.reviewId !== "string" ||
    !uuidPattern.test(body.reviewId) ||
    !["inappropriate", "spam", "false_information", "other"].includes(String(body.reason)) ||
    (body.details !== undefined && (typeof body.details !== "string" || body.details.length > 500))
  )) {
    return NextResponse.json({ error: messages.invalid_customer_review_report }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const common = {
    p_order_id: body.orderId,
    p_customer_access_token: body.customerAccessToken,
  };

  if (body.action === "list") {
    const { data, error } = await supabase.rpc("get_customer_order_reviews", common);
    if (error || !data) {
      return NextResponse.json({ error: publicError(error?.message ?? "customer_review_order_not_found") }, { status: 404 });
    }
    return NextResponse.json({ reviews: data }, { headers: { "Cache-Control": "no-store" } });
  }

  if (body.action === "save") {
    const { data, error } = await supabase.rpc("save_customer_food_review", {
      ...common,
      p_menu_item_id: body.menuItemId,
      p_rating: Number(body.rating),
      p_comment: body.comment,
    });
    if (error || !data) {
      const message = error?.message ?? "invalid_customer_review";
      const status = message.includes("edit_window_closed") ? 409 :
        message.includes("not_delivered") ? 409 :
        message.includes("not_ordered") ? 403 :
        message.includes("not_found") ? 404 : 400;
      return NextResponse.json({ error: publicError(message) }, { status });
    }
    return NextResponse.json({ review: data }, { status: 201, headers: { "Cache-Control": "no-store" } });
  }

  if (body.action === "delete") {
    const { data, error } = await supabase.rpc("delete_customer_food_review", {
      ...common,
      p_review_id: body.reviewId,
    });
    if (error || !data) {
      const message = error?.message ?? "customer_review_not_found";
      return NextResponse.json(
        { error: publicError(message) },
        { status: message.includes("edit_window_closed") ? 409 : 404 },
      );
    }
    return NextResponse.json({ success: true });
  }

  const { data, error } = await supabase.rpc("report_customer_food_review", {
    ...common,
    p_review_id: body.reviewId,
    p_reason: body.reason,
    p_details: typeof body.details === "string" ? body.details : "",
  });
  if (error || !data) {
    const message = error?.message ?? "invalid_customer_review_report";
    return NextResponse.json({ error: publicError(message) }, { status: message.includes("not_reportable") ? 403 : 400 });
  }

  return NextResponse.json({ success: true });
}
