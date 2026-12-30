import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { FoodlyLogo } from "@/components/brand/foodly-logo";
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
    <main className="grid min-h-screen place-items-center px-5 py-12">
      <section className="w-full max-w-md rounded-[2rem] border border-[#ece5dc] bg-white p-7 text-center shadow-[0_24px_70px_rgba(80,56,37,0.08)] sm:p-9">
        <div className="mb-8 flex justify-center"><Link href="/"><FoodlyLogo /></Link></div>
        <p className="text-xs font-bold text-[#dc6b35]">تأیید امنیتی ورود</p>
        <h1 className="mt-3 text-2xl font-black text-[#202a32]">کد پیامکی را وارد کنید</h1>
        <p className="mt-3 text-sm leading-7 text-[#737d85]">
          پس از سه تلاش ناموفق برای رمز عبور، ورود با تأیید شماره انجام می‌شود.
          کد به شماره‌ای با چهار رقم پایانی {lastDigits} ارسال شده است.
        </p>
        {error && <p role="alert" className="mt-5 rounded-xl bg-[#fff5f0] p-3 text-sm text-[#a44726]">کد صحیح نیست یا اعتبار آن پایان یافته است.</p>}
        <form action={verifyLoginOtpAction} className="mt-7 space-y-5">
          <div>
            <label htmlFor="token" className="mb-2 block text-sm font-semibold text-[#37424b]">کد شش‌رقمی</label>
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
              className="min-h-14 w-full rounded-xl border border-[#e7e0d7] bg-[#fffdfa] text-center text-2xl font-bold tracking-[0.5em] outline-none focus:border-[#ef783d] focus:ring-4 focus:ring-[#ef783d]/10"
            />
          </div>
          <button type="submit" className="min-h-12 w-full rounded-xl bg-[#ef783d] px-5 text-sm font-bold text-white hover:bg-[#dc672e]">تأیید و ورود</button>
        </form>
        <Link className="mt-6 inline-block text-xs font-semibold text-[#c45e30] hover:underline" href="/login">بازگشت به ورود</Link>
      </section>
    </main>
  );
}
