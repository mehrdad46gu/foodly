"use server";

import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { normalizePhoneNumber } from "@/lib/auth/phone";

function formText(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

export async function createStaffInvitationAction(formData: FormData): Promise<void> {
  const fullName = formText(formData, "full_name");
  const phone = normalizePhoneNumber(formText(formData, "phone"));
  const role = formText(formData, "role");
  const stationValue = formText(formData, "station_id");
  const stationId = stationValue || null;

  if (fullName.length < 2 || fullName.length > 80 || !phone) {
    redirect("/dashboard/staff?error=invalid-invite");
  }
  if (role !== "cashier" && role !== "station") {
    redirect("/dashboard/staff?error=invalid-invite");
  }
  if ((role === "station" && !stationId) || (role === "cashier" && stationId)) {
    redirect("/dashboard/staff?error=invalid-invite");
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("create_staff_invitation", {
    p_phone_e164: phone,
    p_full_name: fullName,
    p_role: role,
    p_station_id: stationId,
  });

  if (error) {
    redirect("/dashboard/staff?error=invite-create");
  }

  const invitation = Array.isArray(data) ? data[0] : data;
  const invitationId = invitation?.invitation_id as string | undefined;
  let authUserId = invitation?.existing_auth_user_id as string | null | undefined;
  let newlyCreated = false;

  if (!invitationId) {
    redirect("/dashboard/staff?error=invite-create");
  }

  const admin = createSupabaseAdminClient();

  if (!authUserId) {
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      phone,
      phone_confirm: false,
      user_metadata: { invited_by_foodly: true },
    });

    if (createError || !created.user) {
      await supabase.rpc("cancel_staff_invitation", { p_invitation_id: invitationId });
      redirect("/dashboard/staff?error=phone-exists");
    }

    authUserId = created.user.id;
    newlyCreated = true;

    const { error: attachError } = await supabase.rpc("attach_staff_invitation_auth_user", {
      p_invitation_id: invitationId,
      p_auth_user_id: authUserId,
    });

    if (attachError) {
      await admin.auth.admin.deleteUser(authUserId);
      await supabase.rpc("cancel_staff_invitation", { p_invitation_id: invitationId });
      redirect("/dashboard/staff?error=invite-create");
    }
  }

  const { error: otpError } = await supabase.auth.signInWithOtp({
    phone,
    options: { shouldCreateUser: false },
  });

  if (otpError) {
    await supabase.rpc("cancel_staff_invitation", { p_invitation_id: invitationId });
    if (newlyCreated && authUserId) {
      await admin.auth.admin.deleteUser(authUserId);
    }
    redirect("/dashboard/staff?error=sms-failed");
  }

  redirect("/dashboard/staff?success=invite-sent");
}

export async function resendStaffInvitationAction(formData: FormData): Promise<void> {
  const invitationId = formText(formData, "invitation_id");
  if (!invitationId) redirect("/dashboard/staff?error=invite-expired");

  const supabase = await createSupabaseServerClient();
  const { data: invitation, error } = await supabase
    .from("staff_invitations")
    .select("id, phone_e164, status, expires_at")
    .eq("id", invitationId)
    .maybeSingle();

  if (
    error ||
    !invitation ||
    invitation.status !== "pending" ||
    new Date(invitation.expires_at).getTime() <= Date.now()
  ) {
    redirect("/dashboard/staff?error=invite-expired");
  }

  const { error: otpError } = await supabase.auth.signInWithOtp({
    phone: invitation.phone_e164,
    options: { shouldCreateUser: false },
  });

  if (otpError) redirect("/dashboard/staff?error=sms-failed");
  redirect("/dashboard/staff?success=invite-resent");
}

export async function cancelStaffInvitationAction(formData: FormData): Promise<void> {
  const invitationId = formText(formData, "invitation_id");
  if (!invitationId) redirect("/dashboard/staff?error=invite-expired");

  const supabase = await createSupabaseServerClient();
  const { data: invitation } = await supabase
    .from("staff_invitations")
    .select("id, invited_auth_user_id, status")
    .eq("id", invitationId)
    .maybeSingle();

  if (!invitation || invitation.status !== "pending") {
    redirect("/dashboard/staff?error=invite-expired");
  }

  const { error } = await supabase.rpc("cancel_staff_invitation", {
    p_invitation_id: invitationId,
  });

  if (error) redirect("/dashboard/staff?error=invite-cancel");

  if (invitation.invited_auth_user_id) {
    const admin = createSupabaseAdminClient();
    const { data: profile } = await admin
      .from("profiles")
      .select("phone_verified_at")
      .eq("id", invitation.invited_auth_user_id)
      .maybeSingle();

    const { data: member } = await admin
      .from("restaurant_members")
      .select("id")
      .eq("user_id", invitation.invited_auth_user_id)
      .maybeSingle();

    if (profile && !profile.phone_verified_at && !member) {
      await admin.auth.admin.deleteUser(invitation.invited_auth_user_id);
    }
  }

  redirect("/dashboard/staff?success=invite-cancelled");
}

export async function createPreparationStationAction(formData: FormData): Promise<void> {
  const name = formText(formData, "name");
  const slug = formText(formData, "slug")
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  if (name.length < 2 || name.length > 60 || slug.length < 3 || slug.length > 50) {
    redirect("/dashboard/staff?error=station-invalid");
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("create_preparation_station", {
    p_name: name,
    p_slug: slug,
  });

  if (error) redirect("/dashboard/staff?error=station-create");
  redirect("/dashboard/staff?success=station-created");
}

export async function setPreparationStationStatusAction(formData: FormData): Promise<void> {
  const stationId = formText(formData, "station_id");
  const isActive = formText(formData, "is_active") === "true";
  if (!stationId) redirect("/dashboard/staff?error=station-update");

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("set_preparation_station_active", {
    p_station_id: stationId,
    p_is_active: isActive,
  });

  if (error) redirect("/dashboard/staff?error=station-update");
  redirect("/dashboard/staff?success=station-updated");
}

export async function setMemberStatusAction(formData: FormData): Promise<void> {
  const userId = formText(formData, "user_id");
  const status = formText(formData, "status");
  if (!userId || !["active", "suspended", "removed"].includes(status)) {
    redirect("/dashboard/staff?error=member-update");
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("set_member_status", {
    p_user_id: userId,
    p_status: status,
  });

  if (error) redirect("/dashboard/staff?error=member-update");
  redirect("/dashboard/staff?success=member-updated");
}

export async function setMemberPermissionAction(formData: FormData): Promise<void> {
  const userId = formText(formData, "user_id");
  const permissionKey = formText(formData, "permission_key");
  const allowedValue = formText(formData, "allowed");
  if (!userId || !permissionKey || !["true", "false"].includes(allowedValue)) {
    redirect("/dashboard/staff?error=permission-update");
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("set_member_permission", {
    p_user_id: userId,
    p_permission_key: permissionKey,
    p_allowed: allowedValue === "true",
  });

  if (error) redirect("/dashboard/staff?error=permission-update");
  redirect("/dashboard/staff?success=permission-updated");
}
