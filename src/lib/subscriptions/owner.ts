import "server-only";

import { redirect } from "next/navigation";
import { requireVerifiedAccount } from "@/lib/subscriptions/session";

export async function requireFoodlyOwner() {
  const account = await requireVerifiedAccount();
  const ownerId = process.env.FOODLY_OWNER_USER_ID?.trim();

  if (!ownerId || account.userId !== ownerId) {
    redirect("/no-access");
  }

  const { data: assurance, error: assuranceError } =
    await account.supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (assuranceError || assurance?.currentLevel !== "aal2") {
    redirect("/no-access?reason=mfa-required");
  }

  return account;
}
