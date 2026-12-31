import Link from "next/link";
import { requireFoodlyOwner } from "@/lib/subscriptions/owner";
import { RestaurantDirectory, type RestaurantDirectoryRow } from "@/components/owner/restaurant-directory";

export const dynamic = "force-dynamic";

type RestaurantRecord = {
  id: string;
  owner_user_id: string;
  name: string;
  slug: string;
  status: RestaurantDirectoryRow["status"];
  created_at: string;
};

type SubscriptionRecord = {
  owner_user_id: string;
  status: RestaurantDirectoryRow["subscription_status"];
  expires_at: string;
};

type ProfileRecord = {
  id: string;
  full_name: string | null;
};

export default async function OwnerRestaurantsPage() {
  const { admin, profile } = await requireFoodlyOwner();

  const { data: restaurants, error: restaurantsError, count } = await admin
    .from("restaurants")
    .select("id, owner_user_id, name, slug, status, created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .limit(300);

  const ownerIds = [...new Set((restaurants ?? []).map((row) => row.owner_user_id))];
  const [subscriptionsResult, profilesResult] = ownerIds.length
    ? await Promise.all([
        admin
          .from("subscriptions")
          .select("owner_user_id, status, expires_at")
          .in("owner_user_id", ownerIds),
        admin
          .from("profiles")
          .select("id, full_name")
          .in("id", ownerIds),
      ])
    : [
        { data: [], error: null },
        { data: [], error: null },
      ];

  const subscriptionByOwner = new Map<string, SubscriptionRecord>(
    ((subscriptionsResult.data ?? []) as SubscriptionRecord[]).map((row) => [row.owner_user_id, row] as const),
  );
  const profileByOwner = new Map<string, ProfileRecord>(
    ((profilesResult.data ?? []) as ProfileRecord[]).map((row) => [row.id, row] as const),
  );

  const rows: RestaurantDirectoryRow[] = ((restaurants ?? []) as RestaurantRecord[]).map((restaurant) => {
    const subscription = subscriptionByOwner.get(restaurant.owner_user_id);
    const ownerProfile = profileByOwner.get(restaurant.owner_user_id);
    return {
      id: restaurant.id,
      name: restaurant.name,
      slug: restaurant.slug,
      status: restaurant.status,
      created_at: restaurant.created_at,
      owner_name: ownerProfile?.full_name ?? null,
      subscription_status: subscription?.status ?? null,
      subscription_expires_at: subscription?.expires_at ?? null,
    };
  });

  const initialError = Boolean(
    restaurantsError || subscriptionsResult.error || profilesResult.error,
  );

  return (
    <main className="min-h-screen bg-[#f5f2ec] px-4 py-6 text-[#202a32] sm:px-7 sm:py-9">
      <div className="mx-auto max-w-[1320px]">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link href="/" className="text-2xl font-black tracking-tight text-[#202a32]">foodly<span className="text-[#ef783d]">.</span></Link>
            <p className="mt-1 text-[11px] text-[#858d92]">مدیریت کسب‌وکارها · فضای مالک مرکزی · {profile.full_name ?? "مالک Foodly"}</p>
          </div>
          <nav aria-label="دسترسی سریع" className="flex flex-wrap gap-2">
            <Link href="/owner" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72] transition hover:border-[#edb18f]">داشبورد مرکزی</Link>
            <Link href="/owner/subscriptions" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72] transition hover:border-[#edb18f]">اشتراک‌ها و پرداخت‌ها</Link>
            <Link href="/owner/reviews" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72] transition hover:border-[#edb18f]">رسیدگی به گزارش‌ها</Link>
            <Link href="/owner/messages" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72] transition hover:border-[#edb18f]">مرکز پیامک‌ها</Link>
                      <Link href="/owner/announcements" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72] transition hover:border-[#edb18f]">اطلاعیه‌های رسمی</Link>
          <Link href="/owner/finance" className="rounded-xl border border-[#e5ded4] bg-white px-3 py-2.5 text-[11px] font-bold text-[#5f6b72] transition hover:border-[#edb18f]">گزارش مالی</Link>
          </nav>
        </header>
        <RestaurantDirectory rows={rows} totalCount={count ?? rows.length} initialError={initialError} />
      </div>
    </main>
  );
}
