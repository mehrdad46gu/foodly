import { createHmac } from "node:crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

function getRateLimitSecret(): string {
  const secret = process.env.AUTH_RATE_LIMIT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("AUTH_RATE_LIMIT_SECRET must contain at least 32 characters.");
  }
  return secret;
}

export function hashRateLimitValue(value: string): string {
  return createHmac("sha256", getRateLimitSecret())
    .update(value, "utf8")
    .digest("hex");
}

export async function loginRequiresOtp(
  identifierHash: string,
  sourceHash: string,
): Promise<boolean> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.rpc("login_requires_otp", {
    p_identifier_hash: identifierHash,
    p_source_hash: sourceHash,
  });

  if (error) throw new Error("Unable to verify login security state.");
  return data === true;
}

export async function recordLoginFailure(
  identifierHash: string,
  sourceHash: string,
): Promise<{ attemptCount: number; otpRequired: boolean }> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.rpc("record_login_failure", {
    p_identifier_hash: identifierHash,
    p_source_hash: sourceHash,
  });

  if (error) throw new Error("Unable to record the login attempt.");

  const result = Array.isArray(data) ? data[0] : data;
  return {
    attemptCount: Number(result?.attempt_count ?? 0),
    otpRequired: result?.otp_required === true,
  };
}

export async function clearLoginFailures(identifierHash: string): Promise<void> {
  const admin = createSupabaseAdminClient();
  const { error } = await admin.rpc("clear_login_failures", {
    p_identifier_hash: identifierHash,
  });

  if (error) throw new Error("Unable to clear login security state.");
}

export async function findVerifiedPhoneForIdentifier(
  identifier: { kind: "email" | "phone"; value: string },
): Promise<string | null> {
  const admin = createSupabaseAdminClient();
  const column = identifier.kind === "email" ? "email" : "phone_e164";
  const { data, error } = await admin
    .from("profiles")
    .select("phone_e164, phone_verified_at, account_status")
    .eq(column, identifier.value)
    .maybeSingle();

  if (
    error ||
    !data?.phone_e164 ||
    !data.phone_verified_at ||
    data.account_status !== "active"
  ) {
    return null;
  }

  return data.phone_e164;
}


export async function findVerifiedUserForIdentifier(
  identifier: { kind: "email" | "phone"; value: string },
): Promise<{ userId: string; phone: string } | null> {
  const admin = createSupabaseAdminClient();
  const column = identifier.kind === "email" ? "email" : "phone_e164";
  const { data, error } = await admin
    .from("profiles")
    .select("id, phone_e164, phone_verified_at, account_status")
    .eq(column, identifier.value)
    .maybeSingle();

  if (
    error ||
    !data?.id ||
    !data.phone_e164 ||
    !data.phone_verified_at ||
    data.account_status !== "active"
  ) {
    return null;
  }

  return { userId: data.id, phone: data.phone_e164 };
}
