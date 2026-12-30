import Link from "next/link";
import { FoodlyLogo } from "@/components/brand/foodly-logo";
import { startPasswordRecoveryAction } from "@/app/login/actions";

type RecoveryPageProps = {
  searchParams: Promise<{ error?: string }>;
};

export default async function RecoveryPage({ searchParams }: RecoveryPageProps) {
  const { error } = await searchParams;

  return (
    <main className="grid min-h-screen place-items-center px-5 py-12">
      <section className="w-full max-w-md rounded-[2rem] border border-[#ece5dc] bg-white p-7 shadow-[0_24px_70px_rgba(80,56,37,0.08)] sm:p-9">
        <div className="mb-8 flex justify-center"><Link href="/"><FoodlyLogo /></Link></div>
        <p className="text-center text-xs font-bold text-[#dc6b35]">بازیابی حساب</p>
        <h1 className="mt-3 text-center text-2xl font-black text-[#202a32]">بازیابی رمز عبور</h1>
        <p className="mt-3 text-center text-sm leading-7 text-[#737d85]">
          شماره تلفن تأییدشده حساب را وارد کنید تا کد بازیابی برای آن ارسال شود.
        </p>
        {error && <p role="alert" className="mt-5 rounded-xl bg-[#fff5f0] p-3 text-sm leading-6 text-[#a44726]">شماره یا درخواست را بررسی کنید و دوباره تلاش کنید.</p>}
        <form action={startPasswordRecoveryAction} className="mt-7 space-y-5">
          <div>
            <label htmlFor="phone" className="mb-2 block text-sm font-semibold text-[#37424b]">شماره تلفن</label>
            <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" required placeholder="0912..." dir="ltr" className="min-h-12 w-full rounded-xl border border-[#e7e0d7] bg-[#fffdfa] px-4 text-left text-sm outline-none focus:border-[#ef783d] focus:ring-4 focus:ring-[#ef783d]/10" />
          </div>
          <button type="submit" className="min-h-12 w-full rounded-xl bg-[#ef783d] px-5 text-sm font-bold text-white hover:bg-[#dc672e]">ارسال کد بازیابی</button>
        </form>
        <div className="mt-6 text-center"><Link href="/login" className="text-xs font-semibold text-[#c45e30] hover:underline">بازگشت به ورود</Link></div>
      </section>
    </main>
  );
}
