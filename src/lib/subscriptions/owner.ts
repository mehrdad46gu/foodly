import "server-only";

import { redirect } from "next/navigation";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { hasFoodlyOwnerSession } from "@/lib/subscriptions/owner-auth";

export async function requireFoodlyOwner() {
  if (!(await hasFoodlyOwnerSession())) {
    redirect("/no-access");
  }

  const userId = process.env.FOODLY_OWNER_USER_ID?.trim();
  if (!userId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)) {
    redirect("/no-access");
  }

  return {
    admin: createSupabaseAdminClient(),
    userId,
    profile: { full_name: process.env.FOODLY_OWNER_DISPLAY_NAME?.trim() || "مالک Foodly" },
  };
}
