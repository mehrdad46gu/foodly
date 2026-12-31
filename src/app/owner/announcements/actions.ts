"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireFoodlyOwner } from "@/lib/subscriptions/owner";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const audiences = new Set(["all_restaurants", "active_restaurants", "active_subscriptions"]);

function field(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

function parseAnnouncementFields(formData: FormData) {
  const title = field(formData, "title");
  const body = field(formData, "body");
  const audience = field(formData, "audience");
  const rawId = field(formData, "announcement_id");
  const announcementId = rawId || null;

  if (
    title.length < 4 ||
    title.length > 120 ||
    body.length < 10 ||
    body.length > 5000 ||
    !audiences.has(audience) ||
    (announcementId !== null && !uuidPattern.test(announcementId))
  ) {
    return null;
  }

  return { title, body, audience, announcementId };
}

function tehranDateTimeToIso(value: string): string | null {
  const normalized = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(normalized)) return null;

  const date = new Date(normalized + ":00+03:30");
  if (Number.isNaN(date.getTime()) || date.getTime() <= Date.now()) return null;

  return date.toISOString();
}

function announcementError(code: string | undefined): string {
  if (code === "55000") return "وضعیت اطلاعیه تغییر کرده است. صفحه را تازه‌سازی کنید.";
  if (code === "22023") return "اطلاعات اطلاعیه یا زمان‌بندی معتبر نیست.";
  if (code === "P0002") return "اطلاعیهٔ انتخاب‌شده پیدا نشد.";
  if (code === "42501") return "احراز هویت مالک مرکزی تأیید نشد.";
  return "ذخیره یا انتشار اطلاعیه انجام نشد. دوباره وضعیت را بررسی کنید.";
}

function fail(code: string | undefined): never {
  redirect("/owner/announcements?error=" + (code === "55000" ? "state" : code === "22023" ? "input" : "operation"));
}

function refreshOwnerAnnouncements() {
  revalidatePath("/owner");
  revalidatePath("/owner/announcements");
  revalidatePath("/dashboard/announcements");
}

export async function saveAnnouncementDraftAction(formData: FormData) {
  const owner = await requireFoodlyOwner();
  const values = parseAnnouncementFields(formData);
  if (!values) redirect("/owner/announcements?error=input");

  const { error } = await owner.admin.rpc("save_foodly_announcement", {
    p_announcement_id: values.announcementId,
    p_actor_user_id: owner.userId,
    p_title: values.title,
    p_body: values.body,
    p_audience: values.audience,
    p_scheduled_for: null,
  });

  if (error) fail(error.code);
  refreshOwnerAnnouncements();
  redirect("/owner/announcements?success=draft");
}

export async function scheduleAnnouncementAction(formData: FormData) {
  const owner = await requireFoodlyOwner();
  const values = parseAnnouncementFields(formData);
  const scheduledFor = tehranDateTimeToIso(field(formData, "scheduled_for"));

  if (!values || !scheduledFor) redirect("/owner/announcements?error=schedule");

  const { error } = await owner.admin.rpc("save_foodly_announcement", {
    p_announcement_id: values.announcementId,
    p_actor_user_id: owner.userId,
    p_title: values.title,
    p_body: values.body,
    p_audience: values.audience,
    p_scheduled_for: scheduledFor,
  });

  if (error) fail(error.code);
  refreshOwnerAnnouncements();
  redirect("/owner/announcements?success=scheduled");
}

export async function publishAnnouncementNowAction(formData: FormData) {
  const owner = await requireFoodlyOwner();
  const announcementId = field(formData, "announcement_id");
  if (!uuidPattern.test(announcementId)) redirect("/owner/announcements?error=input");

  const { data, error } = await owner.admin.rpc("publish_foodly_announcement_now", {
    p_announcement_id: announcementId,
    p_actor_user_id: owner.userId,
  });

  if (error || data !== true) fail(error?.code);
  refreshOwnerAnnouncements();
  redirect("/owner/announcements?success=published");
}

export async function cancelAnnouncementAction(formData: FormData) {
  const owner = await requireFoodlyOwner();
  const announcementId = field(formData, "announcement_id");
  const reason = field(formData, "reason");

  if (!uuidPattern.test(announcementId) || reason.length < 4 || reason.length > 500) {
    redirect("/owner/announcements?error=input");
  }

  const { data, error } = await owner.admin.rpc("cancel_foodly_announcement", {
    p_announcement_id: announcementId,
    p_actor_user_id: owner.userId,
    p_reason: reason,
  });

  if (error || data !== true) fail(error?.code);
  refreshOwnerAnnouncements();
  redirect("/owner/announcements?success=cancelled");
}
