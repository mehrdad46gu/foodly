import Link from "next/link";
import { AuthShell } from "@/components/marketing/auth-shell";
import { startRegistrationAction } from "./actions";

type Props = { searchParams: Promise<{ error?: string }> };

const errors: Record<string, string> = {
  "invalid-phone": "شماره تلفن معتبر وارد کنید.",
  "otp-send": "ارسال کد انجام نشد. تنظیمات پیامک را بررسی کنید.",
  "phone-verification-required": "برای ادامه، شماره تلفن باید تأیید شود.",
  "otp-unavailable": "ثبت‌نام تا اتصال سرویس پیامک فعال نمی‌شود.",
};

export default async function RegisterPage({ searchParams }: Props) {
  const { error } = await searchParams;
  const smsOtpEnabled = process.env.FOODLY_SMS_OTP_ENABLED === "true";

  return (
    <AuthShell
      eyebrow="شروع همکاری با Foodly"
      title="ساخت حساب مدیر"
      description="ابتدا شماره تلفن مدیر تأیید می‌شود؛ سپس اشتراک انتخاب و اطلاعات رستوران ثبت خواهد شد."
    >
      {error && (
        <p role="alert" className="mt-6 rounded-xl border border-[#f1c8b7] bg-[#fff5f0] px-4 py-3 text-sm leading-7 text-[#a44726]">
          {errors[error] ?? "درخواست انجام نشد. دوباره تلاش کنید."}
        </p>
      )}

      {smsOtpEnabled ? (
        <form action={startRegistrationAction} className="mt-7 space-y-5">
          <div>
            <label htmlFor="phone" className="mb-2 block text-sm font-bold text-[#37424b]">شماره تلفن همراه</label>
            <input
              id="phone"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              required
              maxLength={20}
              placeholder="0912..."
              dir="ltr"
              className="min-h-12 w-full rounded-xl border border-[#e7e0d7] bg-[#fffdfa] px-4 text-left text-sm outline-none transition focus:border-[#ef783d] focus:ring-4 focus:ring-[#ef783d]/10"
            />
          </div>
          <button type="submit" className="min-h-12 w-full rounded-xl bg-[#ef783d] px-5 text-sm font-bold text-white transition hover:bg-[#dc672e]">
            ارسال کد تأیید
          </button>
        </form>
      ) : (
        <div className="mt-7 rounded-2xl border border-[#f0dfc5] bg-[#fffbf2] p-4">
          <p className="text-sm font-black text-[#986334]">ثبت‌نام پیامکی هنوز فعال نشده است</p>
          <p className="mt-2 text-xs leading-7 text-[#7e7569]">
            ساخت حساب نیازمند تأیید شماره تلفن است. پس از اتصال و آزمایش سرویس پیامک، این فرم فعال خواهد شد.
          </p>
          <button type="button" disabled className="mt-4 min-h-12 w-full cursor-not-allowed rounded-xl bg-[#e8ddd4] px-5 text-sm font-bold text-[#9b8f85]">
            ارسال کد؛ به‌زودی فعال می‌شود
          </button>
        </div>
      )}

      <div className="mt-6 border-t border-[#f0ebe4] pt-5 text-center text-xs text-[#737d85]">
        قبلاً حساب ساخته‌اید؟ <Link className="font-bold text-[#c45e30] hover:underline" href="/login">ورود به حساب</Link>
      </div>
    </AuthShell>
  );
}
