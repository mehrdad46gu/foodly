import { createHmac, randomBytes } from "node:crypto";
import { headers, cookies } from "next/headers";
import type { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

type ServerSupabaseClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;

export const TRUSTED_DEVICE_COOKIE = "foodly_trusted_device";

const TRUSTED_DEVICE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: 60 * 60 * 24 * 365,
};

function getDeviceTokenSecret(): string {
  const secret = process.env.DEVICE_TOKEN_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("DEVICE_TOKEN_SECRET must contain at least 32 characters.");
  }
  return secret;
}

export function createDeviceToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashDeviceToken(token: string): string {
  return createHmac("sha256", getDeviceTokenSecret())
    .update(token, "utf8")
    .digest("hex");
}

export async function isTrustedDeviceForUser(
  userId: string,
  token: string,
): Promise<boolean> {
  const tokenHash = hashDeviceToken(token);
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("trusted_devices")
    .select("id")
    .eq("user_id", userId)
    .eq("token_hash", tokenHash)
    .is("revoked_at", null)
    .maybeSingle();

  return !error && Boolean(data?.id);
}

export function describeDevice(userAgent: string): string {
  const browser = /Edg\//.test(userAgent)
    ? "Edge"
    : /Chrome\//.test(userAgent)
      ? "Chrome"
      : /Firefox\//.test(userAgent)
        ? "Firefox"
        : /Safari\//.test(userAgent)
          ? "Safari"
          : "مرورگر";

  const platform = /Android/.test(userAgent)
    ? "Android"
    : /iPhone|iPad|iPod/.test(userAgent)
      ? "iOS"
      : /Windows/.test(userAgent)
        ? "Windows"
        : /Macintosh|Mac OS/.test(userAgent)
          ? "macOS"
          : /Linux/.test(userAgent)
            ? "Linux"
            : "دستگاه";

  return (platform + " · " + browser).slice(0, 100);
}

export async function registerCurrentDevice(
  supabase: ServerSupabaseClient,
  suppliedToken?: string,
): Promise<boolean> {
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  const userId = claims?.sub;
  const sessionId = claims?.session_id;

  if (
    claimsError ||
    typeof userId !== "string" ||
    typeof sessionId !== "string"
  ) {
    return false;
  }

  const cookieStore = await cookies();
  const existingCookieToken = cookieStore.get(TRUSTED_DEVICE_COOKIE)?.value;
  const token =
    suppliedToken ??
    (existingCookieToken &&
    (await isTrustedDeviceForUser(userId, existingCookieToken))
      ? existingCookieToken
      : createDeviceToken());

  let tokenHash: string;
  try {
    tokenHash = hashDeviceToken(token);
  } catch {
    return false;
  }

  const requestHeaders = await headers();
  const userAgent = (requestHeaders.get("user-agent") ?? "").slice(0, 512);
  const admin = createSupabaseAdminClient();

  const { data, error } = await admin.rpc("register_trusted_device_session", {
    p_user_id: userId,
    p_session_id: sessionId,
    p_token_hash: tokenHash,
    p_device_name: describeDevice(userAgent),
    p_user_agent: userAgent,
  });

  if (error) return false;

  const result = Array.isArray(data) ? data[0] : data;
  if (result?.registered !== true) return false;

  cookieStore.set(TRUSTED_DEVICE_COOKIE, token, TRUSTED_DEVICE_COOKIE_OPTIONS);
  return true;
}
