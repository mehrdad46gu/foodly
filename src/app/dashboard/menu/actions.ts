"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUserContext } from "@/lib/auth/context";
import { randomUUID } from "node:crypto";

async function uploadFoodImage(context: Awaited<ReturnType<typeof getCurrentUserContext>>, formData: FormData) {
  const file = formData.get("image_file");
  if (!(file instanceof File) || file.size === 0) return null;
  const extensions: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
  const extension = extensions[file.type];
  if (!extension || file.size > 5 * 1024 * 1024) redirect("/dashboard/menu?error=image");
  const path = context.restaurant.id + "/food-" + randomUUID() + "." + extension;
  const { error } = await context.supabase.storage.from("foodly-public-media").upload(path, file, {
    cacheControl: "31536000", upsert: false, contentType: file.type,
  });
  if (error) redirect("/dashboard/menu?error=image-upload");
  return context.supabase.storage.from("foodly-public-media").getPublicUrl(path).data.publicUrl;
}

function englishDigits(value: string) {
  return value.replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
}

export async function createMenuCategoryAction(formData: FormData): Promise<void> {
  const context = await getCurrentUserContext();
  if (!["manager", "cashier"].includes(context.membership.role)) redirect("/no-access");
  const name = String(formData.get("name") ?? "").trim();
  const icon = String(formData.get("icon_key") ?? "utensils");
  if (name.length < 2 || name.length > 60) redirect("/dashboard/menu?error=category");
  const { count } = await context.supabase.from("menu_categories").select("id", { count: "exact", head: true })
    .eq("restaurant_id", context.restaurant.id).is("deleted_at", null);
  const { error } = await context.supabase.from("menu_categories").insert({
    restaurant_id: context.restaurant.id, name, icon_key: icon, sort_order: count ?? 0,
  });
  if (error) redirect("/dashboard/menu?error=category-save");
  revalidatePath("/dashboard"); revalidatePath("/dashboard/menu");
  redirect("/dashboard/menu?success=category");
}

export async function createMenuItemAction(formData: FormData): Promise<void> {
  const context = await getCurrentUserContext();
  if (!["manager", "cashier"].includes(context.membership.role)) redirect("/no-access");
  const categoryId = String(formData.get("category_id") ?? "");
  const stationId = String(formData.get("station_id") ?? "") || null;
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const rawPrice = englishDigits(String(formData.get("price_toman") ?? "")).replace(/[,\s٬]/g, "");
  const price = Number(rawPrice);
  const uploadedImage = await uploadFoodImage(context, formData);
  const imageUrl = uploadedImage ?? (String(formData.get("image_url") ?? "").trim() || null);
  if (!categoryId || name.length < 2 || name.length > 100 || description.length > 1000 ||
      !Number.isSafeInteger(price) || price < 0 || price > 1000000000 ||
      (imageUrl && !/^https?:\/\//i.test(imageUrl))) redirect("/dashboard/menu?error=item");
  const { error } = await context.supabase.from("menu_items").insert({
    restaurant_id: context.restaurant.id, category_id: categoryId, station_id: stationId,
    name, description, price_toman: price, image_url: imageUrl,
  });
  if (error) redirect("/dashboard/menu?error=item-save");
  revalidatePath("/dashboard/menu"); revalidatePath("/menu/" + context.restaurant.slug);
  redirect("/dashboard/menu?success=item");
}

export async function updateMenuItemAction(formData: FormData): Promise<void> {
  const context = await getCurrentUserContext();
  if (!["manager", "cashier"].includes(context.membership.role)) redirect("/no-access");
  const itemId = String(formData.get("item_id") ?? "");
  const categoryId = String(formData.get("category_id") ?? "");
  const stationId = String(formData.get("station_id") ?? "") || null;
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const rawPrice = englishDigits(String(formData.get("price_toman") ?? "")).replace(/[,\s٬]/g, "");
  const price = Number(rawPrice);
  const uploadedImage = await uploadFoodImage(context, formData);
  const imageUrl = uploadedImage ?? (String(formData.get("image_url") ?? "").trim() || null);
  const available = formData.get("is_available") === "on";
  if (!itemId || !categoryId || name.length < 2 || name.length > 100 || description.length > 1000 ||
      !Number.isSafeInteger(price) || price < 0 || price > 1000000000 ||
      (imageUrl && !/^https?:\/\//i.test(imageUrl))) redirect("/dashboard/menu?error=item");
  const { error } = await context.supabase.from("menu_items").update({
    category_id: categoryId, station_id: stationId, name, description,
    price_toman: price, image_url: imageUrl, is_available: available, updated_at: new Date().toISOString(),
  }).eq("id", itemId).eq("restaurant_id", context.restaurant.id).is("deleted_at", null);
  if (error) redirect("/dashboard/menu/" + itemId + "?error=save");
  revalidatePath("/dashboard/menu"); revalidatePath("/dashboard/menu/" + itemId);
  revalidatePath("/menu/" + context.restaurant.slug);
  redirect("/dashboard/menu?success=updated");
}

export async function archiveMenuItemAction(formData: FormData): Promise<void> {
  const context = await getCurrentUserContext();
  if (!["manager", "cashier"].includes(context.membership.role)) redirect("/no-access");
  const itemId = String(formData.get("item_id") ?? "");
  if (!itemId) redirect("/dashboard/menu");
  const { error } = await context.supabase.from("menu_items").update({
    deleted_at: new Date().toISOString(), updated_at: new Date().toISOString(),
  }).eq("id", itemId).eq("restaurant_id", context.restaurant.id).is("deleted_at", null);
  if (error) redirect("/dashboard/menu?error=archive");
  revalidatePath("/dashboard/menu"); revalidatePath("/menu/" + context.restaurant.slug);
  redirect("/dashboard/menu?success=archived");
}


export async function reorderMenuCategoryAction(formData: FormData): Promise<void> {
  const context = await getCurrentUserContext();
  if (!["manager","cashier"].includes(context.membership.role)) redirect("/no-access");
  const categoryId = String(formData.get("category_id") ?? "");
  const direction = Number(formData.get("direction"));
  if (!categoryId || ![-1,1].includes(direction)) redirect("/dashboard/menu");
  const { error } = await context.supabase.rpc("reorder_menu_category", {
    p_category_id: categoryId, p_direction: direction,
  });
  if (error) redirect("/dashboard/menu?error=reorder");
  revalidatePath("/dashboard/menu"); revalidatePath("/menu/" + context.restaurant.slug);
  redirect("/dashboard/menu?success=reordered");
}
