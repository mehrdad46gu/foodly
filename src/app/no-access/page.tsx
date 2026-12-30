import Link from "next/link";

export default function NoAccessPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-[#f7f4ee] px-5 py-12">
      <section className="w-full max-w-md rounded-[2rem] border border-[#ece5dc] bg-white p-8 text-center">
        <p className="text-xs font-bold text-[#d66b37]">Foodly</p>
        <h1 className="mt-3 text-2xl font-black text-[#202a32]">دسترسی رستوران پیدا نشد</h1>
        <p className="mt-3 text-sm leading-7 text-[#737d85]">این حساب در حال حاضر عضویت فعال در رستورانی ندارد. برای بررسی دعوت یا اشتراک با مدیر یا پشتیبانی پیامکی تماس بگیرید.</p>
        <Link href="/login" className="mt-7 inline-flex min-h-11 items-center justify-center rounded-full bg-[#ef783d] px-6 text-sm font-bold text-white hover:bg-[#dc672e]">بازگشت به ورود</Link>
      </section>
    </main>
  );
}
