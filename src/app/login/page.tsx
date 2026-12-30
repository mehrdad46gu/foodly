import Link from "next/link";
import { FoodlyLogo } from "@/components/brand/foodly-logo";
import { loginAction } from "./actions";

type LoginPageProps = {
  searchParams: Promise<{ error?: string }>;
};

const errors: Record<string, string> = {
  "invalid-input": "شماره تلفن یا ایمیل را بررسی کنید.",
  "password-required": "این دستگاه قبلاً تأیید شده است؛ برای ورود رمز عبور لازم است.",
  credentials: "اطلاعات ورود صحیح نیست.",
  "device-limit": "این حساب هم‌اکنون روی پنج دستگاه فعال است. ابتدا یکی از نشست‌های قبلی را خارج کنید.",
  "otp-unavailable": "برای این حساب شماره تلفن تأییدشده‌ای در دسترس نیست. با پشتیبانی تماس پیامکی بگیرید.",
  "otp-send": "ارسال پیامک انجام نشد. تنظیمات پیامک یا شماره تلفن را بررسی کنید.",
  "otp-expired": "فرایند تأیید منقضی شده است. دوباره درخواست ورود بدهید.",
  "security-config": "تنظیمات امنیتی ورود کامل نیست. ورود موقتاً در دسترس نیست.",
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { error } = await searchParams;

  return (
    <main className="grid min-h-screen place-items-center px-5 py-12">
      <section className="w-full max-w-md rounded-[2rem] border border-[#ece5dc] bg-white p-7 shadow-[0_24px_70px_rgba(80,56,37,0.08)] sm:p-9">
        <div className="mb-9 flex justify-center">
          <Link href="/"><FoodlyLogo /></Link>
        </div>
        <div className="text-center">
          <p className="text-xs font-bold text-[#dc6b35]">پنل مدیریت Foodly</p>
          <h1 className="mt-3 text-2xl font-black text-[#202a32]">ورود به حساب</h1>
          <p className="mt-3 text-sm leading-7 text-[#737d85]">
            با شماره تلفن یا ایمیل ثبت‌شده و رمز عبور وارد شوید.
          </p>
        </div>

        {error && (
          <p role="alert" className="mt-6 rounded-xl border border-[#f1c8b7] bg-[#fff5f0] px-4 py-3 text-sm leading-7 text-[#a44726]">
            {errors[error] ?? "ورود انجام نشد. دوباره تلاش کنید."}
          </p>
        )}

        <form action={loginAction} className="mt-7 space-y-5">
          <div>
            <label htmlFor="identifier" className="mb-2 block text-sm font-semibold text-[#37424b]">شماره تلفن یا ایمیل</label>
            <input
              id="identifier"
              name="identifier"
              type="text"
              inputMode="text"
              autoComplete="username"
              required
              maxLength={254}
              placeholder="مثلاً 0912... یا name@example.com"
              className="min-h-12 w-full rounded-xl border border-[#e7e0d7] bg-[#fffdfa] px-4 text-left text-sm outline-none transition focus:border-[#ef783d] focus:ring-4 focus:ring-[#ef783d]/10"
              dir="ltr"
            />
          </div>
          <div>
            <label htmlFor="password" className="mb-2 block text-sm font-semibold text-[#37424b]">رمز عبور</label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              maxLength={128}
              placeholder="برای دستگاه تأییدشده"
              className="min-h-12 w-full rounded-xl border border-[#e7e0d7] bg-[#fffdfa] px-4 text-left text-sm outline-none transition focus:border-[#ef783d] focus:ring-4 focus:ring-[#ef783d]/10"
              dir="ltr"
            />
            <p className="mt-2 text-[11px] leading-6 text-[#90989e]">
              ورود از دستگاه جدید با کد پیامکی انجام می‌شود و به رمز عبور نیاز ندارد.
            </p>
          </div>
          <button type="submit" className="min-h-12 w-full rounded-xl bg-[#ef783d] px-5 text-sm font-bold text-white transition hover:bg-[#dc672e]">
            ورود به Foodly
          </button>
        </form>

        <div className="mt-6 flex items-center justify-between text-xs text-[#737d85]">
          <Link className="font-semibold text-[#c45e30] hover:underline" href="/auth/recover">فراموشی رمز عبور</Link>
          <Link className="hover:underline" href="/">صفحه اصلی</Link>
        </div>
        <p className="mt-7 border-t border-[#f0ebe4] pt-5 text-center text-xs leading-6 text-[#92999e]">
          ساخت حساب مدیر رستوران پس از خرید و تأیید اشتراک انجام می‌شود.
        </p>
      </section>
    </main>
  );
}
