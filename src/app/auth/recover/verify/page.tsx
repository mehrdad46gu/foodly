import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { FoodlyLogo } from "@/components/brand/foodly-logo";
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
    <main className="grid min-h-screen place-items-center px-5 py-12">
      <section className="w-full max-w-md rounded-[2rem] border border-[#ece5dc] bg-white p-7 text-center shadow-[0_24px_70px_rgba(80,56,37,0.08)] sm:p-9">
        <div className="mb-8 flex justify-center"><Link href="/"><FoodlyLogo /></Link></div>
        <p className="text-xs font-bold text-[#dc6b35]">بازیابی حساب</p>
        <h1 className="mt-3 text-2xl font-black text-[#202a32]">تأیید شماره تلفن</h1>
        <p className="mt-3 text-sm leading-7 text-[#737d85]">کد ارسال‌شده به شماره‌ای با چهار رقم پایانی {phone.slice(-4)} را وارد کنید.</p>
        {error && <p role="alert" className="mt-5 rounded-xl bg-[#fff5f0] p-3 text-sm text-[#a44726]">کد نادرست است یا اعتبار آن پایان یافته است.</p>}
        <form action={verifyRecoveryOtpAction} className="mt-7 space-y-5">
          <div>
            <label htmlFor="token" className="mb-2 block text-sm font-semibold text-[#37424b]">کد شش‌رقمی</label>
            <input id="token" name="token" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" minLength={6} maxLength={6} required dir="ltr" className="min-h-14 w-full rounded-xl border border-[#e7e0d7] text-center text-2xl font-bold tracking-[0.5em] outline-none focus:border-[#ef783d] focus:ring-4 focus:ring-[#ef783d]/10" />
          </div>
          <button type="submit" className="min-h-12 w-full rounded-xl bg-[#ef783d] px-5 text-sm font-bold text-white hover:bg-[#dc672e]">تأیید شماره</button>
        </form>
      </section>
    </main>
  );
}
