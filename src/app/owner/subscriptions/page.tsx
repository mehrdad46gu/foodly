import Link from "next/link";
import { requireFoodlyOwner } from "@/lib/subscriptions/owner";
import {
  createSubscriptionCouponAction,
  finishSubscriptionRefundAction,
  markReviewedSubscriptionPaymentFailedAction,
  recheckSubscriptionPaymentAction,
  reviewSubscriptionRefundAction,
  toggleSubscriptionCouponAction,
  updateSubscriptionPlanAction,
} from "./actions";

type Props = { searchParams: Promise<{ error?: string; success?: string }> };

const errors: Record<string, string> = {
  "plan-input": "اطلاعات قیمت یا تخفیف معتبر نیست.",
  "plan-save": "ذخیره تغییرات دوره ناموفق بود.",
  "coupon-input": "اطلاعات کد تخفیف را بررسی کنید.",
  "coupon-duplicate": "این کد تخفیف قبلاً ثبت شده است.",
  "coupon-save": "ذخیره کد تخفیف ناموفق بود.",
  "refund-input": "اطلاعات درخواست بازپرداخت معتبر نیست.",
  "refund-review": "بررسی درخواست بازپرداخت ناموفق بود.",
  "refund-finish": "ثبت تکمیل بازپرداخت ناموفق بود.",
  "payment-review-input": "شناسه پرداخت برای بررسی معتبر نیست.",
  "payment-review-stale": "پرداخت دیگر در وضعیت بررسی دستی نیست.",
  "payment-still-review": "زرین‌پال هنوز نتیجه موفق قابل تأیید نداده است؛ وضعیت پرداخت تغییر نکرد.",
  "payment-review-failed": "ثبت نتیجه بررسی پرداخت ناموفق بود.",
};

function toman(value: number): string {
  return new Intl.NumberFormat("fa-IR").format(value) + " تومان";
}

function date(value: string | null): string {
  return value
    ? new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeZone: "Asia/Tehran" }).format(new Date(value))
    : "—";
}

export default async function OwnerSubscriptionsPage({ searchParams }: Props) {
  const params = await searchParams;
  const { admin, profile } = await requireFoodlyOwner();

  const [{ data: plans }, { data: coupons }, { data: refunds }, { data: reviewPayments }] = await Promise.all([
    admin.from("subscription_plans").select("*").order("sort_order"),
    admin.from("subscription_coupons").select("*").order("created_at", { ascending: false }).limit(100),
    admin.from("subscription_refund_requests").select("*").order("created_at", { ascending: false }).limit(100),
    admin.from("subscription_payments").select("id, user_id, amount_rial, authority, plan_title_snapshot, duration_months, created_at").eq("status", "review_required").order("created_at", { ascending: false }).limit(100),
  ]);

  return (
    <main className="min-h-screen bg-[#f7f4ee] px-5 py-10 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link href="/" className="text-xl font-black text-[#202a32]">foodly<span className="text-[#ef783d]">.</span></Link>
            <p className="mt-2 text-xs text-[#818a91]">پنل مدیریت مرکزی اشتراک‌ها · {profile.full_name ?? "مالک Foodly"}</p>
          </div>
          <nav className="flex items-center gap-2">
            <Link href="/owner" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72] transition hover:border-[#edb18f]">داشبورد مرکزی</Link>
            <Link href="/owner/restaurants" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72] transition hover:border-[#edb18f]">کسب‌وکارها</Link>
            <Link href="/owner/reviews" className="rounded-xl border border-[#e6ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72] transition hover:border-[#edb18f] hover:text-[#b65b31]">رسیدگی به گزارش‌ها</Link>
            <Link href="/owner/messages" className="rounded-xl border border-[#e6ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72] transition hover:border-[#edb18f] hover:text-[#b65b31]">مرکز پیامک‌ها</Link>
            <Link href="/subscription" className="text-sm font-semibold text-[#bd5b2e] hover:underline">صفحه اشتراک مدیر رستوران</Link>
                      <Link href="/owner/announcements" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72] transition hover:border-[#edb18f]">اطلاعیه‌های رسمی</Link>
          <Link href="/owner/finance" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72] transition hover:border-[#edb18f]">گزارش مالی</Link>
          </nav>
        </header>

        {params.error && <p role="alert" className="mt-6 rounded-xl border border-[#f1c8b7] bg-[#fff5f0] px-4 py-3 text-sm text-[#a44726]">{errors[params.error] ?? "عملیات ناموفق بود."}</p>}
        {params.success && <p role="status" className="mt-6 rounded-xl border border-[#d9e8d9] bg-white px-4 py-3 text-sm text-[#42684a]">تغییرات ثبت شد.</p>}

        <section className="mt-8 rounded-2xl border border-[#e9e3da] bg-white p-5 sm:p-7">
          <h1 className="text-xl font-black text-[#26323a]">قیمت‌گذاری دوره‌ها</h1>
          <p className="mt-2 text-sm leading-7 text-[#737d85]">مبلغ‌ها به تومان ذخیره می‌شوند. تغییر قیمت فقط بر خریدهای جدید اثر دارد؛ قیمت snapshot تراکنش‌های قبلی دست‌نخورده می‌ماند.</p>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {(plans ?? []).map((plan) => (
              <form key={plan.id} action={updateSubscriptionPlanAction} className="rounded-xl border border-[#eee8df] p-4">
                <input type="hidden" name="plan_id" value={plan.id} />
                <h2 className="font-bold text-[#303a42]">{plan.title}</h2>
                <label className="mt-4 block text-xs font-semibold text-[#5b666e]" htmlFor={"price-" + plan.id}>قیمت (تومان)</label>
                <input id={"price-" + plan.id} name="price_toman" type="number" min="1" step="1" required defaultValue={plan.price_toman} className="mt-2 min-h-11 w-full rounded-lg border border-[#e7e0d7] px-3 text-left text-sm" dir="ltr" />
                <label className="mt-3 block text-xs font-semibold text-[#5b666e]" htmlFor={"discount-" + plan.id}>تخفیف خودکار (%)</label>
                <input id={"discount-" + plan.id} name="discount_percent" type="number" min="0" max="99" step="1" required defaultValue={plan.discount_percent} className="mt-2 min-h-11 w-full rounded-lg border border-[#e7e0d7] px-3 text-left text-sm" dir="ltr" />
                <label className="mt-3 flex items-center gap-2 text-xs text-[#5b666e]"><input type="checkbox" name="is_active" defaultChecked={plan.is_active} /> فعال باشد</label>
                <button type="submit" className="mt-4 min-h-10 w-full rounded-lg bg-[#ef783d] px-3 text-xs font-bold text-white">ذخیره دوره</button>
              </form>
            ))}
          </div>
        </section>

        <section className="mt-8 grid gap-6 lg:grid-cols-[0.85fr_1.15fr]">
          <div className="rounded-2xl border border-[#e9e3da] bg-white p-5 sm:p-7">
            <h2 className="text-lg font-black text-[#26323a]">ساخت کد تخفیف</h2>
            <form action={createSubscriptionCouponAction} className="mt-5 space-y-3">
              <div><label className="mb-1 block text-xs font-semibold text-[#5b666e]" htmlFor="code">کد</label><input id="code" name="code" required minLength={4} maxLength={32} dir="ltr" className="min-h-11 w-full rounded-lg border border-[#e7e0d7] px-3 text-left text-sm uppercase" /></div>
              <div><label className="mb-1 block text-xs font-semibold text-[#5b666e]" htmlFor="title">عنوان داخلی</label><input id="title" name="title" required minLength={2} maxLength={100} className="min-h-11 w-full rounded-lg border border-[#e7e0d7] px-3 text-sm" /></div>
              <div><label className="mb-1 block text-xs font-semibold text-[#5b666e]" htmlFor="discount_type">نوع تخفیف</label><select id="discount_type" name="discount_type" className="min-h-11 w-full rounded-lg border border-[#e7e0d7] bg-white px-3 text-sm"><option value="percent">درصدی</option><option value="fixed_toman">مبلغ ثابت (تومان)</option></select></div>
              <div><label className="mb-1 block text-xs font-semibold text-[#5b666e]" htmlFor="discount_value">مقدار</label><input id="discount_value" name="discount_value" type="number" min="1" max="999999999" required className="min-h-11 w-full rounded-lg border border-[#e7e0d7] px-3 text-left text-sm" dir="ltr" /></div>
              <div><label className="mb-1 block text-xs font-semibold text-[#5b666e]" htmlFor="eligible_months">دوره‌های مجاز</label><select id="eligible_months" name="eligible_months" defaultValue="1,3,6" className="min-h-11 w-full rounded-lg border border-[#e7e0d7] bg-white px-3 text-sm"><option value="1,3,6">۱، ۳ و ۶ ماه</option><option value="1">۱ ماه</option><option value="3">۳ ماه</option><option value="6">۶ ماه</option><option value="3,6">۳ و ۶ ماه</option><option value="1,3">۱ و ۳ ماه</option></select></div>
              <div><label className="mb-1 block text-xs font-semibold text-[#5b666e]" htmlFor="usage_limit">سقف استفاده (خالی = بدون سقف)</label><input id="usage_limit" name="usage_limit" type="number" min="1" step="1" className="min-h-11 w-full rounded-lg border border-[#e7e0d7] px-3 text-left text-sm" dir="ltr" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="mb-1 block text-xs font-semibold text-[#5b666e]" htmlFor="starts_at">شروع</label><input id="starts_at" name="starts_at" type="datetime-local" className="min-h-11 w-full rounded-lg border border-[#e7e0d7] px-2 text-xs" /></div>
                <div><label className="mb-1 block text-xs font-semibold text-[#5b666e]" htmlFor="expires_at">انقضا</label><input id="expires_at" name="expires_at" type="datetime-local" className="min-h-11 w-full rounded-lg border border-[#e7e0d7] px-2 text-xs" /></div>
              </div>
              <button type="submit" className="min-h-11 w-full rounded-lg bg-[#ef783d] px-4 text-sm font-bold text-white">ساخت کد</button>
            </form>
          </div>

          <div className="rounded-2xl border border-[#e9e3da] bg-white p-5 sm:p-7">
            <h2 className="text-lg font-black text-[#26323a]">کدهای ثبت‌شده</h2>
            <div className="mt-5 space-y-3">
              {(coupons ?? []).length === 0 && <p className="rounded-lg bg-[#faf8f4] p-4 text-sm text-[#737d85]">کدی وجود ندارد.</p>}
              {(coupons ?? []).map((coupon) => (
                <article key={coupon.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#eee8df] p-4">
                  <div>
                    <p className="font-bold text-[#303a42]" dir="ltr">{coupon.code}</p>
                    <p className="mt-1 text-xs text-[#7b858c]">{coupon.title} · {coupon.discount_type === "percent" ? new Intl.NumberFormat("fa-IR").format(coupon.discount_value) + "٪" : toman(Number(coupon.discount_value))}</p>
                    <p className="mt-1 text-xs text-[#8a9298]">انقضا: {date(coupon.expires_at)} · دوره‌ها: {coupon.eligible_months.join("، ")}</p>
                  </div>
                  <form action={toggleSubscriptionCouponAction}>
                    <input type="hidden" name="coupon_id" value={coupon.id} />
                    <input type="hidden" name="is_active" value={String(!coupon.is_active)} />
                    <button className="rounded-lg border border-[#e7b79f] px-3 py-2 text-xs font-bold text-[#a94d25]">{coupon.is_active ? "غیرفعال‌کردن" : "فعال‌کردن"}</button>
                  </form>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="mt-8 rounded-2xl border border-[#e9e3da] bg-white p-5 sm:p-7">
          <h2 className="text-lg font-black text-[#26323a]">پرداخت‌های نیازمند بررسی</h2>
          <p className="mt-2 text-sm leading-7 text-[#737d85]">در این بخش می‌توان همان Authority و مبلغ ذخیره‌شده را دوباره از درگاه استعلام کرد. اگر پس از بررسی مستقل مطمئن شدید پرداخت انجام نشده، آن را ناموفق ثبت کنید.</p>
          <div className="mt-5 space-y-3">
            {(reviewPayments ?? []).length === 0 && <p className="rounded-lg bg-[#faf8f4] p-4 text-sm text-[#737d85]">پرداخت مبهمی وجود ندارد.</p>}
            {(reviewPayments ?? []).map((payment) => (
              <article key={payment.id} className="rounded-xl border border-[#eee8df] p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div><p className="font-bold text-[#303a42]">{payment.plan_title_snapshot}</p><p className="mt-1 text-xs text-[#8a9298]">{payment.user_id} · {date(payment.created_at)}</p></div>
                  <p className="font-black text-[#26323a]">{toman(Number(payment.amount_rial) / 10)}</p>
                </div>
                <p className="mt-2 text-xs text-[#8a9298]" dir="ltr">{payment.authority}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <form action={recheckSubscriptionPaymentAction}><input type="hidden" name="payment_id" value={payment.id} /><button className="rounded-lg bg-[#ef783d] px-4 py-2 text-xs font-bold text-white">استعلام مجدد از زرین‌پال</button></form>
                  <form action={markReviewedSubscriptionPaymentFailedAction}><input type="hidden" name="payment_id" value={payment.id} /><button className="rounded-lg border border-[#e7b79f] px-4 py-2 text-xs font-bold text-[#a94d25]">ثبت ناموفق پس از بررسی</button></form>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-8 rounded-2xl border border-[#e9e3da] bg-white p-5 sm:p-7">
          <h2 className="text-lg font-black text-[#26323a]">درخواست‌های بازپرداخت</h2>
          <div className="mt-5 space-y-4">
            {(refunds ?? []).length === 0 && <p className="rounded-lg bg-[#faf8f4] p-4 text-sm text-[#737d85]">درخواستی ثبت نشده است.</p>}
            {(refunds ?? []).map((refund) => (
              <article key={refund.id} className="rounded-xl border border-[#eee8df] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="font-bold text-[#303a42]">درخواست {refund.id.slice(0, 8)}</p>
                  <span className="text-xs text-[#7b858c]">{refund.status}</span>
                </div>
                <p className="mt-3 text-sm leading-7 text-[#69727b]">{refund.reason}</p>
                {refund.status === "pending" && (
                  <form action={reviewSubscriptionRefundAction} className="mt-4 space-y-3">
                    <input type="hidden" name="refund_id" value={refund.id} />
                    <textarea name="review_note" maxLength={1000} rows={2} placeholder="یادداشت بررسی (اختیاری)" className="w-full rounded-lg border border-[#e7e0d7] p-3 text-sm" />
                    <div className="flex flex-wrap gap-2">
                      <button name="approved" value="true" className="rounded-lg bg-[#42684a] px-4 py-2 text-xs font-bold text-white">تأیید کامل و قطع اشتراک</button>
                      <button name="approved" value="false" className="rounded-lg border border-[#e7b79f] px-4 py-2 text-xs font-bold text-[#a94d25]">رد درخواست</button>
                    </div>
                  </form>
                )}
                {refund.status === "approved" && (
                  <div className="mt-4 rounded-lg bg-[#fff8ed] p-3">
                    <p className="text-xs leading-6 text-[#87613b]">اشتراک در زمان تأیید غیرفعال شده است. پس از انجام واقعی بازگشت وجه از طریق پنل ارائه‌دهنده، تکمیل را ثبت کنید.</p>
                    <form action={finishSubscriptionRefundAction} className="mt-3">
                      <input type="hidden" name="refund_id" value={refund.id} />
                      <button className="rounded-lg bg-[#ef783d] px-4 py-2 text-xs font-bold text-white">ثبت تکمیل بازپرداخت</button>
                    </form>
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
