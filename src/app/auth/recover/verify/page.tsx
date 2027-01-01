import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/marketing/auth-shell";
import { verifyRecoveryOtpAction } from "@/app/login/actions";

type VerifyRecoveryPageProps = {
  searchParams: Promise<{ error?: string }>;
};

export default async function VerifyRecoveryPage({ searchParams }: VerifyRecoveryPageProps) {
  const store = await cookies();
  const flow = store.get("foodly_auth_flow")?.value;
  const phone = store.get("foodly_auth_phone")?.value;
  const { error } = await searchParams;

  if (flow !== "reset" || !phone) redirect("/auth/recover?error=otp-expired");

  return (
    <AuthShell
      eyebrow="بازیابی حساب"
      title="تأیید شماره تلفن"
      description={"کد ارسال‌شده به شماره‌ای با چهار رقم پایانی " + phone.slice(-4) + " را وارد کنید."}
    >
      {error && (
        <p role="alert" className="mt-6 rounded-xl border border-[#f1c8b7] bg-[#fff5f0] p-3 text-sm leading-7 text-[#a44726]">
          کد نادرست است یا اعتبار آن پایان یافته است.
        </p>
      )}
      <form action={verifyRecoveryOtpAction} className="mt-7 space-y-5">
        <div>
          <label htmlFor="token" className="mb-2 block text-sm font-bold text-[#37424b]">کد شش‌رقمی</label>
          <input
            id="token"
            name="token"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            minLength={6}
            maxLength={6}
            required
            dir="ltr"
            className="min-h-14 w-full rounded-xl border border-[#e7e0d7] bg-[#fffdfa] text-center text-2xl font-bold tracking-[0.5em] outline-none transition focus:border-[#ef783d] focus:ring-4 focus:ring-[#ef783d]/10"
          />
        </div>
        <button type="submit" className="min-h-12 w-full rounded-xl bg-[#ef783d] px-5 text-sm font-bold text-white transition hover:bg-[#dc672e]">
          تأیید شماره
        </button>
      </form>
      <div className="mt-6 border-t border-[#f0ebe4] pt-5 text-center">
        <Link href="/login" className="text-xs font-bold text-[#c45e30] hover:underline">بازگشت به ورود</Link>
      </div>
    </AuthShell>
  );
}
