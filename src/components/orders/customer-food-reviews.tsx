"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";

type OrderedFood = {
  id: string;
  menu_item_id: string;
  item_name: string;
  quantity: number;
};

type Review = {
  id: string;
  menu_item_id: string;
  menu_item_name: string;
  customer_display_name: string;
  rating: number;
  comment: string;
  response_text: string | null;
  created_at: string;
  updated_at?: string;
  deleted_at?: string | null;
  can_edit?: boolean;
};

type ReviewData = {
  own_reviews: Review[];
  public_reviews: Review[];
};

type Draft = { rating: number; comment: string };

const tokenKey = (orderId: string) => "foodly-order:" + orderId;
const ratingLabel = (rating: number) => "★".repeat(rating) + "☆".repeat(5 - rating);
const dateLabel = (value: string) => new Intl.DateTimeFormat("fa-IR", {
  timeZone: "Asia/Tehran",
  dateStyle: "medium",
  timeStyle: "short",
}).format(new Date(value));

const reasonOptions = [
  { value: "inappropriate", label: "محتوای نامناسب" },
  { value: "spam", label: "هرزنامه یا تبلیغ" },
  { value: "false_information", label: "اطلاعات نادرست" },
  { value: "other", label: "سایر موارد" },
];

export function CustomerFoodReviews({
  orderId,
  items,
}: {
  orderId: string;
  items: OrderedFood[];
}) {
  const [token, setToken] = useState("");
  const [data, setData] = useState<ReviewData>({ own_reviews: [], public_reviews: [] });
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [reported, setReported] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const foods = useMemo(() => {
    const unique = new Map<string, OrderedFood>();
    for (const item of items) {
      const existing = unique.get(item.menu_item_id);
      if (existing) {
        existing.quantity += item.quantity;
      } else {
        unique.set(item.menu_item_id, { ...item });
      }
    }
    return [...unique.values()];
  }, [items]);

  const refresh = useCallback(async (accessToken: string) => {
    const response = await fetch("/api/orders/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "list", orderId, customerAccessToken: accessToken }),
      cache: "no-store",
    });
    const result = await response.json() as { reviews?: ReviewData; error?: string };
    if (!response.ok || !result.reviews) {
      throw new Error(result.error ?? "دریافت نظرها انجام نشد.");
    }
    setData({
      own_reviews: Array.isArray(result.reviews.own_reviews) ? result.reviews.own_reviews : [],
      public_reviews: Array.isArray(result.reviews.public_reviews) ? result.reviews.public_reviews : [],
    });
  }, [orderId]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      const savedToken = window.localStorage.getItem(tokenKey(orderId)) ?? "";
      if (!/^[a-f0-9]{64}$/i.test(savedToken)) {
        if (active) {
          setError("کد پیگیری این سفارش در مرورگر پیدا نشد. ابتدا تاریخچه سفارش را با شماره همراه بازیابی کنید.");
          setLoading(false);
        }
        return;
      }

      setToken(savedToken);
      void (async () => {
        try {
          await refresh(savedToken);
        } catch (reason) {
          if (active) setError(reason instanceof Error ? reason.message : "دریافت نظرها انجام نشد.");
        } finally {
          if (active) setLoading(false);
        }
      })();
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [orderId, refresh]);

  function draftFor(menuItemId: string, ownReview?: Review): Draft {
    return drafts[menuItemId] ?? {
      rating: ownReview?.rating ?? 5,
      comment: ownReview?.comment ?? "",
    };
  }

  async function saveReview(event: FormEvent<HTMLFormElement>, menuItemId: string, ownReview?: Review) {
    event.preventDefault();
    if (!token || busy) return;
    const draft = draftFor(menuItemId, ownReview);
    if (draft.comment.trim().length > 1000) {
      setError("متن نظر حداکثر ۱۰۰۰ نویسه است.");
      return;
    }

    setBusy("save:" + menuItemId);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/orders/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save",
          orderId,
          customerAccessToken: token,
          menuItemId,
          rating: draft.rating,
          comment: draft.comment.trim(),
        }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "ثبت نظر انجام نشد.");
      await refresh(token);
      setDrafts((current) => {
        const next = { ...current };
        delete next[menuItemId];
        return next;
      });
      setNotice("نظر شما ثبت شد و پس از ثبت، برای دیگران نمایش داده می‌شود.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "ثبت نظر انجام نشد.");
    } finally {
      setBusy("");
    }
  }

  async function deleteReview(review: Review) {
    if (!token || busy || !review.can_edit) return;
    if (!window.confirm("نظر این غذا حذف شود؟")) return;
    setBusy("delete:" + review.menu_item_id);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/orders/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "delete",
          orderId,
          customerAccessToken: token,
          reviewId: review.id,
        }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "حذف نظر انجام نشد.");
      await refresh(token);
      setDrafts((current) => {
        const next = { ...current };
        delete next[review.menu_item_id];
        return next;
      });
      setNotice("نظر حذف شد.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "حذف نظر انجام نشد.");
    } finally {
      setBusy("");
    }
  }

  async function reportReview(event: FormEvent<HTMLFormElement>, reviewId: string) {
    event.preventDefault();
    if (!token || busy || reported.includes(reviewId)) return;
    const formData = new FormData(event.currentTarget);
    const reason = String(formData.get("reason") ?? "");
    const details = String(formData.get("details") ?? "").trim();
    setBusy("report:" + reviewId);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/orders/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "report",
          orderId,
          customerAccessToken: token,
          reviewId,
          reason,
          details,
        }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "گزارش نظر ثبت نشد.");
      setReported((current) => [...current, reviewId]);
      setNotice("گزارش برای بررسی ثبت شد.");
    } catch (reasonError) {
      setError(reasonError instanceof Error ? reasonError.message : "گزارش نظر ثبت نشد.");
    } finally {
      setBusy("");
    }
  }

  return (
    <section className="space-y-5 rounded-[1.5rem] border border-[#ebe5dc] bg-white p-5 sm:p-7">
      <div>
        <p className="text-[10px] font-black tracking-widest text-[#d66b37]">بازخورد مشتری</p>
        <h2 className="mt-1 text-lg font-black">نظر درباره غذاها</h2>
        <p className="mt-2 text-xs leading-6 text-[#899197]">
          فقط برای غذاهای همین سفارش تحویل‌شده می‌توانید نظر ثبت کنید. تا ۲۴ ساعت پس از ثبت، امکان ویرایش یا حذف وجود دارد.
        </p>
      </div>

      {error && <p role="alert" className="rounded-xl border border-[#f1d0c0] bg-[#fff4ee] p-3 text-xs leading-6 text-[#a64c2a]">{error}</p>}
      {notice && <p role="status" className="rounded-xl border border-[#cfe6d5] bg-[#f0f8f1] p-3 text-xs leading-6 text-[#3d7650]">{notice}</p>}
      {loading && <p className="rounded-xl bg-[#fbf7f1] p-4 text-xs text-[#7b858b]">در حال دریافت نظرها...</p>}

      {!loading && token && <div className="space-y-5">
        {foods.map((food) => {
          const ownReview = data.own_reviews.find((review) => review.menu_item_id === food.menu_item_id && !review.deleted_at);
          const deletedReview = data.own_reviews.find((review) => review.menu_item_id === food.menu_item_id && Boolean(review.deleted_at));
          const otherReviews = data.public_reviews
            .filter((review) => review.menu_item_id === food.menu_item_id && review.id !== ownReview?.id)
            .slice(0, 6);
          const draft = draftFor(food.menu_item_id, ownReview);
          const canWrite = !ownReview && !deletedReview;

          return (
            <article key={food.menu_item_id} className="rounded-2xl border border-[#eee8df] p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-black">{food.item_name}</h3>
                <span className="rounded-full bg-[#faf4ed] px-3 py-1.5 text-[10px] font-bold text-[#9b6547]">تعداد سفارش: {food.quantity.toLocaleString("fa-IR")}</span>
              </div>

              {deletedReview && !ownReview && <p className="mt-4 rounded-xl bg-[#fbf7f1] p-4 text-xs leading-6 text-[#899197]">نظر قبلی این غذا حذف شده است و برای هر غذا در هر سفارش فقط یک نظر ثبت می‌شود.</p>}

              {ownReview ? (
                <div className="mt-4 rounded-xl bg-[#fbf7f1] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm tracking-widest text-[#d48b32]" aria-label={"امتیاز " + ownReview.rating + " از ۵"}>{ratingLabel(ownReview.rating)}</span>
                    <span className="text-[10px] text-[#92999e]">{dateLabel(ownReview.created_at)}</span>
                  </div>
                  {ownReview.comment && <p className="mt-3 whitespace-pre-wrap text-xs leading-7 text-[#59666d]">{ownReview.comment}</p>}
                  {ownReview.response_text && <div className="mt-3 rounded-xl border-r-2 border-[#e58a55] bg-white p-3"><p className="text-[10px] font-black text-[#9b6547]">پاسخ مجموعه</p><p className="mt-1 whitespace-pre-wrap text-xs leading-6 text-[#59666d]">{ownReview.response_text}</p></div>}
                  {ownReview.can_edit ? (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[10px] text-[#7e8a90]">مهلت ویرایش و حذف هنوز فعال است.</span>
                      <button type="button" onClick={() => setDrafts((current) => ({ ...current, [food.menu_item_id]: { rating: ownReview.rating, comment: ownReview.comment } }))} className="min-h-9 rounded-lg border border-[#eaded2] bg-white px-3 text-[10px] font-bold text-[#9b6547]">ویرایش نظر</button>
                      <button type="button" disabled={Boolean(busy)} onClick={() => void deleteReview(ownReview)} className="min-h-9 rounded-lg border border-[#f0d6cb] bg-white px-3 text-[10px] font-bold text-[#a64c2a] disabled:opacity-50">حذف نظر</button>
                    </div>
                  ) : <p className="mt-3 text-[10px] leading-6 text-[#92999e]">مهلت ۲۴ ساعته ویرایش این نظر پایان یافته است.</p>}
                </div>
              ) : null}

              {(canWrite || Boolean(drafts[food.menu_item_id])) && (
                <form onSubmit={(event) => void saveReview(event, food.menu_item_id, ownReview)} className="mt-4 space-y-3">
                  <p className="text-xs font-bold text-[#59666d]">{ownReview ? "ویرایش نظر" : "ثبت امتیاز و نظر"}</p>
                  <label className="block text-xs font-semibold text-[#68747b]">
                    امتیاز غذا
                    <select
                      value={draft.rating}
                      onChange={(event) => setDrafts((current) => ({ ...current, [food.menu_item_id]: { ...draft, rating: Number(event.target.value) } }))}
                      className="mt-2 min-h-11 w-full rounded-xl border border-[#e8e1d8] bg-white px-3 text-xs"
                    >
                      <option value={5}>۵ از ۵ — عالی</option>
                      <option value={4}>۴ از ۵ — خوب</option>
                      <option value={3}>۳ از ۵ — متوسط</option>
                      <option value={2}>۲ از ۵ — ضعیف</option>
                      <option value={1}>۱ از ۵ — نامطلوب</option>
                    </select>
                  </label>
                  <label className="block text-xs font-semibold text-[#68747b]">
                    متن نظر (اختیاری)
                    <textarea
                      value={draft.comment}
                      maxLength={1000}
                      rows={3}
                      onChange={(event) => setDrafts((current) => ({ ...current, [food.menu_item_id]: { ...draft, comment: event.target.value } }))}
                      placeholder="تجربه‌تان درباره این غذا را بنویسید..."
                      className="mt-2 w-full rounded-xl border border-[#e8e1d8] bg-white px-3 py-3 text-xs leading-6 outline-none focus:border-[#ed9a6d]"
                    />
                  </label>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10px] text-[#92999e]">{draft.comment.length.toLocaleString("fa-IR")} / ۱۰۰۰</span>
                    <button type="submit" disabled={Boolean(busy)} className="min-h-10 rounded-xl bg-[#202a32] px-5 text-xs font-bold text-white disabled:opacity-50">
                      {busy === "save:" + food.menu_item_id ? "در حال ثبت..." : ownReview ? "ذخیره ویرایش" : "ثبت نظر"}
                    </button>
                  </div>
                </form>
              )}

              {otherReviews.length > 0 && (
                <div className="mt-5 border-t border-[#eee8df] pt-4">
                  <h4 className="text-xs font-black">نظرهای دیگر مشتریان</h4>
                  <div className="mt-3 space-y-3">
                    {otherReviews.map((review) => (
                      <div key={review.id} className="rounded-xl bg-[#fbf7f1] p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#59666d]">{review.customer_display_name}</span>
                          <span className="text-[11px] tracking-widest text-[#d48b32]">{ratingLabel(review.rating)}</span>
                        </div>
                        {review.comment && <p className="mt-2 whitespace-pre-wrap text-xs leading-6 text-[#59666d]">{review.comment}</p>}
                        {review.response_text && <div className="mt-2 rounded-lg bg-white p-3"><p className="text-[10px] font-black text-[#9b6547]">پاسخ مجموعه</p><p className="mt-1 text-xs leading-6 text-[#59666d]">{review.response_text}</p></div>}
                        {reported.includes(review.id) ? (
                          <p className="mt-2 text-[10px] text-[#3d7650]">گزارش ثبت شده است.</p>
                        ) : (
                          <details className="mt-2">
                            <summary className="cursor-pointer text-[10px] font-semibold text-[#9b6547]">گزارش این نظر</summary>
                            <form onSubmit={(event) => void reportReview(event, review.id)} className="mt-3 space-y-2">
                              <select name="reason" required defaultValue="inappropriate" className="min-h-10 w-full rounded-lg border border-[#e8e1d8] bg-white px-3 text-[11px]">
                                {reasonOptions.map((reason) => <option key={reason.value} value={reason.value}>{reason.label}</option>)}
                              </select>
                              <textarea name="details" maxLength={500} rows={2} placeholder="توضیح تکمیلی (اختیاری)" className="w-full rounded-lg border border-[#e8e1d8] bg-white px-3 py-2 text-[11px]" />
                              <button type="submit" disabled={Boolean(busy)} className="min-h-9 rounded-lg border border-[#eaded2] bg-white px-3 text-[10px] font-bold text-[#9b6547] disabled:opacity-50">
                                {busy === "report:" + review.id ? "در حال ثبت..." : "ارسال گزارش"}
                              </button>
                            </form>
                          </details>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>}
    </section>
  );
}
