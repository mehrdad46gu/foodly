"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUserContext } from "@/lib/auth/context";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function orderId(formData: FormData) {
  const value = String(formData.get("orderId") ?? "");
  return uuidPattern.test(value) ? value : null;
}

function returnWithError(message: string): never {
  redirect("/dashboard/orders?error=" + encodeURIComponent(message));
}

export async function confirmOrderAction(formData: FormData) {
  const id = orderId(formData);
  if (!id) returnWithError("شناسه سفارش معتبر نیست.");
  const { supabase } = await getCurrentUserContext();
  const { error } = await supabase.rpc("confirm_restaurant_order", { p_order_id: id });
  if (error) returnWithError("تأیید سفارش انجام نشد. موجودی غذا و وضعیت سفارش را بررسی کنید.");
  revalidatePath("/dashboard/orders");
  revalidatePath("/dashboard/station");
  redirect("/dashboard/orders");
}

export async function rejectOrderAction(formData: FormData) {
  const id = orderId(formData);
  const reason = String(formData.get("reason") ?? "").trim();
  if (!id || reason.length < 2 || reason.length > 300) returnWithError("برای رد سفارش، دلیل معتبر لازم است.");
  const { supabase } = await getCurrentUserContext();
  const { error } = await supabase.rpc("reject_restaurant_order", { p_order_id: id, p_reason: reason });
  if (error) returnWithError("رد سفارش انجام نشد. فقط سفارش ثبت‌شده قابل رد است.");
  revalidatePath("/dashboard/orders");
  redirect("/dashboard/orders");
}

export async function deliverOrderAction(formData: FormData) {
  const id = orderId(formData);
  if (!id) returnWithError("شناسه سفارش معتبر نیست.");
  const { supabase } = await getCurrentUserContext();
  const { error } = await supabase.rpc("deliver_restaurant_order", { p_order_id: id });
  if (error) returnWithError("تحویل ثبت نشد؛ ابتدا آماده‌شدن تمام اقلام را بررسی کنید.");
  revalidatePath("/dashboard/orders");
  revalidatePath("/dashboard/station");
  redirect("/dashboard/orders");
}

export async function cancelOrderAction(formData: FormData) {
  const id = orderId(formData);
  const reason = String(formData.get("reason") ?? "").trim();
  if (!id || reason.length < 2 || reason.length > 300) returnWithError("برای لغو سفارش، دلیل معتبر لازم است.");
  const { supabase, membership } = await getCurrentUserContext();
  if (membership.role !== "manager") returnWithError("لغو سفارش تأییدشده فقط برای مدیر مجاز است.");
  const { error } = await supabase.rpc("cancel_restaurant_order", { p_order_id: id, p_reason: reason });
  if (error) returnWithError("لغو سفارش انجام نشد. وضعیت سفارش را بررسی کنید.");
  revalidatePath("/dashboard/orders");
  revalidatePath("/dashboard/station");
  redirect("/dashboard/orders");
}
