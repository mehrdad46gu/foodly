import Link from "next/link";
import { AuthShell } from "@/components/marketing/auth-shell";
import { loginAction } from "./actions";

type LoginPageProps = {
  searchParams: Promise<{ error?: string }>;
};

const errors: Record<string, string> = {
  "invalid-input": "شماره تلفن یا ایمیل را بررسی کنید.",
  "password-required": "این دستگاه قبلاً تأیید شده است؛ برای ورود رمز عبور لازم است.",
  credentials: "اطلاعات ورود صحیح نیست.",
  "device-limit": "این حساب هم‌اکنون روی پنج دستگاه فعال است. ابتدا یکی از نشست‌های قبلی را خارج کنید.",
  "otp-unavailable": "برای این حساب شمارهٔ تأییدشدهٔ قابل‌استفاده پیدا نشد یا سرویس پیامک هنوز آماده نیست.",
  "otp-send": "ارسال پیامک انجام نشد. تنظیمات پیامک یا شماره تلفن را بررسی کنید.",
  "otp-expired": "فرایند تأیید منقضی شده است. دوباره درخواست ورود بدهید.",
  "security-config": "تنظیمات امنیتی ورود کامل نیست. ورود موقتاً در دسترس نیست.",
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { error } = await searchParams;

  return (
    <AuthShell
      eyebrow="پنل مدیریت Foodly"
      title="ورود به حساب"
      description="با شماره تلفن یا ایمیل ثبت‌شده و رمز عبور وارد شوید."
    >
      {error && (
        <p role="alert" className="mt-6 rounded-xl border border-[#f1c8b7] bg-[#fff5f0] px-4 py-3 text-sm leading-7 text-[#a44726]">
          {errors[error] ?? "ورود انجام نشد. دوباره تلاش کنید."}
        </p>
      )}

      <div className="mt-6 rounded-2xl border border-[#f0dfc5] bg-[#fffbf2] p-4">
        <p className="text-xs font-black text-[#986334]">وضعیت ورود پیامکی</p>
        <p className="mt-2 text-xs leading-7 text-[#7e7569]">
          ورود از دستگاه جدید به تأیید پیامکی نیاز دارد. تا اتصال نهایی سرویس پیامک، ورود از دستگاه جدید فعال نیست؛ دستگاهی که قبلاً تأیید شده باشد می‌تواند با رمز عبور وارد شود.
        </p>
      </div>

      <form action={loginAction} className="mt-7 space-y-5">
        <div>
          <label htmlFor="identifier" className="mb-2 block text-sm font-bold text-[#37424b]">شماره تلفن یا ایمیل</label>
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
          <label htmlFor="password" className="mb-2 block text-sm font-bold text-[#37424b]">رمز عبور</label>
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
        </div>
        <button type="submit" className="min-h-12 w-full rounded-xl bg-[#ef783d] px-5 text-sm font-bold text-white transition hover:bg-[#dc672e]">
          ورود به Foodly
        </button>
      </form>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-xs text-[#737d85]">
        <Link className="font-bold text-[#c45e30] hover:underline" href="/auth/recover">فراموشی رمز عبور</Link>
        <Link className="font-bold text-[#c45e30] hover:underline" href="/register">ساخت حساب مدیر</Link>
      </div>
      <p className="mt-7 border-t border-[#f0ebe4] pt-5 text-center text-xs leading-6 text-[#92999e]">
        ساخت حساب مدیر رستوران پس از خرید و تأیید اشتراک انجام می‌شود.
      </p>
    </AuthShell>
  );
}
