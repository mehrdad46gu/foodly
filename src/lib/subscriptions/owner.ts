import "server-only";

import { redirect } from "next/navigation";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { hasFoodlyOwnerSession } from "@/lib/subscriptions/owner-auth";

export async function requireFoodlyOwner() {
  if (!(await hasFoodlyOwnerSession())) {
    redirect("/no-access");
  }

  const ownerId = process.env.FOODLY_OWNER_USER_ID?.trim();
  if (!ownerId) redirect("/no-access");

  const admin = createSupabaseAdminClient();
  const { data: profile, error } = await admin
    .from("profiles")
    .select("id, full_name, account_status")
    .eq("id", ownerId)
    .maybeSingle();

  if (error || !profile || profile.account_status !== "active") {
    redirect("/no-access");
  }

  return { admin, profile, userId: ownerId };
}
