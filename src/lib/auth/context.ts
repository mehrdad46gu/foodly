import { redirect } from "next/navigation";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function getCurrentUserContext() {
  const supabase = await createSupabaseServerClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  const userId = claims?.sub;
  const sessionId = claims?.session_id;

  if (
    claimsError ||
    typeof userId !== "string" ||
    typeof sessionId !== "string" ||
    !claims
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
        .select("full_name, email, phone_e164, phone_verified_at, account_status")
        .eq("id", userId)
        .maybeSingle(),
    ]);

  if (sessionError || !activeSession || profileError || !profile) {
    await supabase.auth.signOut();
    redirect("/login?error=session-expired");
  }

  if (profile.account_status !== "active" || !profile.phone_verified_at) {
    await supabase.auth.signOut();
    redirect("/login?error=account-disabled");
  }

  await admin
    .from("device_sessions")
    .update({ last_activity_at: new Date().toISOString() })
    .eq("user_id", userId)
    .eq("session_id", sessionId)
    .is("revoked_at", null);

  const { data: membership, error: membershipError } = await supabase
    .from("restaurant_members")
    .select("id, restaurant_id, role, status, station_id")
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();

  if (membershipError || !membership) {
    const { data: ownSubscription } = await admin
      .from("subscriptions")
      .select("id, status, expires_at, restaurant_id")
      .eq("owner_user_id", userId)
      .maybeSingle();

    if (
      ownSubscription?.status === "active" &&
      !ownSubscription.restaurant_id &&
      new Date(ownSubscription.expires_at).getTime() > Date.now()
    ) {
      redirect("/register/restaurant");
    }

    redirect("/subscribe");
  }

  const { data: restaurant, error: restaurantError } = await admin
    .from("restaurants")
    .select("id, owner_user_id, name, slug, status, timezone")
    .eq("id", membership.restaurant_id)
    .maybeSingle();

  if (restaurantError || !restaurant) {
    redirect("/no-access");
  }

  const { data: subscription, error: subscriptionError } = await admin
    .from("subscriptions")
    .select("id, owner_user_id, restaurant_id, status, starts_at, expires_at")
    .eq("owner_user_id", restaurant.owner_user_id)
    .maybeSingle();

  const activeSubscription =
    !subscriptionError &&
    subscription?.status === "active" &&
    subscription.restaurant_id === restaurant.id &&
    new Date(subscription.expires_at).getTime() > Date.now() &&
    restaurant.status === "active";

  if (!activeSubscription) {
    if (membership.role === "manager") {
      redirect("/subscription");
    }
    redirect("/no-access");
  }

  return {
    supabase,
    userId,
    sessionId,
    membership,
    restaurant,
    subscription,
    profile,
  };
}
