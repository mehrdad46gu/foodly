import Link from "next/link";
import { FoodlyLogo } from "@/components/brand/foodly-logo";
import { requestStaffInviteOtpAction } from "./actions";

type InvitePageProps = {
  searchParams: Promise<{ error?: string }>;
};

const errorText: Record<string, string> = {
  "invalid-phone": "شماره تلفن معتبر نیست.",
  "invite-not-found": "دعوت فعال و معتبری برای این شماره پیدا نشد. از مدیر رستوران بخواهید دعوت را دوباره بررسی کند.",
  "sms-failed": "ارسال پیامک انجام نشد. کمی بعد دوباره تلاش کنید.",
  "invite-expired": "دعوت منقضی یا لغو شده است. از مدیر رستوران بخواهید دعوت تازه‌ای ایجاد کند.",
};

export default async function AcceptInvitePage({ searchParams }: InvitePageProps) {
  const { error } = await searchParams;

  return (
    <main className="grid min-h-screen place-items-center px-5 py-12">
      <section className="w-full max-w-md rounded-[2rem] border border-[#ece5dc] bg-white p-7 shadow-[0_24px_70px_rgba(80,56,37,0.08)] sm:p-9">
        <div className="mb-8 flex justify-center"><Link href="/"><FoodlyLogo /></Link></div>
        <p className="text-center text-xs font-bold text-[#dc6b35]">دعوت به همکاری</p>
        <h1 className="mt-3 text-center text-2xl font-black text-[#202a32]">فعال‌سازی حساب کارکنان</h1>
        <p className="mt-3 text-center text-sm leading-7 text-[#737d85]">
          شماره‌ای را وارد کنید که مدیر رستوران برای آن دعوت فرستاده است. پس از تأیید پیامک، رمز عبور خود را تعیین می‌کنید.
        </p>
        {error && <p role="alert" className="mt-5 rounded-xl bg-[#fff5f0] p-3 text-sm leading-7 text-[#a44726]">{errorText[error] ?? "درخواست تکمیل نشد."}</p>}
        <form action={requestStaffInviteOtpAction} className="mt-7 space-y-5">
          <div>
            <label htmlFor="phone" className="mb-2 block text-sm font-semibold text-[#37424b]">شماره تلفن</label>
            <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" required placeholder="0912..." dir="ltr" className="min-h-12 w-full rounded-xl border border-[#e7e0d7] bg-[#fffdfa] px-4 text-left text-sm outline-none focus:border-[#ef783d] focus:ring-4 focus:ring-[#ef783d]/10" />
          </div>
          <button type="submit" className="min-h-12 w-full rounded-xl bg-[#ef783d] px-5 text-sm font-bold text-white hover:bg-[#dc672e]">ارسال یا ارسال دوباره کد</button>
        </form>
        <p className="mt-6 text-center text-xs leading-6 text-[#92999e]">این صفحه فقط دعوت فعال مدیر را می‌پذیرد؛ ثبت‌نام آزاد کارکنان وجود ندارد.</p>
      </section>
    </main>
  );
}
