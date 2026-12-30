"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { normalizePhoneNumber, isStrongPassword } from "@/lib/auth/phone";
import { registerCurrentDevice } from "@/lib/auth/device";

const INVITE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/invite/accept",
  maxAge: 10 * 60,
};

export async function requestStaffInviteOtpAction(formData: FormData): Promise<void> {
  const phone = normalizePhoneNumber(String(formData.get("phone") ?? ""));
  if (!phone) redirect("/invite/accept?error=invalid-phone");

  const admin = createSupabaseAdminClient();
  const { data: invitation, error: invitationError } = await admin
    .from("staff_invitations")
    .select("id, invited_auth_user_id, expires_at, status")
    .eq("phone_e164", phone)
    .eq("status", "pending")
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();

  if (invitationError || !invitation || !invitation.invited_auth_user_id) {
    redirect("/invite/accept?error=invite-not-found");
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithOtp({
    phone,
    options: { shouldCreateUser: false },
  });

  if (error) redirect("/invite/accept?error=sms-failed");

  const store = await cookies();
  store.set("foodly_staff_invite_id", invitation.id, INVITE_COOKIE_OPTIONS);
  store.set("foodly_staff_invite_phone", phone, INVITE_COOKIE_OPTIONS);
  redirect("/invite/accept/verify");
}

export async function verifyAndAcceptStaffInviteAction(formData: FormData): Promise<void> {
  const store = await cookies();
  const invitationId = store.get("foodly_staff_invite_id")?.value;
  const phone = store.get("foodly_staff_invite_phone")?.value;
  const token = String(formData.get("token") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const confirmation = String(formData.get("password_confirmation") ?? "");

  if (!invitationId || !phone || !/^\d{6}$/.test(token)) {
    redirect("/invite/accept?error=invite-expired");
  }

  if (!isStrongPassword(password) || password !== confirmation) {
    redirect("/invite/accept/verify?error=weak-password");
  }

  const supabase = await createSupabaseServerClient();
  const { error: verifyError } = await supabase.auth.verifyOtp({
    phone,
    token,
    type: "sms",
  });

  if (verifyError) redirect("/invite/accept/verify?error=otp-invalid");

  const { error: passwordError } = await supabase.auth.updateUser({ password });
  if (passwordError) redirect("/invite/accept/verify?error=password-failed");

  const { error: acceptError } = await supabase.rpc("accept_staff_invitation", {
    p_invitation_id: invitationId,
  });

  if (acceptError) {
    await supabase.auth.signOut();
    redirect("/invite/accept?error=invite-expired");
  }

  const registered = await registerCurrentDevice(supabase);
  if (!registered) {
    await supabase.auth.signOut();
    redirect("/login?error=device-limit");
  }

  store.delete("foodly_staff_invite_id");
  store.delete("foodly_staff_invite_phone");
  redirect("/dashboard");
}
