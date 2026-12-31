import { redirect } from "next/navigation";
import { getCurrentUserContext } from "@/lib/auth/context";
import { respondToFoodReviewAction } from "./actions";

export const dynamic = "force-dynamic";

type FoodReview = {
  id: string;
  order_number: number;
  menu_item_id: string;
  menu_item_name: string;
  customer_display_name: string;
  rating: number;
  comment: string;
  response_text: string | null;
  response_at: string | null;
  created_at: string;
  report_count: number;
};

const ratingLabel = (rating: number) => "★".repeat(rating) + "☆".repeat(5 - rating);
const dateLabel = (value: string) => new Intl.DateTimeFormat("fa-IR", {
  timeZone: "Asia/Tehran",
  dateStyle: "medium",
  timeStyle: "short",
}).format(new Date(value));

export default async function RestaurantReviewsPage({ searchParams }: {
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const context = await getCurrentUserContext();
  if (context.membership.role !== "manager") redirect("/no-access");

  const query = await searchParams;
  const { data, error } = await context.supabase.rpc("list_restaurant_food_reviews", { p_limit: 200 });
  const reviews = Array.isArray(data) ? data as FoodReview[] : [];

  const errorMessages: Record<string, string> = {
    invalid: "متن پاسخ باید بین ۲ تا ۱۰۰۰ نویسه باشد.",
    answered: "برای این نظر قبلاً پاسخ ثبت شده است؛ پاسخ دوم مجاز نیست.",
    missing: "نظر موردنظر پیدا نشد یا دیگر قابل پاسخ‌گویی نیست.",
    save: "ثبت پاسخ انجام نشد. دوباره تلاش کنید.",
  };

  return (
    <div className="space-y-6">
      <header>
        <p className="text-[10px] font-black tracking-widest text-[#d66b37]">مدیریت بازخورد</p>
        <h1 className="mt-2 text-2xl font-black sm:text-3xl">نظرهای مشتریان</h1>
        <p className="mt-2 max-w-2xl text-xs leading-7 text-[#899197]">
          فقط نظرهای مربوط به سفارش‌های تحویل‌شده نمایش داده می‌شوند. نظرها خودکار منتشر می‌شوند؛ مدیر امکان حذف یا تأیید آن‌ها را ندارد و برای هر نظر فقط یک پاسخ ثبت می‌کند.
        </p>
      </header>

      {query.error && <p role="alert" className="rounded-xl border border-[#f1d0c0] bg-[#fff4ee] p-4 text-xs leading-6 text-[#a64c2a]">{errorMessages[query.error] ?? "عملیات انجام نشد."}</p>}
      {query.success === "responded" && <p role="status" className="rounded-xl border border-[#cfe6d5] bg-[#f0f8f1] p-4 text-xs text-[#3d7650]">پاسخ ثبت شد و در صفحه عمومی غذا نمایش داده می‌شود.</p>}
      {error && <p role="alert" className="rounded-xl border border-[#f1d0c0] bg-[#fff4ee] p-4 text-xs text-[#a64c2a]">دریافت نظرها انجام نشد. صفحه را تازه‌سازی کنید.</p>}

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#ebe5dc] bg-white p-5"><p className="text-[10px] text-[#92999e]">نظرهای قابل مشاهده</p><p className="mt-2 text-3xl font-black">{reviews.length.toLocaleString("fa-IR")}</p></div>
        <div className="rounded-2xl border border-[#ebe5dc] bg-white p-5"><p className="text-[10px] text-[#92999e]">پاسخ‌داده‌شده</p><p className="mt-2 text-3xl font-black">{reviews.filter((review) => review.response_text).length.toLocaleString("fa-IR")}</p></div>
        <div className="rounded-2xl border border-[#ebe5dc] bg-white p-5"><p className="text-[10px] text-[#92999e]">گزارش‌های ثبت‌شده</p><p className="mt-2 text-3xl font-black">{reviews.reduce((sum, review) => sum + Number(review.report_count || 0), 0).toLocaleString("fa-IR")}</p></div>
      </div>

      {reviews.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#ddd5ca] bg-white p-10 text-center">
          <h2 className="font-black">هنوز نظری ثبت نشده است</h2>
          <p className="mt-2 text-xs text-[#92999e]">پس از تحویل سفارش و ثبت نظر توسط مشتری، بازخوردها در این بخش قرار می‌گیرند.</p>
        </div>
      ) : (
        <section className="space-y-4">
          {reviews.map((review) => (
            <article key={review.id} className="rounded-[1.4rem] border border-[#ebe5dc] bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-black">{review.menu_item_name}</p>
                  <p className="mt-1 text-[10px] text-[#92999e]">سفارش #{Number(review.order_number).toLocaleString("fa-IR")} · {review.customer_display_name} · {dateLabel(review.created_at)}</p>
                </div>
                <div className="text-left">
                  <p className="text-base tracking-widest text-[#d48b32]">{ratingLabel(review.rating)}</p>
                  <p className="mt-1 text-[10px] text-[#92999e]">{Number(review.report_count).toLocaleString("fa-IR")} گزارش</p>
                </div>
              </div>
              {review.comment && <p className="mt-4 whitespace-pre-wrap rounded-xl bg-[#fbf7f1] p-4 text-xs leading-7 text-[#59666d]">{review.comment}</p>}
              {review.response_text ? (
                <div className="mt-4 rounded-xl border-r-2 border-[#e58a55] bg-[#fff9f3] p-4">
                  <p className="text-[10px] font-black text-[#9b6547]">پاسخ ثبت‌شده</p>
                  <p className="mt-2 whitespace-pre-wrap text-xs leading-7 text-[#59666d]">{review.response_text}</p>
                  {review.response_at && <p className="mt-2 text-[10px] text-[#92999e]">{dateLabel(review.response_at)}</p>}
                </div>
              ) : (
                <form action={respondToFoodReviewAction} className="mt-4 space-y-3">
                  <input type="hidden" name="review_id" value={review.id} />
                  <label className="block text-xs font-bold text-[#59666d]">
                    پاسخ مدیر مجموعه
                    <textarea name="response_text" required minLength={2} maxLength={1000} rows={3} placeholder="پاسخ محترمانه و مرتبط با نظر مشتری..." className="mt-2 w-full rounded-xl border border-[#e8e1d8] bg-white px-3 py-3 text-xs leading-6 outline-none focus:border-[#ed9a6d]" />
                  </label>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10px] text-[#92999e]">پس از ثبت، پاسخ قابل ویرایش یا جایگزینی نیست.</span>
                    <button type="submit" className="min-h-10 rounded-xl bg-[#202a32] px-5 text-xs font-bold text-white">ثبت پاسخ</button>
                  </div>
                </form>
              )}
              {Number(review.report_count) > 0 && <p className="mt-4 rounded-lg bg-[#fff4ee] px-3 py-2 text-[10px] leading-6 text-[#a64c2a]">این نظر {Number(review.report_count).toLocaleString("fa-IR")} بار گزارش شده است. بررسی و تصمیم درباره حذف، در پنل پشتیبانی مرکزی انجام می‌شود.</p>}
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
