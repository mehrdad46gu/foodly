"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUserContext } from "@/lib/auth/context";

export async function createDiningTableAction(formData: FormData): Promise<void> {
  const context = await getCurrentUserContext();
  if (!["manager", "cashier"].includes(context.membership.role)) redirect("/no-access");
  const label = String(formData.get("label") ?? "").trim();
  if (label.length < 1 || label.length > 40) redirect("/dashboard/tables?error=label");
  const { error } = await context.supabase.rpc("create_dining_table", { p_label: label });
  if (error) redirect("/dashboard/tables?error=create");
  revalidatePath("/dashboard/tables"); revalidatePath("/dashboard");
  redirect("/dashboard/tables?success=created");
}
export async function setDiningTableActiveAction(formData: FormData): Promise<void> {
  const context = await getCurrentUserContext();
  if (!["manager", "cashier"].includes(context.membership.role)) redirect("/no-access");
  const tableId = String(formData.get("table_id") ?? "");
  const active = String(formData.get("active") ?? "") === "true";
  if (!tableId) redirect("/dashboard/tables");
  const { error } = await context.supabase.rpc("set_dining_table_active", { p_table_id: tableId, p_is_active: active });
  if (error) redirect("/dashboard/tables?error=update");
  revalidatePath("/dashboard/tables"); revalidatePath("/dashboard");
  redirect("/dashboard/tables?success=updated");
}
export async function reassignTableQrAction(formData: FormData): Promise<void> {
  const context = await getCurrentUserContext();
  if (context.membership.role !== "manager") redirect("/no-access");
  const qrId = String(formData.get("qr_id") ?? "");
  const tableId = String(formData.get("table_id") ?? "");
  if (!qrId || !tableId) redirect("/dashboard/tables?error=reassign");
  const { error } = await context.supabase.rpc("reassign_table_qr_code", { p_qr_code_id: qrId, p_new_table_id: tableId });
  if (error) redirect("/dashboard/tables?error=reassign");
  revalidatePath("/dashboard/tables");
  redirect("/dashboard/tables?success=reassigned");
}


import { normalizePhoneNumber } from "@/lib/auth/phone";

function tehranDateTime(date: string, time: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
  const parsed = Date.parse(date + "T" + time + ":00+03:30");
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : null;
}

function normalizeReservationPhone(input: string) {
  const cleaned = input.trim().replace(/[\s()-]/g, "");
  if (/^9\d{9}$/.test(cleaned)) return "+98" + cleaned;
  return normalizePhoneNumber(cleaned);
}

export async function createTableReservationAction(formData: FormData): Promise<void> {
  const context = await getCurrentUserContext();
  if (context.membership.role !== "manager") redirect("/no-access");
  const tableId = String(formData.get("table_id") ?? "");
  const name = String(formData.get("customer_name") ?? "").trim();
  const phone = normalizeReservationPhone(String(formData.get("phone") ?? ""));
  const date = String(formData.get("date") ?? "");
  const startTime = String(formData.get("start_time") ?? "");
  const endTime = String(formData.get("end_time") ?? "");
  const notes = String(formData.get("notes") ?? "").trim();
  const startsAt = tehranDateTime(date, startTime);
  let endsAt = tehranDateTime(date, endTime);
  if (endsAt && startsAt && Date.parse(endsAt) <= Date.parse(startsAt)) {
    const nextDay = new Date(Date.parse(date + "T00:00:00+03:30") + 86400000);
    const nextDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tehran" }).format(nextDay);
    endsAt = tehranDateTime(nextDate, endTime);
  }
  if (!tableId || name.length < 2 || name.length > 80 || !phone || !startsAt || !endsAt || notes.length > 500) {
    redirect("/dashboard/tables?error=reservation");
  }
  const { error } = await context.supabase.rpc("create_table_reservation", {
    p_table_id: tableId, p_customer_name: name, p_phone_e164: phone,
    p_starts_at: startsAt, p_ends_at: endsAt, p_notes: notes,
  });
  if (error) {
    const message = error.message.toLowerCase();
    redirect("/dashboard/tables?error=" + (message.includes("reservation_time_conflict") ? "conflict" : "reservation"));
  }
  revalidatePath("/dashboard/tables");
  redirect("/dashboard/tables?success=reservation");
}

export async function cancelTableReservationAction(formData: FormData): Promise<void> {
  const context = await getCurrentUserContext();
  if (context.membership.role !== "manager") redirect("/no-access");
  const reservationId = String(formData.get("reservation_id") ?? "");
  if (!reservationId) redirect("/dashboard/tables");
  const { error } = await context.supabase.rpc("cancel_table_reservation", { p_reservation_id: reservationId });
  if (error) redirect("/dashboard/tables?error=reservation");
  revalidatePath("/dashboard/tables");
  redirect("/dashboard/tables?success=cancelled");
}

export async function extendTableReservationAction(formData: FormData): Promise<void> {
  const context = await getCurrentUserContext();
  if (context.membership.role !== "manager") redirect("/no-access");
  const reservationId = String(formData.get("reservation_id") ?? "");
  const date = String(formData.get("date") ?? "");
  const endTime = String(formData.get("end_time") ?? "");
  const newEnd = tehranDateTime(date, endTime);
  if (!reservationId || !newEnd) redirect("/dashboard/tables?error=reservation");
  const { error } = await context.supabase.rpc("extend_table_reservation", {
    p_reservation_id: reservationId, p_new_ends_at: newEnd,
  });
  if (error) redirect("/dashboard/tables?error=conflict");
  revalidatePath("/dashboard/tables");
  redirect("/dashboard/tables?success=extended");
}
