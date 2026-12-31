import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function getPublicMenu(slug: string, qrToken?: string) {
  const admin = createSupabaseAdminClient();
  const { data: restaurant } = await admin.from("restaurants")
    .select("id,owner_user_id,name,slug,status,timezone")
    .eq("slug", slug).eq("status", "active").maybeSingle();
  if (!restaurant) return null;

  const [{ data: subscription }, { data: settings }] = await Promise.all([
    admin.from("subscriptions").select("status,expires_at,restaurant_id")
      .eq("owner_user_id", restaurant.owner_user_id).maybeSingle(),
    admin.from("restaurant_settings")
      .select("public_description,logo_url,cover_url,contact_phone,address,map_url,active_theme,menu_sort_mode,public_menu_enabled,ordering_enabled")
      .eq("restaurant_id", restaurant.id).maybeSingle(),
  ]);
  if (!subscription || subscription.status !== "active" ||
      subscription.restaurant_id !== restaurant.id ||
      new Date(subscription.expires_at).getTime() <= Date.now()) return null;
  if (!settings || !settings.public_menu_enabled) return { unavailable: true as const, restaurant, settings };

  let table: { id: string; label: string } | null = null;
  let reservationGate: { startsAt: string; canVerify: boolean } | null = null;
  if (qrToken) {
    const { data: qr } = await admin.from("table_qr_codes")
      .select("table_id").eq("restaurant_id", restaurant.id).eq("token", qrToken).eq("is_active", true).maybeSingle();
    if (!qr) return null;
    const { data: selectedTable } = await admin.from("dining_tables")
      .select("id,label,is_active,deleted_at").eq("id", qr.table_id).eq("restaurant_id", restaurant.id).maybeSingle();
    if (!selectedTable || !selectedTable.is_active || selectedTable.deleted_at) return null;
    table = { id: selectedTable.id, label: selectedTable.label };
    const now = new Date();
    const { data: reservation } = await admin.from("table_reservations")
      .select("id,starts_at,ends_at,arrived_at,status")
      .eq("restaurant_id", restaurant.id).eq("table_id", selectedTable.id)
      .eq("status", "active").gt("ends_at", now.toISOString())
      .order("starts_at").limit(1).maybeSingle();
    if (reservation && !reservation.arrived_at) {
      const startsAt = new Date(reservation.starts_at);
      const graceEndsAt = new Date(startsAt.getTime() + 15 * 60 * 1000);
      if (now < startsAt || now <= graceEndsAt) {
        reservationGate = { startsAt: reservation.starts_at, canVerify: now >= startsAt };
      } else {
        await admin.from("table_reservations").update({ status: "expired", updated_at: now.toISOString() })
          .eq("id", reservation.id).eq("status", "active").is("arrived_at", null);
      }
    }
  }

  const localDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tehran" }).format(new Date());
  const weekdayShort = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Tehran", weekday: "short" }).format(new Date());
  const weekdayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const weekday = weekdayMap[weekdayShort] ?? 0;
  const localTime = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Tehran", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date());
  const [{ data: weeklyHours }, { data: specialHours }] = await Promise.all([
    admin.from("restaurant_business_hours").select("weekday,is_closed,opens_at,closes_at")
      .eq("restaurant_id", restaurant.id).order("weekday"),
    admin.from("restaurant_special_hours").select("is_closed,opens_at,closes_at")
      .eq("restaurant_id", restaurant.id).eq("local_date", localDate).maybeSingle(),
  ]);
  const todayHours = specialHours ?? (weeklyHours ?? []).find((row) => row.weekday === weekday) ?? null;
  let isOpen = false;
  if (todayHours && !todayHours.is_closed && todayHours.opens_at && todayHours.closes_at) {
    const opens = String(todayHours.opens_at).slice(0,5);
    const closes = String(todayHours.closes_at).slice(0,5);
    isOpen = closes > opens ? localTime >= opens && localTime < closes : localTime >= opens || localTime < closes;
  }
  const hoursInfo = { isOpen, weekly: weeklyHours ?? [], today: todayHours, localDate };
  const [{ data: categories }, { data: items }, { data: reviews }] = await Promise.all([
    admin.from("menu_categories").select("id,name,icon_key,sort_order")
      .eq("restaurant_id", restaurant.id).is("deleted_at", null).order("sort_order"),
    admin.from("menu_items").select("id,category_id,name,description,price_toman,image_url,is_available,sort_order,sales_count")
      .eq("restaurant_id", restaurant.id).is("deleted_at", null).order("sort_order"),
    admin.rpc("get_public_food_reviews", { p_restaurant_id: restaurant.id }),
  ]);
  return { unavailable: false as const, restaurant, settings, categories: categories ?? [], items: items ?? [], reviews: Array.isArray(reviews) ? reviews : [], table, reservationGate, qrToken: qrToken ?? null, hoursInfo };
}
