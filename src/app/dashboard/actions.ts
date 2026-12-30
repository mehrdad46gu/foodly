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

export async function revokeDeviceSessionAction(formData: FormData): Promise<void> {
  const deviceId = String(formData.get("device_id") ?? "");
  if (!deviceId) redirect("/dashboard/devices?error=invalid-device");

  const supabase = await createSupabaseServerClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const currentSessionId = String(claimsData?.claims?.session_id ?? "");

  const { data: device, error: deviceError } = await supabase
    .from("device_sessions")
    .select("id, session_id")
    .eq("id", deviceId)
    .maybeSingle();

  if (deviceError || !device) {
    redirect("/dashboard/devices?error=invalid-device");
  }

  const { error } = await supabase.rpc("revoke_my_device_session_by_id", {
    p_device_id: deviceId,
  });

  if (error) redirect("/dashboard/devices?error=revoke-failed");

  if (device.session_id === currentSessionId) {
    await supabase.auth.signOut();
    redirect("/login");
  }

  redirect("/dashboard/devices?success=revoked");
}
