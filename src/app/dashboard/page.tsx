import Link from "next/link";
import { getCurrentUserContext } from "@/lib/auth/context";

const roleNames: Record<string, string> = {
  manager: "مدیر رستوران",
  cashier: "صندوق‌دار",
  station: "کارمند ایستگاه",
};

const restaurantStatuses: Record<string, string> = {
  pending_subscription: "در انتظار فعال‌سازی اشتراک",
  active: "فعال",
  suspended: "تعلیق‌شده",
  deactivated: "غیرفعال",
  archived: "بایگانی‌شده",
};

export default async function DashboardPage() {
  const { restaurant, membership, profile } = await getCurrentUserContext();

  return (
    <div className="space-y-7">
      <section className="rounded-[1.8rem] bg-[#202a32] px-6 py-7 text-white sm:px-9 sm:py-9">
        <p className="text-xs font-bold text-[#ffb18a]">محیط مدیریت Foodly</p>
        <h1 className="mt-3 text-2xl font-black sm:text-3xl">
          {profile?.full_name ? "سلام " + profile.full_name : "به پنل Foodly خوش آمدید"}
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-8 text-white/65">
          این فضای اختصاصی {restaurant.name} است. امکانات عملیاتی هر نقش فقط پس از تکمیل ماژول مربوطه فعال می‌شود.
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <article className="rounded-2xl border border-[#e9e3da] bg-white p-5">
          <p className="text-xs text-[#818a91]">نام رستوران</p>
          <p className="mt-3 text-lg font-bold text-[#26323a]">{restaurant.name}</p>
        </article>
        <article className="rounded-2xl border border-[#e9e3da] bg-white p-5">
          <p className="text-xs text-[#818a91]">نقش حساب</p>
          <p className="mt-3 text-lg font-bold text-[#26323a]">{roleNames[membership.role] ?? membership.role}</p>
        </article>
        <article className="rounded-2xl border border-[#e9e3da] bg-white p-5">
          <p className="text-xs text-[#818a91]">وضعیت رستوران</p>
          <p className="mt-3 text-lg font-bold text-[#26323a]">{restaurantStatuses[restaurant.status] ?? restaurant.status}</p>
        </article>
      </section>

      {restaurant.status !== "active" && (
        <section className="rounded-2xl border border-[#f0d7c8] bg-[#fff7f1] p-5">
          <h2 className="font-bold text-[#9c4a27]">اشتراک هنوز فعال نیست</h2>
          <p className="mt-2 text-sm leading-7 text-[#8b604b]">
            تا فعال‌شدن اشتراک، عملیات رستوران و دعوت کارکنان در دسترس نیست. اتصال به خرید اشتراک در مرحله چهارم تکمیل می‌شود.
          </p>
        </section>
      )}

      <section className="rounded-2xl border border-[#e9e3da] bg-white p-6">
        <h2 className="text-lg font-bold text-[#26323a]">بخش‌های آماده‌شده در مرحله سوم</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {membership.role === "manager" && restaurant.status === "active" && (
            <Link href="/dashboard/staff" className="rounded-xl border border-[#eee5db] p-4 transition hover:border-[#edb895] hover:bg-[#fffaf6]">
              <p className="font-bold text-[#303a42]">مدیریت کارکنان و ایستگاه‌ها</p>
              <p className="mt-2 text-xs leading-6 text-[#7b858c]">دعوت پیامکی، نقش‌ها، مجوزهای بخش‌ها و وضعیت حساب‌ها.</p>
            </Link>
          )}
          <Link href="/dashboard/devices" className="rounded-xl border border-[#eee5db] p-4 transition hover:border-[#edb895] hover:bg-[#fffaf6]">
            <p className="font-bold text-[#303a42]">دستگاه‌های واردشده</p>
            <p className="mt-2 text-xs leading-6 text-[#7b858c]">مشاهده نشست‌های فعال و خروج‌دادن دستگاه‌های دیگر.</p>
          </Link>
        </div>
      </section>
    </div>
  );
}
