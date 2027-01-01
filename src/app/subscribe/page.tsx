import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireVerifiedAccount } from "@/lib/subscriptions/session";
import {
  continuePaidRegistrationAction,
  startSubscriptionCheckoutAction,
} from "./actions";

type Props = { searchParams: Promise<{ error?: string }> };

const errors: Record<string, string> = {
  "invalid-plan": "دوره انتخاب‌شده معتبر نیست.",
  "invalid-coupon": "قالب کد تخفیف معتبر نیست.",
  "coupon-unavailable": "کد تخفیف نامعتبر، منقضی یا غیرقابل‌استفاده است.",
  "daily-limit": "حداکثر پنج تلاش پرداخت در روز مجاز است. فردا دوباره تلاش کنید.",
  "payment-intent": "ساخت درخواست پرداخت انجام نشد.",
  "gateway-unavailable": "درگاه پرداخت در دسترس نیست یا درخواست آن ناموفق بود.",
  "payment-start-failed": "ثبت درخواست درگاه کامل نشد. پرداخت جدیدی آغاز نکنید و وضعیت را بررسی کنید.",
  "registration-not-available": "اشتراک فعال و آماده ثبت رستوران پیدا نشد.",
  "verified-payment-not-found": "تراکنش تأییدشده برای تکمیل ثبت‌نام پیدا نشد.",
  "registration-grant-failed": "ساخت لینک امن ثبت‌نام ناموفق بود.",
  "callback-invalid": "اطلاعات بازگشت از درگاه معتبر نیست.",
  "payment-not-found": "تراکنش متناظر با بازگشت درگاه پیدا نشد.",
  "payment-already-processed": "این تراکنش قبلاً تعیین تکلیف شده است.",
  "payment-cancelled": "پرداخت توسط کاربر لغو یا ناموفق اعلام شد.",
  "payment-review": "نتیجه پرداخت مبهم است و تا بررسی سرور اشتراک فعال نمی‌شود.",
  "payment-verification-failed": "تأیید پرداخت از سوی درگاه موفق نبود.",
  "registration-grant-missing": "مجوز ثبت رستوران پیدا نشد. دوباره از همین صفحه ادامه دهید.",
  "registration-grant-expired": "مجوز ثبت رستوران منقضی شده است. دوباره از همین صفحه ادامه دهید.",
  "payment-verified": "پرداخت تأیید شد. ثبت اطلاعات رستوران را تکمیل کنید.",
  "payment-review-pending": "یک پرداخت پیشین نیازمند بررسی است؛ تا تعیین تکلیف آن پرداخت تازه‌ای آغاز نمی‌شود.",
  "refund-review-pending": "درخواست بازپرداخت شما در حال بررسی است؛ تا پایان بررسی پرداخت تازه‌ای آغاز نمی‌شود.",
  "staff-account": "این حساب به‌عنوان کارمند به رستوران دیگری متصل است و برای خرید اشتراک مستقل قابل استفاده نیست.",
  "payment-pending": "یک پرداخت اشتراک هنوز در جریان است. برای جلوگیری از دوبار پرداخت، تا مشخص‌شدن نتیجه همان تراکنش، پرداخت دیگری آغاز نمی‌شود.",
  "payment-disabled": "پرداخت آنلاین هنوز فعال نشده است. در حال حاضر فقط می‌توانید اطلاعات اشتراک را مشاهده کنید.",
};

function toman(value: number): string {
  return new Intl.NumberFormat("fa-IR").format(value) + " تومان";
}

export default async function SubscribePage({ searchParams }: Props) {
  const { error } = await searchParams;
  const supabase = await createSupabaseServerClient();
  const paymentGatewayEnabled = process.env.FOODLY_PAYMENT_GATEWAY_ENABLED === "true";

  const { data: plansData } = await supabase
    .from("subscription_plans")
    .select("id, code, title, duration_months, price_toman, discount_percent")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  let canContinueRegistration = false;
  let signedIn = false;
  const { data: claimsData } = await supabase.auth.getClaims();
  if (typeof claimsData?.claims?.sub === "string") {
    signedIn = true;
    const account = await requireVerifiedAccount();
    const { data: subscription } = await account.admin
      .from("subscriptions")
      .select("status, expires_at, restaurant_id")
      .eq("owner_user_id", account.userId)
      .maybeSingle();
    canContinueRegistration = Boolean(
      subscription &&
        subscription.status === "active" &&
        !subscription.restaurant_id &&
        // eslint-disable-next-line react-hooks/purity -- authoritative expiry is rechecked by the server action and database RPC
        new Date(subscription.expires_at).getTime() > Date.now(),
    );
  }

  const plans = plansData ?? [];

  return (
    <main className="min-h-screen bg-[#f7f4ee] px-5 py-12 sm:px-8">
      <div className="mx-auto max-w-5xl">
        <header className="flex items-center justify-between">
          <Link href="/" className="text-xl font-black tracking-tight text-[#202a32]">foodly<span className="text-[#ef783d]">.</span></Link>
          <Link href={signedIn ? "/login" : "/register"} className="text-sm font-semibold text-[#bd5b2e] hover:underline">{signedIn ? "تغییر حساب" : "ساخت حساب مدیر"}</Link>
        </header>

        <section className="mx-auto mt-12 max-w-2xl text-center">
          <p className="text-xs font-bold text-[#d96a34]">اشتراک Foodly</p>
          <h1 className="mt-4 text-3xl font-black tracking-tight text-[#202a32] sm:text-4xl">یک دوره انتخاب کنید</h1>
          <p className="mt-4 text-sm leading-8 text-[#737d85]">
            همه دوره‌ها امکانات یکسان دارند. تمدید زودهنگام از پایان اشتراک فعلی ادامه پیدا می‌کند و روزهای باقی‌مانده از بین نمی‌روند.
          </p>
        </section>

        {error && <p role="alert" className="mx-auto mt-8 max-w-2xl rounded-xl border border-[#f1c8b7] bg-[#fff5f0] px-4 py-3 text-sm leading-7 text-[#a44726]">{errors[error] ?? "درخواست انجام نشد. دوباره تلاش کنید."}</p>}

        {canContinueRegistration && (
          <section className="mx-auto mt-8 max-w-2xl rounded-2xl border border-[#d9e8d9] bg-white p-5">
            <h2 className="font-bold text-[#263b2b]">پرداخت تأیید شده است</h2>
            <p className="mt-2 text-sm leading-7 text-[#66776a]">برای تکمیل فرایند، اطلاعات رستوران را ثبت کنید.</p>
            <form action={continuePaidRegistrationAction} className="mt-4">
              <button className="min-h-11 rounded-xl bg-[#ef783d] px-5 text-sm font-bold text-white" type="submit">ادامه ثبت رستوران</button>
            </form>
          </section>
        )}

        {plans.length === 0 ? (
          <p className="mt-10 rounded-2xl border border-[#e9e3da] bg-white p-6 text-center text-sm text-[#737d85]">در حال حاضر دوره فعالی برای خرید تعریف نشده است.</p>
        ) : (
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {plans.map((plan) => (
              <article key={plan.id} className="rounded-[1.7rem] border border-[#e9e3da] bg-white p-6 shadow-[0_12px_35px_rgba(80,56,37,0.05)]">
                <p className="text-sm font-bold text-[#d96a34]">{plan.title}</p>
                <p className="mt-4 text-2xl font-black text-[#202a32]">{toman(Number(plan.price_toman))}</p>
                <p className="mt-2 text-xs text-[#8a9298]">{plan.duration_months} ماه دسترسی کامل</p>
                {plan.discount_percent > 0 && <p className="mt-2 text-xs font-semibold text-[#4f7956]">{new Intl.NumberFormat("fa-IR").format(plan.discount_percent)}٪ تخفیف دوره‌ای</p>}
                <form action={startSubscriptionCheckoutAction} className="mt-6 space-y-3">
                  <input type="hidden" name="plan_code" value={plan.code} />
                  <div>
                    <label className="mb-2 block text-xs font-semibold text-[#5b666e]" htmlFor={"coupon-" + plan.id}>کد تخفیف (اختیاری)</label>
                    <input id={"coupon-" + plan.id} name="coupon_code" type="text" maxLength={32} placeholder="کد تخفیف" className="min-h-11 w-full rounded-xl border border-[#e7e0d7] bg-[#fffdfa] px-3 text-sm uppercase outline-none focus:border-[#ef783d]" dir="ltr" />
                  </div>
                  {paymentGatewayEnabled ? (
                    <button type="submit" className="min-h-12 w-full rounded-xl bg-[#ef783d] px-4 text-sm font-bold text-white transition hover:bg-[#dc672e]">ادامه به پرداخت</button>
                  ) : (
                    <button type="button" disabled className="min-h-12 w-full cursor-not-allowed rounded-xl bg-[#e8ddd4] px-4 text-sm font-bold text-[#9b8f85]">پرداخت آنلاین به‌زودی فعال می‌شود</button>
                  )}
                </form>
              </article>
            ))}
          </div>
        )}

        <p className="mx-auto mt-8 max-w-2xl text-center text-xs leading-7 text-[#8a9298]">
          مبلغ نهایی در سمت سرور محاسبه و به درگاه ارسال می‌شود. هیچ مبلغ یا تخفیفی از مرورگر پذیرفته نمی‌شود.
          پرداخت فقط برای اشتراک Foodly است و مشتریان رستوران برای سفارش غذا از این درگاه استفاده نمی‌کنند.
        </p>

        {!signedIn && <p className="mt-6 text-center text-sm text-[#737d85]">برای شروع پرداخت، ابتدا <Link href="/register" className="font-bold text-[#bd5b2e] hover:underline">شماره تلفن خود را تأیید و حساب مدیر بسازید</Link>.</p>}
      </div>
    </main>
  );
}
