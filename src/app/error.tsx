"use client";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="grid min-h-screen place-items-center px-5 py-16">
      <div className="w-full max-w-md rounded-[2rem] border border-[#ece5dc] bg-white p-8 text-center shadow-sm">
        <p className="text-sm font-bold text-[#c75b35]">خطای غیرمنتظره</p>
        <h1 className="mt-3 text-2xl font-black text-[#202a32]">بارگذاری صفحه کامل نشد</h1>
        <p className="mt-3 text-sm leading-8 text-[#69727b]">مشکلی در نمایش این صفحه رخ داد. دوباره تلاش کنید.</p>
        <button type="button" onClick={() => reset()} className="mt-7 min-h-11 rounded-full bg-[#ef783d] px-6 text-sm font-bold text-white hover:bg-[#dc672e]">تلاش دوباره</button>
      </div>
    </main>
  );
}
