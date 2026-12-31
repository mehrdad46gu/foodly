import Link from "next/link";
import { notFound } from "next/navigation";
import { requireFoodlyOwner } from "@/lib/subscriptions/owner";

export const dynamic = "force-dynamic";

type RestaurantStatus =
  | "pending_subscription"
  | "active"
  | "suspended"
  | "deactivated"
  | "archived";

type RestaurantRecord = {
  id: string;
  owner_user_id: string;
  name: string;
  slug: string;
  status: RestaurantStatus;
  timezone: string;
  created_at: string;
  updated_at: string;
};

type SubscriptionRecord = {
  status: "active" | "revoked" | "refunded";
  starts_at: string;
  expires_at: string;
  created_at: string;
};

type MemberRecord = { role: "manager" | "cashier" | "station"; status: "active" | "suspended" | "removed" };
type StationRecord = { id: string; name: string; is_active: boolean };

type CountResult = { count: number | null; error: unknown };

const restaurantStatusLabels: Record<RestaurantStatus, string> = {
  pending_subscription: "در انتظار اشتراک",
  active: "فعال",
  suspended: "تعلیق‌شده",
  deactivated: "غیرفعال",
  archived: "بایگانی‌شده",
};

function formatNumber(value: number | null): string {
  return value === null ? "نامشخص" : new Intl.NumberFormat("fa-IR").format(value);
}

function formatDate(value: string | null | undefined, withTime = false): string {
  if (!value) return "ثبت نشده";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "نامشخص";
  return new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "medium",
    ...(withTime ? { timeStyle: "short" as const } : {}),
    timeZone: "Asia/Tehran",
  }).format(parsed);
}

function subscriptionStatusLabel(subscription: SubscriptionRecord | null, queryFailed: boolean): string {
  if (queryFailed) return "نامشخص";
  if (!subscription) return "بدون اشتراک";
  if (subscription.status === "revoked") return "لغوشده";
  if (subscription.status === "refunded") return "بازپرداخت‌شده";
  return new Date(subscription.expires_at).getTime() <= Date.now() ? "منقضی‌شده" : "فعال";
}

function CountCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: number | null;
  hint?: string;
}) {
  return (
    <article className="rounded-2xl border border-[#e9e3da] bg-white p-4 shadow-[0_8px_24px_rgba(70,50,35,.035)] sm:p-5">
      <p className="text-[11px] font-bold text-[#879198]">{label}</p>
      <p className="mt-3 text-2xl font-black tabular-nums text-[#26323a] sm:text-3xl">{formatNumber(value)}</p>
      {hint && <p className="mt-2 text-[10px] leading-5 text-[#929a9e]">{hint}</p>}
    </article>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#f0ece6] py-3 last:border-0">
      <span className="text-[11px] text-[#899197]">{label}</span>
      <strong className="break-words text-left text-[11px] font-bold text-[#4c5961]">{value}</strong>
    </div>
  );
}

type PageProps = { params: Promise<{ restaurantId: string }> };

export default async function OwnerRestaurantDetailPage({ params }: PageProps) {
  const { admin, profile } = await requireFoodlyOwner();
  const { restaurantId } = await params;

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(restaurantId)) {
    notFound();
  }

  const restaurantResult = await admin
    .from("restaurants")
    .select("id, owner_user_id, name, slug, status, timezone, created_at, updated_at")
    .eq("id", restaurantId)
    .maybeSingle();

  if (!restaurantResult.data && !restaurantResult.error) notFound();

  if (restaurantResult.error || !restaurantResult.data) {
    return (
      <main className="min-h-screen bg-[#f5f2ec] px-4 py-8 text-[#202a32] sm:px-7">
        <div className="mx-auto max-w-4xl">
          <OwnerHeader ownerName={profile.full_name} />
          <section role="alert" className="mt-8 rounded-2xl border border-[#efd0c1] bg-white p-6">
            <h1 className="text-lg font-black text-[#8f452d]">اطلاعات رستوران دریافت نشد</h1>
            <p className="mt-2 text-sm leading-7 text-[#737d85]">در این لحظه امکان خواندن اطلاعات این کسب‌وکار وجود ندارد. خطای دریافت را با نبودن رستوران اشتباه نگیرید.</p>
            <Link href="/owner/restaurants" className="mt-5 inline-flex rounded-xl bg-[#202a32] px-4 py-3 text-xs font-bold text-white">بازگشت به فهرست کسب‌وکارها</Link>
          </section>
        </div>
      </main>
    );
  }

  const restaurant = restaurantResult.data as RestaurantRecord;

  const [
    subscriptionResult,
    managerResult,
    membersResult,
    stationsResult,
    tablesResult,
    categoriesResult,
    menuItemsResult,
    availableItemsResult,
    ordersResult,
    openOrdersResult,
    deliveredOrdersResult,
    rejectedOrdersResult,
    cancelledOrdersResult,
    latestOrderResult,
  ] = await Promise.all([
    admin.from("subscriptions").select("status, starts_at, expires_at, created_at").eq("owner_user_id", restaurant.owner_user_id).maybeSingle(),
    admin.from("profiles").select("full_name").eq("id", restaurant.owner_user_id).maybeSingle(),
    admin.from("restaurant_members").select("role, status").eq("restaurant_id", restaurant.id),
    admin.from("preparation_stations").select("id, name, is_active").eq("restaurant_id", restaurant.id).order("created_at", { ascending: true }),
    admin.from("dining_tables").select("id", { count: "exact", head: true }).eq("restaurant_id", restaurant.id).is("deleted_at", null),
    admin.from("menu_categories").select("id", { count: "exact", head: true }).eq("restaurant_id", restaurant.id).is("deleted_at", null),
    admin.from("menu_items").select("id", { count: "exact", head: true }).eq("restaurant_id", restaurant.id).is("deleted_at", null),
    admin.from("menu_items").select("id", { count: "exact", head: true }).eq("restaurant_id", restaurant.id).is("deleted_at", null).eq("is_available", true),
    admin.from("orders").select("id", { count: "exact", head: true }).eq("restaurant_id", restaurant.id),
    admin.from("orders").select("id", { count: "exact", head: true }).eq("restaurant_id", restaurant.id).in("status", ["registered", "confirmed", "preparing"]),
    admin.from("orders").select("id", { count: "exact", head: true }).eq("restaurant_id", restaurant.id).eq("status", "delivered"),
    admin.from("orders").select("id", { count: "exact", head: true }).eq("restaurant_id", restaurant.id).eq("status", "rejected"),
    admin.from("orders").select("id", { count: "exact", head: true }).eq("restaurant_id", restaurant.id).eq("status", "cancelled"),
    admin.from("orders").select("created_at, status").eq("restaurant_id", restaurant.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);

  const subscription = subscriptionResult.data as SubscriptionRecord | null;
  const members = (membersResult.data ?? []) as MemberRecord[];
  const activeMembers = members.filter((member) => member.status === "active");
  const stations = (stationsResult.data ?? []) as StationRecord[];

  const count = (result: CountResult) => result.error ? null : result.count ?? 0;
  const latestOrder = latestOrderResult.data as { created_at: string; status: string } | null;
  const queryFailed = Boolean(
    subscriptionResult.error ||
    managerResult.error ||
    membersResult.error ||
    stationsResult.error ||
    tablesResult.error ||
    categoriesResult.error ||
    menuItemsResult.error ||
    availableItemsResult.error ||
    ordersResult.error ||
    openOrdersResult.error ||
    deliveredOrdersResult.error ||
    rejectedOrdersResult.error ||
    cancelledOrdersResult.error ||
    latestOrderResult.error
  );

  return (
    <main className="min-h-screen bg-[#f5f2ec] px-4 py-6 text-[#202a32] sm:px-7 sm:py-9">
      <div className="mx-auto max-w-[1320px]">
        <OwnerHeader ownerName={profile.full_name} />

        <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
          <Link href="/owner/restaurants" className="inline-flex min-h-10 items-center rounded-xl border border-[#e5ded4] bg-white px-4 text-xs font-bold text-[#5f6b72] transition hover:border-[#edb18f]">
            بازگشت به فهرست کسب‌وکارها
          </Link>
          <span className="rounded-full border border-[#e5ded4] bg-white px-3 py-2 text-[10px] font-bold text-[#778188]">نمای فقط‌خواندنی · مرحلهٔ ۹.۳</span>
        </div>

        <section className="relative mt-5 overflow-hidden rounded-[1.8rem] bg-[#202a32] px-5 py-7 text-white shadow-[0_22px_60px_rgba(27,39,48,.15)] sm:px-8 sm:py-9">
          <div aria-hidden="true" className="pointer-events-none absolute -left-14 -top-20 size-64 rounded-full border-[34px] border-white/[0.035]" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 right-[14%] size-64 rounded-full bg-[#ef783d]/10 blur-3xl" />
          <div className="relative flex flex-wrap items-start justify-between gap-5">
            <div className="min-w-0 max-w-3xl">
              <p className="text-[10px] font-black tracking-[.22em] text-[#ffb58f]">FOODLY · RESTAURANT OVERVIEW</p>
              <h1 className="mt-3 break-words text-2xl font-black sm:text-3xl">{restaurant.name}</h1>
              <p className="mt-2 text-xs text-white/60" dir="ltr">/{restaurant.slug}</p>
              <p className="mt-4 text-xs leading-7 text-white/65">نمای خلاصهٔ عملیاتی این کسب‌وکار برای مالک مرکزی. اطلاعات تماس مشتریان و محتوای سفارش‌ها در این صفحه نمایش داده نمی‌شود.</p>
            </div>
            <span className="rounded-full border border-[#f2b18c]/30 bg-[#f0783c]/15 px-4 py-2 text-xs font-bold text-[#ffd0b6]">
              {restaurantStatusLabels[restaurant.status]}
            </span>
          </div>
          <p className="relative mt-6 break-all font-mono text-[10px] text-white/35" dir="ltr">ID: {restaurant.id}</p>
        </section>

        {queryFailed && (
          <div role="alert" className="mt-5 rounded-2xl border border-[#efd0c1] bg-[#fff7f2] px-4 py-3 text-xs leading-6 text-[#a24d2c]">
            بخشی از آمار دریافت نشد. مقدار نامشخص با صفر جایگزین نشده است؛ صفحه را تازه‌سازی کنید.
          </div>
        )}

        <section className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <CountCard label="میزهای ثبت‌شده" value={count(tablesResult)} hint="میزهای حذف‌نشده" />
          <CountCard label="غذاهای منو" value={count(menuItemsResult)} hint={`دسته‌های منو: ${formatNumber(count(categoriesResult))}`} />
          <CountCard label="اعضای فعال" value={membersResult.error ? null : activeMembers.length} hint="مدیر، صندوق‌دار و کارکنان ایستگاه" />
          <CountCard label="کل سفارش‌ها" value={count(ordersResult)} hint="تمام وضعیت‌های ثبت‌شده" />
        </section>

        <section className="mt-6 grid gap-5 lg:grid-cols-[1.1fr_.9fr]">
          <article className="rounded-[1.5rem] border border-[#e9e3da] bg-white p-5 shadow-[0_12px_38px_rgba(70,50,35,.04)] sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-black text-[#26323a]">وضعیت اشتراک و حساب</h2>
              <span className="rounded-full bg-[#faf4eb] px-3 py-1.5 text-[10px] font-bold text-[#8a6a47]">{subscriptionStatusLabel(subscription, Boolean(subscriptionResult.error))}</span>
            </div>
            <div className="mt-4">
              <InfoRow label="مدیر اصلی" value={managerResult.error ? "نامشخص" : managerResult.data?.full_name || "نام ثبت نشده"} />
              <InfoRow label="شروع اشتراک" value={subscriptionResult.error ? "نامشخص" : formatDate(subscription?.starts_at)} />
              <InfoRow label="پایان اشتراک" value={subscriptionResult.error ? "نامشخص" : formatDate(subscription?.expires_at)} />
              <InfoRow label="تاریخ ثبت رستوران" value={formatDate(restaurant.created_at)} />
              <InfoRow label="آخرین به‌روزرسانی" value={formatDate(restaurant.updated_at, true)} />
              <InfoRow label="منطقهٔ زمانی" value={restaurant.timezone === "Asia/Tehran" ? "تهران" : restaurant.timezone} />
              <InfoRow label="غذاهای قابل سفارش" value={formatNumber(count(availableItemsResult))} />
            </div>
          </article>

          <article className="rounded-[1.5rem] border border-[#e9e3da] bg-white p-5 shadow-[0_12px_38px_rgba(70,50,35,.04)] sm:p-6">
            <h2 className="text-base font-black text-[#26323a]">خلاصهٔ گردش سفارش</h2>
            <div className="mt-4 space-y-3">
              <OrderMetric label="در حال انجام" value={count(openOrdersResult)} />
              <OrderMetric label="تحویل‌شده" value={count(deliveredOrdersResult)} />
              <OrderMetric label="ردشده" value={count(rejectedOrdersResult)} />
              <OrderMetric label="لغوشده" value={count(cancelledOrdersResult)} />
            </div>
            <div className="mt-5 rounded-xl bg-[#faf8f4] p-4">
              <p className="text-[10px] font-bold text-[#929a9e]">آخرین سفارش ثبت‌شده</p>
              <p className="mt-2 text-sm font-black text-[#4c5961]">
                {latestOrderResult.error ? "نامشخص" : latestOrder ? formatDate(latestOrder.created_at, true) : "هنوز سفارشی ثبت نشده"}
              </p>
              {latestOrder && !latestOrderResult.error && (
                <p className="mt-1 text-[10px] text-[#929a9e]">وضعیت فعلی: {latestOrder.status === "delivered" ? "تحویل‌شده" : latestOrder.status === "rejected" ? "ردشده" : latestOrder.status === "cancelled" ? "لغوشده" : "در جریان"}</p>
              )}
            </div>
          </article>
        </section>

        <section className="mt-6 grid gap-5 lg:grid-cols-2">
          <article className="rounded-[1.5rem] border border-[#e9e3da] bg-white p-5 shadow-[0_12px_38px_rgba(70,50,35,.04)] sm:p-6">
            <h2 className="text-base font-black text-[#26323a]">ترکیب اعضای فعال</h2>
            <div className="mt-4 space-y-3">
              <OrderMetric label="مدیر" value={membersResult.error ? null : activeMembers.filter((member) => member.role === "manager").length} />
              <OrderMetric label="صندوق‌دار" value={membersResult.error ? null : activeMembers.filter((member) => member.role === "cashier").length} />
              <OrderMetric label="کارمند ایستگاه" value={membersResult.error ? null : activeMembers.filter((member) => member.role === "station").length} />
            </div>
            <p className="mt-4 text-[10px] leading-6 text-[#929a9e]">فقط تعداد نقش‌ها نمایش داده می‌شود؛ نام، شماره تماس و اطلاعات هویتی کارکنان در این نمای مرکزی افشا نمی‌شود.</p>
          </article>

          <article className="rounded-[1.5rem] border border-[#e9e3da] bg-white p-5 shadow-[0_12px_38px_rgba(70,50,35,.04)] sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-black text-[#26323a]">ایستگاه‌های آماده‌سازی</h2>
              <span className="text-[10px] text-[#899197]">{stationsResult.error ? "نامشخص" : formatNumber(stations.length)} ایستگاه</span>
            </div>
            {stationsResult.error ? (
              <p className="mt-4 rounded-xl bg-[#fff7f2] p-4 text-xs text-[#a24d2c]">فهرست ایستگاه‌ها دریافت نشد.</p>
            ) : stations.length === 0 ? (
              <p className="mt-4 rounded-xl bg-[#faf8f4] p-4 text-xs text-[#929a9e]">ایستگاهی ثبت نشده است.</p>
            ) : (
              <ul className="mt-4 space-y-2">
                {stations.map((station) => (
                  <li key={station.id} className="flex items-center justify-between gap-3 rounded-xl bg-[#faf8f4] px-4 py-3">
                    <span className="text-xs font-bold text-[#4c5961]">{station.name}</span>
                    <span className={station.is_active ? "rounded-full bg-[#edf6ee] px-3 py-1 text-[10px] font-bold text-[#4e7656]" : "rounded-full bg-[#f3f0ec] px-3 py-1 text-[10px] font-bold text-[#858d92]"}>
                      {station.is_active ? "فعال" : "غیرفعال"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </article>
        </section>
      </div>
    </main>
  );
}

function OwnerHeader({ ownerName }: { ownerName: string | null }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <Link href="/" className="text-2xl font-black tracking-tight text-[#202a32]">foodly<span className="text-[#ef783d]">.</span></Link>
        <p className="mt-1 text-[11px] text-[#858d92]">فضای مالک مرکزی · {ownerName ?? "مالک Foodly"}</p>
      </div>
      <nav aria-label="دسترسی سریع" className="flex flex-wrap gap-2">
        <Link href="/owner" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72] transition hover:border-[#edb18f]">داشبورد مرکزی</Link>
        <Link href="/owner/restaurants" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72] transition hover:border-[#edb18f]">کسب‌وکارها</Link>
        <Link href="/owner/subscriptions" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72] transition hover:border-[#edb18f]">اشتراک‌ها و پرداخت‌ها</Link>
        <Link href="/owner/reviews" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72] transition hover:border-[#edb18f]">رسیدگی به گزارش‌ها</Link>
        <Link href="/owner/messages" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72] transition hover:border-[#edb18f]">مرکز پیامک‌ها</Link>
                  <Link href="/owner/announcements" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72] transition hover:border-[#edb18f]">اطلاعیه‌های رسمی</Link>
          <Link href="/owner/finance" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72] transition hover:border-[#edb18f]">گزارش مالی</Link>
          </nav>
    </header>
  );
}

function OrderMetric({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-[#faf8f4] px-4 py-3">
      <span className="text-[11px] text-[#778188]">{label}</span>
      <strong className="text-sm font-black tabular-nums text-[#39474f]">{formatNumber(value)}</strong>
    </div>
  );
}
