import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/marketing/auth-shell";
import { verifyLoginOtpAction } from "../actions";

type VerifyPageProps = {
  searchParams: Promise<{ error?: string }>;
};

export default async function VerifyLoginOtpPage({ searchParams }: VerifyPageProps) {
  const store = await cookies();
  const flow = store.get("foodly_auth_flow")?.value;
  const phone = store.get("foodly_auth_phone")?.value;
  const { error } = await searchParams;

  if (flow !== "login" || !phone) redirect("/login?error=otp-expired");

  const lastDigits = phone.slice(-4);

  return (
    <AuthShell
      eyebrow="تأیید امنیتی ورود"
      title="کد پیامکی را وارد کنید"
      description={"کد شش‌رقمی ارسال‌شده به شماره‌ای با چهار رقم پایانی " + lastDigits + " را وارد کنید."}
    >
      {error && (
        <p role="alert" className="mt-6 rounded-xl border border-[#f1c8b7] bg-[#fff5f0] p-3 text-sm leading-7 text-[#a44726]">
          کد صحیح نیست یا اعتبار آن پایان یافته است.
        </p>
      )}
      <form action={verifyLoginOtpAction} className="mt-7 space-y-5">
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
          تأیید و ورود
        </button>
      </form>
      <div className="mt-6 border-t border-[#f0ebe4] pt-5 text-center">
        <Link className="text-xs font-bold text-[#c45e30] hover:underline" href="/login">بازگشت به ورود</Link>
      </div>
    </AuthShell>
  );
}
