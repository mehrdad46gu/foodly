import "server-only";

import { redirect } from "next/navigation";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { hasFoodlyOwnerSession } from "@/lib/subscriptions/owner-auth";

export async function requireFoodlyOwner() {
  if (!(await hasFoodlyOwnerSession())) {
    redirect("/no-access");
  }

  return {
    admin: createSupabaseAdminClient(),
    profile: { full_name: process.env.FOODLY_OWNER_DISPLAY_NAME?.trim() || "مالک Foodly" },
  };
}
