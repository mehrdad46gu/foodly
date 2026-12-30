import Link from "next/link";
import { redirect } from "next/navigation";
import { requireVerifiedAccount } from "@/lib/subscriptions/session";
import { completeRestaurantRegistrationAction } from "./actions";

type Props = { searchParams: Promise<{ error?: string }> };

const errors: Record<string, string> = {
  "restaurant-name": "نام رستوران باید بین ۲ تا ۱۰۰ نویسه باشد.",
  slug: "شناسه عمومی فقط می‌تواند شامل حروف کوچک انگلیسی، عدد و خط تیره باشد.",
  "manager-name": "نام مدیر باید بین ۲ تا ۸۰ نویسه باشد.",
  "slug-taken": "این شناسه قبلاً انتخاب شده است. شناسه دیگری وارد کنید.",
  "registration-grant-missing": "مجوز ثبت‌نام پیدا نشد. از صفحه اشتراک دوباره ادامه دهید.",
  "registration-grant-expired": "مجوز ثبت‌نام منقضی شده است. از صفحه اشتراک دوباره ادامه دهید.",
  "registration-failed": "ثبت رستوران انجام نشد. اطلاعات را بررسی و دوباره تلاش کنید.",
};

export default async function RegisterRestaurantPage({ searchParams }: Props) {
  const { error } = await searchParams;
  const { admin, userId, profile } = await requireVerifiedAccount();
  const { data: subscription } = await admin
    .from("subscriptions")
    .select("id, status, expires_at, restaurant_id")
    .eq("owner_user_id", userId)
    .maybeSingle();

  if (
    !subscription ||
    subscription.status !== "active" ||
    subscription.restaurant_id ||
    // eslint-disable-next-line react-hooks/purity -- server-render request-time expiry guard
    new Date(subscription.expires_at).getTime() <= Date.now()
  ) {
    redirect("/subscribe?error=registration-not-available");
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#f7f4ee] px-5 py-12">
      <section className="w-full max-w-xl rounded-[2rem] border border-[#ece5dc] bg-white p-7 shadow-[0_24px_70px_rgba(80,56,37,0.08)] sm:p-9">
        <Link href="/" className="text-xl font-black tracking-tight text-[#202a32]">foodly<span className="text-[#ef783d]">.</span></Link>
        <p className="mt-8 text-xs font-bold text-[#dc6b35]">پرداخت تأیید شده است</p>
        <h1 className="mt-3 text-2xl font-black text-[#202a32]">اطلاعات رستوران را ثبت کنید</h1>
        <p className="mt-3 text-sm leading-7 text-[#737d85]">پس از ثبت موفق، حساب شما به‌عنوان مدیر رستوران فعال می‌شود. هر حساب Foodly فقط به یک رستوران متصل خواهد شد.</p>

        {error && <p role="alert" className="mt-6 rounded-xl border border-[#f1c8b7] bg-[#fff5f0] px-4 py-3 text-sm leading-7 text-[#a44726]">{errors[error] ?? "ثبت اطلاعات انجام نشد."}</p>}

        <form action={completeRestaurantRegistrationAction} className="mt-7 space-y-5">
          <div>
            <label htmlFor="restaurant_name" className="mb-2 block text-sm font-semibold text-[#37424b]">نام رستوران یا کافه</label>
            <input id="restaurant_name" name="restaurant_name" type="text" required minLength={2} maxLength={100} placeholder="مثلاً کافه نارنج" className="min-h-12 w-full rounded-xl border border-[#e7e0d7] bg-[#fffdfa] px-4 text-sm outline-none focus:border-[#ef783d] focus:ring-4 focus:ring-[#ef783d]/10" />
          </div>
          <div>
            <label htmlFor="slug" className="mb-2 block text-sm font-semibold text-[#37424b]">شناسه عمومی منو</label>
            <input id="slug" name="slug" type="text" required minLength={3} maxLength={50} pattern="[a-z0-9-]+" placeholder="narang-cafe" dir="ltr" className="min-h-12 w-full rounded-xl border border-[#e7e0d7] bg-[#fffdfa] px-4 text-left text-sm outline-none focus:border-[#ef783d] focus:ring-4 focus:ring-[#ef783d]/10" />
            <p className="mt-2 text-xs leading-6 text-[#92999e]">فقط حروف کوچک انگلیسی، عدد و خط تیره؛ باید در Foodly یکتا باشد.</p>
          </div>
          <div>
            <label htmlFor="manager_name" className="mb-2 block text-sm font-semibold text-[#37424b]">نام مدیر</label>
            <input id="manager_name" name="manager_name" type="text" required minLength={2} maxLength={80} defaultValue={profile.full_name ?? ""} placeholder="نام و نام خانوادگی" className="min-h-12 w-full rounded-xl border border-[#e7e0d7] bg-[#fffdfa] px-4 text-sm outline-none focus:border-[#ef783d] focus:ring-4 focus:ring-[#ef783d]/10" />
          </div>
          <button type="submit" className="min-h-12 w-full rounded-xl bg-[#ef783d] px-5 text-sm font-bold text-white transition hover:bg-[#dc672e]">ثبت رستوران و ورود به پنل</button>
        </form>
      </section>
    </main>
  );
}
