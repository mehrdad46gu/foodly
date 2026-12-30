import Link from "next/link";
import { FoodlyLogo } from "@/components/brand/foodly-logo";
import { verifyRegistrationAction } from "./actions";

type Props = { searchParams: Promise<{ error?: string }> };

const errors: Record<string, string> = {
  "otp-invalid": "کد واردشده معتبر نیست یا منقضی شده است.",
  "otp-expired": "فرایند تأیید منقضی شده است. دوباره ثبت‌نام را آغاز کنید.",
  password: "رمز باید حداقل ۱۲ نویسه و شامل حرف کوچک، حرف بزرگ، عدد و نماد باشد؛ دو رمز نیز باید یکسان باشند.",
  "device-limit": "امکان ثبت دستگاه وجود ندارد. با پشتیبانی پیامکی تماس بگیرید.",
};

export default async function VerifyRegistrationPage({ searchParams }: Props) {
  const { error } = await searchParams;

  return (
    <main className="grid min-h-screen place-items-center px-5 py-12">
      <section className="w-full max-w-md rounded-[2rem] border border-[#ece5dc] bg-white p-7 shadow-[0_24px_70px_rgba(80,56,37,0.08)] sm:p-9">
        <div className="mb-9 flex justify-center"><Link href="/"><FoodlyLogo /></Link></div>
        <div className="text-center">
          <p className="text-xs font-bold text-[#dc6b35]">تأیید شماره تلفن</p>
          <h1 className="mt-3 text-2xl font-black text-[#202a32]">ساخت رمز عبور</h1>
          <p className="mt-3 text-sm leading-7 text-[#737d85]">کد شش‌رقمی پیامک‌شده را وارد کنید و برای حساب مدیر رمز عبور قوی بسازید.</p>
        </div>

        {error && <p role="alert" className="mt-6 rounded-xl border border-[#f1c8b7] bg-[#fff5f0] px-4 py-3 text-sm leading-7 text-[#a44726]">{errors[error] ?? "درخواست انجام نشد."}</p>}

        <form action={verifyRegistrationAction} className="mt-7 space-y-5">
          <div>
            <label htmlFor="token" className="mb-2 block text-sm font-semibold text-[#37424b]">کد پیامک</label>
            <input id="token" name="token" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" minLength={6} maxLength={6} required dir="ltr" className="min-h-12 w-full rounded-xl border border-[#e7e0d7] bg-[#fffdfa] px-4 text-center text-lg tracking-[0.5em] outline-none focus:border-[#ef783d] focus:ring-4 focus:ring-[#ef783d]/10" />
          </div>
          <div>
            <label htmlFor="password" className="mb-2 block text-sm font-semibold text-[#37424b]">رمز عبور</label>
            <input id="password" name="password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required dir="ltr" className="min-h-12 w-full rounded-xl border border-[#e7e0d7] bg-[#fffdfa] px-4 text-left text-sm outline-none focus:border-[#ef783d] focus:ring-4 focus:ring-[#ef783d]/10" />
          </div>
          <div>
            <label htmlFor="confirm_password" className="mb-2 block text-sm font-semibold text-[#37424b]">تکرار رمز عبور</label>
            <input id="confirm_password" name="confirm_password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required dir="ltr" className="min-h-12 w-full rounded-xl border border-[#e7e0d7] bg-[#fffdfa] px-4 text-left text-sm outline-none focus:border-[#ef783d] focus:ring-4 focus:ring-[#ef783d]/10" />
          </div>
          <p className="text-xs leading-6 text-[#8b949b]">حداقل ۱۲ نویسه، شامل حروف کوچک و بزرگ انگلیسی، عدد و نماد.</p>
          <button type="submit" className="min-h-12 w-full rounded-xl bg-[#ef783d] px-5 text-sm font-bold text-white transition hover:bg-[#dc672e]">تأیید و ادامه</button>
        </form>
      </section>
    </main>
  );
}
