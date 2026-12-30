"use server";

import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function logoutAction(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const sessionId = data?.claims?.session_id;

  if (typeof sessionId === "string") {
    await supabase.rpc("revoke_my_device_session", {
      p_session_id: sessionId,
    });
  }

  await supabase.auth.signOut();
  redirect("/login");
}

export async function revokeTrustedDeviceAction(formData: FormData): Promise<void> {
  const deviceId = String(formData.get("device_id") ?? "");
  if (!deviceId) redirect("/dashboard/devices?error=invalid-device");

  const supabase = await createSupabaseServerClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const currentSessionId = String(claimsData?.claims?.session_id ?? "");

  const { data: currentSession, error: sessionError } = await supabase
    .from("device_sessions")
    .select("trusted_device_id")
    .eq("session_id", currentSessionId)
    .maybeSingle();

  if (sessionError || !currentSession?.trusted_device_id) {
    redirect("/dashboard/devices?error=invalid-device");
  }

  const { data: device, error: deviceError } = await supabase
    .from("trusted_devices")
    .select("id")
    .eq("id", deviceId)
    .maybeSingle();

  if (deviceError || !device) {
    redirect("/dashboard/devices?error=invalid-device");
  }

  const { error } = await supabase.rpc("revoke_my_trusted_device", {
    p_trusted_device_id: deviceId,
  });

  if (error) redirect("/dashboard/devices?error=revoke-failed");

  if (currentSession.trusted_device_id === deviceId) {
    await supabase.auth.signOut();
    redirect("/login");
  }

  redirect("/dashboard/devices?success=revoked");
}
