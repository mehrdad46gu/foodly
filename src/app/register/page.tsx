import Link from "next/link";
import { FoodlyLogo } from "@/components/brand/foodly-logo";
import { startRegistrationAction } from "./actions";

type Props = { searchParams: Promise<{ error?: string }> };

const errors: Record<string, string> = {
  "invalid-phone": "شماره تلفن معتبر وارد کنید.",
  "otp-send": "ارسال کد انجام نشد. تنظیمات پیامک را بررسی کنید.",
  "phone-verification-required": "برای ادامه، شماره تلفن باید تأیید شود.",
};

export default async function RegisterPage({ searchParams }: Props) {
  const { error } = await searchParams;

  return (
    <main className="grid min-h-screen place-items-center px-5 py-12">
      <section className="w-full max-w-md rounded-[2rem] border border-[#ece5dc] bg-white p-7 shadow-[0_24px_70px_rgba(80,56,37,0.08)] sm:p-9">
        <div className="mb-9 flex justify-center"><Link href="/"><FoodlyLogo /></Link></div>
        <div className="text-center">
          <p className="text-xs font-bold text-[#dc6b35]">شروع همکاری با Foodly</p>
          <h1 className="mt-3 text-2xl font-black text-[#202a32]">ساخت حساب مدیر</h1>
          <p className="mt-3 text-sm leading-7 text-[#737d85]">
            ابتدا شماره تلفن را تأیید می‌کنید؛ سپس اشتراک را انتخاب می‌کنید و اطلاعات رستوران را ثبت می‌کنید.
          </p>
        </div>

        {error && <p role="alert" className="mt-6 rounded-xl border border-[#f1c8b7] bg-[#fff5f0] px-4 py-3 text-sm leading-7 text-[#a44726]">{errors[error] ?? "درخواست انجام نشد. دوباره تلاش کنید."}</p>}

        <form action={startRegistrationAction} className="mt-7 space-y-5">
          <div>
            <label htmlFor="phone" className="mb-2 block text-sm font-semibold text-[#37424b]">شماره تلفن همراه</label>
            <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" required maxLength={20} placeholder="0912..." dir="ltr" className="min-h-12 w-full rounded-xl border border-[#e7e0d7] bg-[#fffdfa] px-4 text-left text-sm outline-none focus:border-[#ef783d] focus:ring-4 focus:ring-[#ef783d]/10" />
          </div>
          <button type="submit" className="min-h-12 w-full rounded-xl bg-[#ef783d] px-5 text-sm font-bold text-white transition hover:bg-[#dc672e]">ارسال کد تأیید</button>
        </form>

        <div className="mt-6 text-center text-xs text-[#737d85]">
          قبلاً حساب ساخته‌اید؟ <Link className="font-semibold text-[#c45e30] hover:underline" href="/login">ورود به حساب</Link>
        </div>
      </section>
    </main>
  );
}
