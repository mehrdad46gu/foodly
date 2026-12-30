import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { FoodlyLogo } from "@/components/brand/foodly-logo";
import { verifyAndAcceptStaffInviteAction } from "../actions";

type VerifyInvitePageProps = {
  searchParams: Promise<{ error?: string }>;
};

export default async function VerifyInvitePage({ searchParams }: VerifyInvitePageProps) {
  const store = await cookies();
  const phone = store.get("foodly_staff_invite_phone")?.value;
  const inviteId = store.get("foodly_staff_invite_id")?.value;
  const { error } = await searchParams;

  if (!phone || !inviteId) redirect("/invite/accept?error=invite-expired");

  let message = "";
  if (error === "otp-invalid") message = "کد تأیید صحیح نیست.";
  if (error === "weak-password") message = "رمز باید دست‌کم ۱۲ نویسه و شامل حروف کوچک و بزرگ، عدد و نماد باشد و با تکرار آن یکسان باشد.";
  if (error === "password-failed") message = "ذخیره رمز عبور انجام نشد. دوباره تلاش کنید.";

  return (
    <main className="grid min-h-screen place-items-center px-5 py-12">
      <section className="w-full max-w-md rounded-[2rem] border border-[#ece5dc] bg-white p-7 shadow-[0_24px_70px_rgba(80,56,37,0.08)] sm:p-9">
        <div className="mb-8 flex justify-center"><Link href="/"><FoodlyLogo /></Link></div>
        <p className="text-center text-xs font-bold text-[#dc6b35]">فعال‌سازی حساب</p>
        <h1 className="mt-3 text-center text-2xl font-black text-[#202a32]">تأیید تلفن و تعیین رمز</h1>
        <p className="mt-3 text-center text-sm leading-7 text-[#737d85]">کد شش‌رقمی ارسال‌شده به شماره‌ای با چهار رقم پایانی {phone.slice(-4)} را وارد کنید و رمز عبور قوی بسازید.</p>
        {message && <p role="alert" className="mt-5 rounded-xl bg-[#fff5f0] p-3 text-sm leading-7 text-[#a44726]">{message}</p>}
        <form action={verifyAndAcceptStaffInviteAction} className="mt-7 space-y-5">
          <div>
            <label htmlFor="token" className="mb-2 block text-sm font-semibold text-[#37424b]">کد شش‌رقمی</label>
            <input id="token" name="token" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" minLength={6} maxLength={6} required dir="ltr" className="min-h-12 w-full rounded-xl border border-[#e7e0d7] px-4 text-center text-xl font-bold tracking-[0.5em] outline-none focus:border-[#ef783d] focus:ring-4 focus:ring-[#ef783d]/10" />
          </div>
          <div>
            <label htmlFor="password" className="mb-2 block text-sm font-semibold text-[#37424b]">رمز عبور</label>
            <input id="password" name="password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required dir="ltr" className="min-h-12 w-full rounded-xl border border-[#e7e0d7] px-4 text-left text-sm outline-none focus:border-[#ef783d] focus:ring-4 focus:ring-[#ef783d]/10" />
          </div>
          <div>
            <label htmlFor="password_confirmation" className="mb-2 block text-sm font-semibold text-[#37424b]">تکرار رمز عبور</label>
            <input id="password_confirmation" name="password_confirmation" type="password" autoComplete="new-password" minLength={12} maxLength={128} required dir="ltr" className="min-h-12 w-full rounded-xl border border-[#e7e0d7] px-4 text-left text-sm outline-none focus:border-[#ef783d] focus:ring-4 focus:ring-[#ef783d]/10" />
          </div>
          <button type="submit" className="min-h-12 w-full rounded-xl bg-[#ef783d] px-5 text-sm font-bold text-white hover:bg-[#dc672e]">تأیید و فعال‌سازی حساب</button>
        </form>
      </section>
    </main>
  );
}
