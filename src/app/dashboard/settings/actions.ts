"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUserContext } from "@/lib/auth/context";
import { randomUUID } from "node:crypto";

async function uploadImage(context: Awaited<ReturnType<typeof getCurrentUserContext>>, formData: FormData, field: string) {
  const file = formData.get(field);
  if (!(file instanceof File) || file.size === 0) return null;
  const extensions: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
  const extension = extensions[file.type];
  if (!extension || file.size > 5 * 1024 * 1024) redirect("/dashboard/settings?error=image");
  const path = context.restaurant.id + "/" + field + "-" + randomUUID() + "." + extension;
  const { error } = await context.supabase.storage.from("foodly-public-media").upload(path, file, {
    cacheControl: "31536000", upsert: false, contentType: file.type,
  });
  if (error) redirect("/dashboard/settings?error=image-upload");
  return context.supabase.storage.from("foodly-public-media").getPublicUrl(path).data.publicUrl;
}

function englishDigits(value: string) {
  return value.replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
}

export async function updateRestaurantSettingsAction(formData: FormData): Promise<void> {
  const context = await getCurrentUserContext();
  if (!["manager","cashier"].includes(context.membership.role)) redirect("/no-access");
  const description = String(formData.get("public_description") ?? "").trim();
  const address = String(formData.get("address") ?? "").trim();
  const phone = englishDigits(String(formData.get("contact_phone") ?? "")).trim();
  const mapUrl = String(formData.get("map_url") ?? "").trim() || null;
  const logoUpload = await uploadImage(context, formData, "logo_file");
  const coverUpload = await uploadImage(context, formData, "cover_file");
  const logoUrl = logoUpload ?? (String(formData.get("logo_url") ?? "").trim() || null);
  const coverUrl = coverUpload ?? (String(formData.get("cover_url") ?? "").trim() || null);
  const theme = String(formData.get("active_theme") ?? "sunrise");
  const menuSortMode = String(formData.get("menu_sort_mode") ?? "manual");
  const publicEnabled = formData.get("public_menu_enabled") === "on";
  const orderingEnabled = formData.get("ordering_enabled") === "on";
  const releaseMinutes = Number(englishDigits(String(formData.get("table_release_minutes") ?? "60")));
  const validUrl = (value: string | null) => !value || /^https?:\/\//i.test(value);
  if (description.length > 500 || address.length > 300 || phone.length > 30 ||
      !["sunrise","midnight","minimal"].includes(theme) || !["manual","alphabetical","popular"].includes(menuSortMode) ||
      !Number.isInteger(releaseMinutes) || releaseMinutes < 15 || releaseMinutes > 240 ||
      !validUrl(mapUrl) || !validUrl(logoUrl) || !validUrl(coverUrl)) {
    redirect("/dashboard/settings?error=invalid");
  }
  const { error } = await context.supabase.from("restaurant_settings").update({
    public_description: description, address, contact_phone: phone || null,
    map_url: mapUrl, logo_url: logoUrl, cover_url: coverUrl, active_theme: theme, menu_sort_mode: menuSortMode,
    public_menu_enabled: publicEnabled, ordering_enabled: orderingEnabled,
    table_release_minutes: releaseMinutes, updated_at: new Date().toISOString(),
  }).eq("restaurant_id", context.restaurant.id);
  if (error) redirect("/dashboard/settings?error=save");
  revalidatePath("/dashboard"); revalidatePath("/dashboard/settings");
  revalidatePath("/menu/" + context.restaurant.slug);
  redirect("/dashboard/settings?success=saved");
}

export async function updateBusinessHoursAction(formData: FormData): Promise<void> {
  const context = await getCurrentUserContext();
  if (!["manager","cashier"].includes(context.membership.role)) redirect("/no-access");
  const weekday = Number(englishDigits(String(formData.get("weekday") ?? "")));
  const isClosed = formData.get("is_closed") === "on";
  const opensAt = String(formData.get("opens_at") ?? "");
  const closesAt = String(formData.get("closes_at") ?? "");
  if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6 ||
      (!isClosed && (!/^([01]\d|2[0-3]):[0-5]\d$/.test(opensAt) ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(closesAt) || opensAt === closesAt))) {
    redirect("/dashboard/settings?error=hours");
  }
  const { error } = await context.supabase.from("restaurant_business_hours").upsert({
    restaurant_id: context.restaurant.id, weekday, is_closed: isClosed,
    opens_at: isClosed ? null : opensAt, closes_at: isClosed ? null : closesAt,
    updated_at: new Date().toISOString(),
  }, { onConflict: "restaurant_id,weekday" });
  if (error) redirect("/dashboard/settings?error=hours-save");
  revalidatePath("/dashboard/settings"); revalidatePath("/menu/" + context.restaurant.slug);
  redirect("/dashboard/settings?success=hours");
}


export async function saveSpecialHoursAction(formData: FormData): Promise<void> {
  const context = await getCurrentUserContext();
  if (!["manager","cashier"].includes(context.membership.role)) redirect("/no-access");
  const date = String(formData.get("local_date") ?? "");
  const isClosed = formData.get("is_closed") === "on";
  const opensAt = String(formData.get("opens_at") ?? "");
  const closesAt = String(formData.get("closes_at") ?? "");
  const reason = String(formData.get("internal_reason") ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || reason.length > 300 ||
      (!isClosed && (!/^([01]\d|2[0-3]):[0-5]\d$/.test(opensAt) ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(closesAt) || opensAt === closesAt))) {
    redirect("/dashboard/settings?error=special-hours");
  }
  const { error } = await context.supabase.from("restaurant_special_hours").upsert({
    restaurant_id: context.restaurant.id, local_date: date, is_closed: isClosed,
    opens_at: isClosed ? null : opensAt, closes_at: isClosed ? null : closesAt,
    internal_reason: reason, created_by: context.userId, updated_at: new Date().toISOString(),
  }, { onConflict: "restaurant_id,local_date" });
  if (error) redirect("/dashboard/settings?error=special-save");
  revalidatePath("/dashboard/settings"); revalidatePath("/menu/" + context.restaurant.slug);
  redirect("/dashboard/settings?success=special");
}

export async function deleteSpecialHoursAction(formData: FormData): Promise<void> {
  const context = await getCurrentUserContext();
  if (!["manager","cashier"].includes(context.membership.role)) redirect("/no-access");
  const id = String(formData.get("special_id") ?? "");
  if (!id) redirect("/dashboard/settings");
  const { error } = await context.supabase.from("restaurant_special_hours").delete()
    .eq("id", id).eq("restaurant_id", context.restaurant.id);
  if (error) redirect("/dashboard/settings?error=special-save");
  revalidatePath("/dashboard/settings"); revalidatePath("/menu/" + context.restaurant.slug);
  redirect("/dashboard/settings?success=special");
}
