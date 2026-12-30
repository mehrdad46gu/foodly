import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function getCurrentUserContext() {
  const supabase = await createSupabaseServerClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  const userId = claims?.sub;

  if (claimsError || typeof userId !== "string" || !claims) {
    redirect("/login?error=session-expired");
  }

  const { data: activeSession, error: sessionError } = await supabase.rpc(
    "touch_current_device_session",
  );

  if (sessionError || activeSession !== true) {
    await supabase.auth.signOut();
    redirect("/login?error=session-expired");
  }

  const { data: membership, error: membershipError } = await supabase
    .from("restaurant_members")
    .select("id, restaurant_id, role, status, station_id")
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();

  if (membershipError || !membership) {
    redirect("/no-access");
  }

  const { data: restaurant, error: restaurantError } = await supabase
    .from("restaurants")
    .select("id, name, slug, status, timezone")
    .eq("id", membership.restaurant_id)
    .single();

  if (restaurantError || !restaurant) {
    redirect("/no-access");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, email, phone_e164")
    .eq("id", userId)
    .maybeSingle();

  return {
    supabase,
    userId,
    sessionId: String(claims.session_id ?? ""),
    membership,
    restaurant,
    profile,
  };
}
