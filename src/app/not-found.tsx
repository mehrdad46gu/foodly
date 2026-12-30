import Link from "next/link";
import { FoodlyLogo } from "@/components/brand/foodly-logo";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center px-5 py-16">
      <div className="w-full max-w-md rounded-[2rem] border border-[#ece5dc] bg-white p-8 text-center shadow-sm">
        <div className="mb-8 flex justify-center"><FoodlyLogo /></div>
        <p className="text-sm font-bold text-[#e16f37]">خطای ۴۰۴</p>
        <h1 className="mt-3 text-2xl font-black text-[#202a32]">این صفحه پیدا نشد</h1>
        <p className="mt-3 text-sm leading-8 text-[#69727b]">نشانی واردشده معتبر نیست یا صفحه جابه‌جا شده است.</p>
        <Link href="/" className="mt-7 inline-flex min-h-11 items-center justify-center rounded-full bg-[#ef783d] px-6 text-sm font-bold text-white hover:bg-[#dc672e]">بازگشت به صفحه اصلی</Link>
      </div>
    </main>
  );
}
