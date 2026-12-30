import Link from "next/link";
import { requireVerifiedAccount } from "@/lib/subscriptions/session";
import { requestSubscriptionRefundAction } from "./actions";

type Props = { searchParams: Promise<{ error?: string; success?: string; status?: string }> };

const paymentStatusNames: Record<string, string> = {
  created: "ایجادشده",
  gateway_pending: "در انتظار پرداخت",
  verified: "پرداخت موفق",
  failed: "ناموفق",
  review_required: "نیازمند بررسی",
  refund_approved: "بازپرداخت تأییدشده",
  refunded: "بازپرداخت‌شده",
};

const refundStatusNames: Record<string, string> = {
  pending: "در انتظار بررسی",
  approved: "تأیید شده؛ در انتظار تکمیل بازپرداخت",
  denied: "رد شده",
  completed: "بازپرداخت انجام شده",
};

const errors: Record<string, string> = {
  "refund-input": "شناسه پرداخت یا دلیل درخواست معتبر نیست.",
  "refund-subscription-inactive": "برای این اشتراک امکان ثبت درخواست بازپرداخت وجود ندارد.",
  "refund-payment-ineligible": "این پرداخت شرایط ثبت درخواست بازپرداخت را ندارد.",
  "refund-request-failed": "ثبت درخواست بازپرداخت انجام نشد.",
};

function toman(value: number): string {
  return new Intl.NumberFormat("fa-IR").format(value) + " تومان";
}

function date(value: string | null): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Tehran",
  }).format(new Date(value));
}

export default async function SubscriptionPage({ searchParams }: Props) {
  const params = await searchParams;
  const { admin, userId, profile } = await requireVerifiedAccount();

  const { data: subscription } = await admin
    .from("subscriptions")
    .select("id, restaurant_id, status, starts_at, expires_at")
    .eq("owner_user_id", userId)
    .maybeSingle();

  const [{ data: payments }, { data: invoices }, { data: refunds }] = await Promise.all([
    admin
      .from("subscription_payments")
      .select("id, plan_title_snapshot, duration_months, base_amount_toman, coupon_discount_toman, plan_discount_toman, payable_amount_toman, status, ref_id, paid_at, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(50),
    admin
      .from("subscription_invoices")
      .select("id, invoice_number, payment_id, duration_months, base_amount_toman, discount_amount_toman, payable_amount_toman, ref_id, issued_at")
      .eq("user_id", userId)
      .order("issued_at", { ascending: false })
      .limit(50),
    admin
      .from("subscription_refund_requests")
      .select("id, payment_id, reason, status, review_note, created_at, reviewed_at, completed_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(30),
  ]);

  const requestedPaymentIds = new Set((refunds ?? []).map((refund) => refund.payment_id));
  const latestVerifiedPaymentId = (payments ?? [])
    .filter((payment) => payment.status === "verified")
    .sort((a, b) => new Date(b.paid_at ?? b.created_at).getTime() - new Date(a.paid_at ?? a.created_at).getTime())[0]?.id;
  const statusFilter = ["all", "success", "failed"].includes(params.status ?? "")
    ? params.status ?? "all"
    : "all";
  const visiblePayments = (payments ?? []).filter((payment) => {
    if (statusFilter === "success") return payment.status === "verified" || payment.status === "refunded";
    if (statusFilter === "failed") return payment.status === "failed";
    return true;
  });
  const active =
    subscription?.status === "active" &&
    // eslint-disable-next-line react-hooks/purity -- server-render request-time expiry guard
    new Date(subscription.expires_at).getTime() > Date.now();

  return (
    <main className="min-h-screen bg-[#f7f4ee] px-5 py-10 sm:px-8">
      <div className="mx-auto max-w-5xl">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <Link href="/" className="text-xl font-black tracking-tight text-[#202a32]">foodly<span className="text-[#ef783d]">.</span></Link>
          <div className="text-sm text-[#69727b]">{profile.full_name ?? "حساب مدیر"}</div>
        </header>

        <section className="mt-10 rounded-[1.8rem] bg-[#202a32] p-6 text-white sm:p-8">
          <p className="text-xs font-bold text-[#ffb18a]">مدیریت اشتراک</p>
          <h1 className="mt-3 text-2xl font-black sm:text-3xl">اشتراک و پرداخت‌ها</h1>
          {subscription ? (
            <div className="mt-6 grid gap-4 sm:grid-cols-3">
              <div><p className="text-xs text-white/55">وضعیت</p><p className="mt-2 font-bold">{active ? "فعال" : "منقضی یا غیرفعال"}</p></div>
              <div><p className="text-xs text-white/55">شروع دوره فعلی</p><p className="mt-2 font-bold">{date(subscription.starts_at)}</p></div>
              <div><p className="text-xs text-white/55">پایان دوره فعلی</p><p className="mt-2 font-bold">{date(subscription.expires_at)}</p></div>
            </div>
          ) : (
            <p className="mt-4 text-sm leading-7 text-white/70">برای این حساب هنوز اشتراک ثبت نشده است.</p>
          )}
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/subscribe" className="inline-flex min-h-11 items-center rounded-xl bg-[#ef783d] px-5 text-sm font-bold text-white hover:bg-[#dc672e]">خرید یا تمدید اشتراک</Link>
            {subscription && !subscription.restaurant_id && active && <Link href="/subscribe" className="inline-flex min-h-11 items-center rounded-xl border border-white/25 px-5 text-sm font-semibold text-white">ادامه ثبت رستوران</Link>}
            {subscription?.restaurant_id && active && <Link href="/dashboard" className="inline-flex min-h-11 items-center rounded-xl border border-white/25 px-5 text-sm font-semibold text-white">بازگشت به پنل</Link>}
          </div>
        </section>

        {params.error && <p role="alert" className="mt-6 rounded-xl border border-[#f1c8b7] bg-[#fff5f0] px-4 py-3 text-sm leading-7 text-[#a44726]">{errors[params.error] ?? "عملیات موردنظر انجام نشد."}</p>}
        {params.success === "refund-requested" && <p role="status" className="mt-6 rounded-xl border border-[#d9e8d9] bg-white px-4 py-3 text-sm leading-7 text-[#42684a]">درخواست بازپرداخت ثبت شد و برای بررسی به مالک Foodly ارجاع می‌شود.</p>}
        {params.success === "payment-verified" && <p role="status" className="mt-6 rounded-xl border border-[#d9e8d9] bg-white px-4 py-3 text-sm leading-7 text-[#42684a]">پرداخت تأیید شد و اشتراک به‌روزرسانی شد.</p>}

        <section className="mt-8 rounded-2xl border border-[#e9e3da] bg-white p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-black text-[#26323a]">تاریخچه پرداخت‌ها</h2>
            <div className="flex gap-2 text-xs font-semibold">
              <Link href="/subscription?status=all" className={statusFilter === "all" ? "rounded-full bg-[#fff0e7] px-3 py-2 text-[#bd5b2e]" : "rounded-full px-3 py-2 text-[#737d85]"}>همه</Link>
              <Link href="/subscription?status=success" className={statusFilter === "success" ? "rounded-full bg-[#fff0e7] px-3 py-2 text-[#bd5b2e]" : "rounded-full px-3 py-2 text-[#737d85]"}>موفق</Link>
              <Link href="/subscription?status=failed" className={statusFilter === "failed" ? "rounded-full bg-[#fff0e7] px-3 py-2 text-[#bd5b2e]" : "rounded-full px-3 py-2 text-[#737d85]"}>ناموفق</Link>
            </div>
          </div>

          <div className="mt-5 space-y-3">
            {visiblePayments.length === 0 && <p className="rounded-xl bg-[#faf8f4] p-4 text-sm text-[#7b858c]">پرداختی در این بخش ثبت نشده است.</p>}
            {visiblePayments.map((payment) => (
              <article key={payment.id} className="rounded-xl border border-[#eee8df] p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-bold text-[#303a42]">{payment.plan_title_snapshot}</p>
                    <p className="mt-1 text-xs text-[#8a9298]">{date(payment.created_at)} · {payment.duration_months} ماه</p>
                  </div>
                  <div className="text-left">
                    <p className="font-black text-[#26323a]">{toman(Number(payment.payable_amount_toman))}</p>
                    <p className="mt-1 text-xs text-[#7b858c]">{paymentStatusNames[payment.status] ?? payment.status}</p>
                  </div>
                </div>
                {payment.ref_id && <p className="mt-3 text-xs text-[#7b858c]">شناسه پیگیری زرین‌پال: <span dir="ltr">{payment.ref_id}</span></p>}
                {payment.status === "verified" && active && payment.id === latestVerifiedPaymentId && !requestedPaymentIds.has(payment.id) && (
                  <details className="mt-4 rounded-lg bg-[#faf8f4] p-3">
                    <summary className="cursor-pointer text-xs font-semibold text-[#9b5633]">درخواست بازپرداخت کامل</summary>
                    <form action={requestSubscriptionRefundAction} className="mt-3 space-y-3">
                      <input type="hidden" name="payment_id" value={payment.id} />
                      <label htmlFor={"reason-" + payment.id} className="block text-xs font-semibold text-[#5b666e]">دلیل درخواست</label>
                      <textarea id={"reason-" + payment.id} name="reason" minLength={10} maxLength={1000} required rows={3} className="w-full rounded-lg border border-[#e7e0d7] bg-white p-3 text-sm outline-none focus:border-[#ef783d]" />
                      <button type="submit" className="min-h-10 rounded-lg border border-[#e7b79f] px-4 text-xs font-bold text-[#a94d25] hover:bg-[#fff5ef]">ارسال درخواست</button>
                    </form>
                  </details>
                )}
              </article>
            ))}
          </div>
        </section>

        <section className="mt-8 rounded-2xl border border-[#e9e3da] bg-white p-5 sm:p-7">
          <h2 className="text-lg font-black text-[#26323a]">فاکتورهای دیجیتال</h2>
          <div className="mt-5 space-y-3">
            {(invoices ?? []).length === 0 && <p className="rounded-xl bg-[#faf8f4] p-4 text-sm text-[#7b858c]">هنوز فاکتوری صادر نشده است.</p>}
            {(invoices ?? []).map((invoice) => (
              <article key={invoice.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#eee8df] p-4">
                <div>
                  <p className="font-bold text-[#303a42]">{invoice.invoice_number}</p>
                  <p className="mt-1 text-xs text-[#8a9298]">{date(invoice.issued_at)} · {invoice.duration_months} ماه</p>
                  <p className="mt-1 text-xs text-[#8a9298]">شناسه تراکنش: <span dir="ltr">{invoice.ref_id}</span></p>
                </div>
                <div className="text-left">
                  <p className="font-black text-[#26323a]">{toman(Number(invoice.payable_amount_toman))}</p>
                  <p className="mt-1 text-xs text-[#7b858c]">تخفیف: {toman(Number(invoice.discount_amount_toman))}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-8 rounded-2xl border border-[#e9e3da] bg-white p-5 sm:p-7">
          <h2 className="text-lg font-black text-[#26323a]">درخواست‌های بازپرداخت</h2>
          <div className="mt-5 space-y-3">
            {(refunds ?? []).length === 0 && <p className="rounded-xl bg-[#faf8f4] p-4 text-sm text-[#7b858c]">درخواستی ثبت نشده است.</p>}
            {(refunds ?? []).map((refund) => (
              <article key={refund.id} className="rounded-xl border border-[#eee8df] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm font-bold text-[#303a42]">{refundStatusNames[refund.status] ?? refund.status}</p>
                  <p className="text-xs text-[#8a9298]">{date(refund.created_at)}</p>
                </div>
                <p className="mt-3 text-sm leading-7 text-[#69727b]">{refund.reason}</p>
                {refund.review_note && <p className="mt-2 text-xs leading-6 text-[#8a9298]">یادداشت بررسی: {refund.review_note}</p>}
              </article>
            ))}
          </div>
        </section>

        <p className="mt-8 text-center text-xs leading-7 text-[#8a9298]">
          در صورت تأیید درخواست بازپرداخت، دسترسی اشتراک فوراً لغو می‌شود. تکمیل بازگشت وجه از سوی ارائه‌دهنده پرداخت، پس از بررسی مالک Foodly ثبت خواهد شد.
        </p>
      </div>
    </main>
  );
}
