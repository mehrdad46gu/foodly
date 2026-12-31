"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUserContext } from "@/lib/auth/context";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function markFoodlyAnnouncementReadAction(formData: FormData) {
  const context = await getCurrentUserContext();
  if (context.membership.role !== "manager") redirect("/no-access");

  const recipientId = String(formData.get("recipient_id") ?? "").trim();
  if (!uuidPattern.test(recipientId)) redirect("/dashboard/announcements?error=read");

  const { data, error } = await context.supabase.rpc("mark_my_foodly_announcement_read", {
    p_recipient_id: recipientId,
  });

  if (error || data !== true) redirect("/dashboard/announcements?error=read");

  revalidatePath("/dashboard/announcements");
  redirect("/dashboard/announcements?success=read");
}
