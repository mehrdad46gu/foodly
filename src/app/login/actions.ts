"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  clearLoginFailures,
  findVerifiedPhoneForIdentifier,
  findVerifiedUserForIdentifier,
  hashRateLimitValue,
  loginRequiresOtp,
  recordLoginFailure,
} from "@/lib/auth/rate-limit";
import {
  normalizeLoginIdentifier,
  normalizePhoneNumber,
  isStrongPassword,
} from "@/lib/auth/phone";
import {
  isTrustedDeviceForUser,
  registerCurrentDevice,
  TRUSTED_DEVICE_COOKIE,
} from "@/lib/auth/device";

const COOKIE_PREFIX = "foodly_auth_";
const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: 10 * 60,
};

async function setPendingAuthCookies(
  flow: "login" | "reset",
  phone: string,
  identifierHash?: string,
) {
  const store = await cookies();
  store.set(COOKIE_PREFIX + "flow", flow, COOKIE_OPTIONS);
  store.set(COOKIE_PREFIX + "phone", phone, COOKIE_OPTIONS);

  if (identifierHash) {
    store.set(COOKIE_PREFIX + "identifier_hash", identifierHash, COOKIE_OPTIONS);
  } else {
    store.delete(COOKIE_PREFIX + "identifier_hash");
  }
}

async function startSmsOtp(
  flow: "login" | "reset",
  phone: string,
  identifierHash?: string,
) {
  if (process.env.FOODLY_SMS_OTP_ENABLED !== "true") {
    redirect(flow === "login" ? "/login?error=otp-unavailable" : "/auth/recover?error=otp-unavailable");
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithOtp({
    phone,
    options: { shouldCreateUser: false },
  });

  if (error) {
    redirect(flow === "login" ? "/login?error=otp-send" : "/auth/recover?error=otp-send");
  }

  await setPendingAuthCookies(flow, phone, identifierHash);
  redirect(flow === "login" ? "/login/verify-otp" : "/auth/recover/verify");
}

export async function loginAction(formData: FormData): Promise<void> {
  const rawIdentifier = String(formData.get("identifier") ?? "");
  const password = String(formData.get("password") ?? "");
  const identifier = normalizeLoginIdentifier(rawIdentifier);

  if (!identifier || password.length > 128) {
    redirect("/login?error=invalid-input");
  }

  const requestHeaders = await headers();
  const forwardedIp = requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim();
  const sourceIp = forwardedIp || requestHeaders.get("x-real-ip") || "unknown";
  const identifierHash = hashRateLimitValue(identifier.value);
  const sourceHash = hashRateLimitValue(sourceIp);

  let otpRequired: boolean;
  try {
    otpRequired = await loginRequiresOtp(identifierHash, sourceHash);
  } catch {
    redirect("/login?error=security-config");
  }

  const account = await findVerifiedUserForIdentifier(identifier);
  const cookieStore = await cookies();
  const deviceToken = cookieStore.get(TRUSTED_DEVICE_COOKIE)?.value;
  const deviceTrusted =
    Boolean(account && deviceToken) &&
    (await isTrustedDeviceForUser(account!.userId, deviceToken!));

  // New browsers/devices authenticate with SMS OTP and do not need a password.
  // Password authentication is available only after this device has been trusted.
  if (otpRequired || !deviceTrusted) {
    const phone = account?.phone ?? (await findVerifiedPhoneForIdentifier(identifier));
    if (!phone) redirect("/login?error=otp-unavailable");
    await startSmsOtp("login", phone, identifierHash);
  }

  if (!password) redirect("/login?error=password-required");

  const supabase = await createSupabaseServerClient();
  const credentials =
    identifier.kind === "email"
      ? { email: identifier.value, password }
      : { phone: identifier.value, password };

  const { error } = await supabase.auth.signInWithPassword(credentials);

  if (error) {
    let result: { attemptCount: number; otpRequired: boolean };
    try {
      result = await recordLoginFailure(identifierHash, sourceHash);
    } catch {
      redirect("/login?error=security-config");
    }

    if (result.otpRequired || result.attemptCount >= 3) {
      const phone = await findVerifiedPhoneForIdentifier(identifier);
      if (!phone) redirect("/login?error=otp-unavailable");
      await startSmsOtp("login", phone, identifierHash);
    }

    redirect("/login?error=credentials");
  }

  const registered = await registerCurrentDevice(supabase, deviceToken);
  if (!registered) {
    await supabase.auth.signOut();
    redirect("/login?error=device-limit");
  }

  try {
    await clearLoginFailures(identifierHash);
  } catch {
    // Successful authentication remains valid; rate-limit state expires naturally.
  }

  redirect("/dashboard");
}

export async function verifyLoginOtpAction(formData: FormData): Promise<void> {
  const store = await cookies();
  const flow = store.get(COOKIE_PREFIX + "flow")?.value;
  const phone = store.get(COOKIE_PREFIX + "phone")?.value;
  const token = String(formData.get("token") ?? "").trim();
  const identifierHash = store.get(COOKIE_PREFIX + "identifier_hash")?.value;

  if (flow !== "login" || !phone || !/^\d{6}$/.test(token)) {
    redirect("/login?error=otp-expired");
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.verifyOtp({
    phone,
    token,
    type: "sms",
  });

  if (error) redirect("/login/verify-otp?error=otp-invalid");

  const registered = await registerCurrentDevice(supabase);
  if (!registered) {
    await supabase.auth.signOut();
    redirect("/login?error=device-limit");
  }

  if (identifierHash) {
    try {
      await clearLoginFailures(identifierHash);
    } catch {
      // Authentication is already verified; stale counters will age out.
    }
  }

  store.delete(COOKIE_PREFIX + "flow");
  store.delete(COOKIE_PREFIX + "phone");
  store.delete(COOKIE_PREFIX + "identifier_hash");
  redirect("/dashboard");
}

export async function startPasswordRecoveryAction(formData: FormData): Promise<void> {
  const phone = normalizePhoneNumber(String(formData.get("phone") ?? ""));
  if (!phone) redirect("/auth/recover?error=invalid-phone");

  await startSmsOtp("reset", phone);
}

export async function verifyRecoveryOtpAction(formData: FormData): Promise<void> {
  const store = await cookies();
  const flow = store.get(COOKIE_PREFIX + "flow")?.value;
  const phone = store.get(COOKIE_PREFIX + "phone")?.value;
  const token = String(formData.get("token") ?? "").trim();

  if (flow !== "reset" || !phone || !/^\d{6}$/.test(token)) {
    redirect("/auth/recover?error=otp-expired");
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.verifyOtp({
    phone,
    token,
    type: "sms",
  });

  if (error) redirect("/auth/recover/verify?error=otp-invalid");

  store.delete(COOKIE_PREFIX + "flow");
  store.delete(COOKIE_PREFIX + "phone");
  store.set("foodly_password_reset_verified", "1", COOKIE_OPTIONS);
  redirect("/auth/recover/new-password");
}

export async function setNewPasswordAction(formData: FormData): Promise<void> {
  const store = await cookies();
  const resetVerified = store.get("foodly_password_reset_verified")?.value === "1";
  const password = String(formData.get("password") ?? "");
  const confirmation = String(formData.get("password_confirmation") ?? "");

  if (!resetVerified) redirect("/auth/recover?error=otp-expired");
  if (!isStrongPassword(password) || password !== confirmation) {
    redirect("/auth/recover/new-password?error=weak-password");
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({ password });

  if (error) redirect("/auth/recover/new-password?error=update-failed");

  const registered = await registerCurrentDevice(supabase);
  if (!registered) {
    await supabase.auth.signOut();
    redirect("/login?error=device-limit");
  }

  store.delete("foodly_password_reset_verified");
  redirect("/dashboard");
}
