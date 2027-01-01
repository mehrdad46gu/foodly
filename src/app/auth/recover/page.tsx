import Link from "next/link";
import { AuthShell } from "@/components/marketing/auth-shell";
import { startPasswordRecoveryAction } from "@/app/login/actions";

type RecoveryPageProps = {
  searchParams: Promise<{ error?: string }>;
};

export default async function RecoveryPage({ searchParams }: RecoveryPageProps) {
  const { error } = await searchParams;
  const smsOtpEnabled = process.env.FOODLY_SMS_OTP_ENABLED === "true";

  return (
    <AuthShell
      eyebrow="بازیابی حساب"
      title="بازیابی رمز عبور"
      description="برای بازیابی، شماره تلفن تأییدشدهٔ حساب باید با کد پیامکی تأیید شود."
    >
      {error && (
        <p role="alert" className="mt-6 rounded-xl border border-[#f1c8b7] bg-[#fff5f0] px-4 py-3 text-sm leading-7 text-[#a44726]">
          {error === "otp-unavailable" ? "بازیابی تا اتصال سرویس پیامک فعال نمی‌شود." : "شماره یا درخواست را بررسی کنید و دوباره تلاش کنید."}
        </p>
      )}
      {smsOtpEnabled ? (
        <form action={startPasswordRecoveryAction} className="mt-7 space-y-5">
          <div>
            <label htmlFor="phone" className="mb-2 block text-sm font-bold text-[#37424b]">شماره تلفن</label>
            <input
              id="phone"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              required
              placeholder="0912..."
              dir="ltr"
              className="min-h-12 w-full rounded-xl border border-[#e7e0d7] bg-[#fffdfa] px-4 text-left text-sm outline-none transition focus:border-[#ef783d] focus:ring-4 focus:ring-[#ef783d]/10"
            />
          </div>
          <button type="submit" className="min-h-12 w-full rounded-xl bg-[#ef783d] px-5 text-sm font-bold text-white transition hover:bg-[#dc672e]">
            ارسال کد بازیابی
          </button>
        </form>
      ) : (
        <div className="mt-7 rounded-2xl border border-[#f0dfc5] bg-[#fffbf2] p-4">
          <p className="text-sm font-black text-[#986334]">بازیابی پیامکی موقتاً غیرفعال است</p>
          <p className="mt-2 text-xs leading-7 text-[#7e7569]">
            این فرایند پس از راه‌اندازی و آزمایش سرویس پیامک فعال خواهد شد.
          </p>
        </div>
      )}
      <div className="mt-6 border-t border-[#f0ebe4] pt-5 text-center">
        <Link href="/login" className="text-xs font-bold text-[#c45e30] hover:underline">بازگشت به ورود</Link>
      </div>
    </AuthShell>
  );
}
