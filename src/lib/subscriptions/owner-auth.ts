import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const OWNER_COOKIE = "foodly_owner_session";
const SESSION_SECONDS = 8 * 60 * 60;

function requiredSecret(name: string): string {
  const value = process.env[name]?.trim();
  if (!value || value.length < 32) {
    throw new Error(`${name} must be configured with at least 32 characters.`);
  }
  return value;
}

function signature(value: string): Buffer {
  return createHmac("sha256", requiredSecret("FOODLY_OWNER_SESSION_SECRET"))
    .update(value, "utf8")
    .digest();
}

export async function verifyFoodlyOwnerPassword(password: string): Promise<boolean> {
  const encoded = process.env.FOODLY_OWNER_PASSWORD_HASH?.trim();
  if (!encoded || password.length < 1 || password.length > 256) return false;

  const [algorithm, salt, expected] = encoded.split(":");
  if (algorithm !== "scrypt" || !salt || !expected) return false;

  let saltBytes: Buffer;
  let expectedBytes: Buffer;
  try {
    saltBytes = Buffer.from(salt, "base64url");
    expectedBytes = Buffer.from(expected, "base64url");
  } catch {
    return false;
  }
  if (saltBytes.length < 16 || expectedBytes.length !== 64) return false;

  const { scrypt } = await import("node:crypto");
  const actual = await new Promise<Buffer>((resolve, reject) => {
    scrypt(password, saltBytes, 64, (error, key) => {
      if (error) reject(error);
      else resolve(key as Buffer);
    });
  });

  return timingSafeEqual(actual, expectedBytes);
}

export async function createFoodlyOwnerSession(): Promise<void> {
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
  const payload = Buffer.from(String(expiresAt), "utf8").toString("base64url");
  const token = `${payload}.${signature(payload).toString("base64url")}`;
  const store = await cookies();

  store.set(OWNER_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_SECONDS,
  });
}

export async function hasFoodlyOwnerSession(): Promise<boolean> {
  const token = (await cookies()).get(OWNER_COOKIE)?.value;
  if (!token) return false;

  const [payload, suppliedSignature, extra] = token.split(".");
  if (!payload || !suppliedSignature || extra) return false;

  let actualSignature: Buffer;
  try {
    actualSignature = Buffer.from(suppliedSignature, "base64url");
  } catch {
    return false;
  }
  let expectedSignature: Buffer;
  try {
    expectedSignature = signature(payload);
  } catch {
    return false;
  }
  if (
    actualSignature.length !== expectedSignature.length ||
    !timingSafeEqual(actualSignature, expectedSignature)
  ) return false;

  let expiresAt: number;
  try {
    expiresAt = Number(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return false;
  }
  return Number.isSafeInteger(expiresAt) && expiresAt > Math.floor(Date.now() / 1000);
}

export async function clearFoodlyOwnerSession(): Promise<void> {
  (await cookies()).delete(OWNER_COOKIE);
}
