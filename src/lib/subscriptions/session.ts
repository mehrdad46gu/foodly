import "server-only";

import { redirect } from "next/navigation";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function requireVerifiedAccount() {
  const supabase = await createSupabaseServerClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  const userId = claims?.sub;
  const sessionId = claims?.session_id;

  if (
    claimsError ||
    typeof userId !== "string" ||
    typeof sessionId !== "string"
  ) {
    redirect("/login?error=session-expired");
  }

  const admin = createSupabaseAdminClient();
  const [{ data: activeSession, error: sessionError }, { data: profile, error: profileError }] =
    await Promise.all([
      admin
        .from("device_sessions")
        .select("session_id")
        .eq("user_id", userId)
        .eq("session_id", sessionId)
        .is("revoked_at", null)
        .maybeSingle(),
      admin
        .from("profiles")
        .select("id, full_name, phone_e164, phone_verified_at, account_status")
        .eq("id", userId)
        .maybeSingle(),
    ]);

  if (sessionError || !activeSession || profileError || !profile) {
    await supabase.auth.signOut();
    redirect("/login?error=session-expired");
  }

  if (profile.account_status !== "active") {
    await supabase.auth.signOut();
    redirect("/login?error=account-disabled");
  }

  if (!profile.phone_verified_at || !profile.phone_e164) {
    redirect("/register?error=phone-verification-required");
  }

  const now = new Date().toISOString();
  await admin
    .from("device_sessions")
    .update({ last_activity_at: now })
    .eq("user_id", userId)
    .eq("session_id", sessionId)
    .is("revoked_at", null);

  return { supabase, admin, userId, sessionId, profile };
}
