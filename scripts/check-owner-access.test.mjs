import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const page = await readFile(new URL("../src/app/owner-access/[accessKey]/page.tsx", import.meta.url), "utf8");
const guard = await readFile(new URL("../src/lib/subscriptions/owner.ts", import.meta.url), "utf8");
const auth = await readFile(new URL("../src/lib/subscriptions/owner-auth.ts", import.meta.url), "utf8");

test("owner entry is controlled by a private server-side slug and password", () => {
  assert.match(page, /FOODLY_OWNER_LOGIN_SLUG/);
  assert.match(page, /verifyFoodlyOwnerPassword/);
  assert.match(page, /notFound\(\)/);
  assert.doesNotMatch(page, /name="phone"|name="email"|type="tel"|signInWithOtp|verifyOtp/i);
});

test("owner dashboard requires a signed owner session and configured owner identity", () => {
  assert.match(guard, /hasFoodlyOwnerSession/);
  assert.match(guard, /FOODLY_OWNER_USER_ID/);\n  assert.doesNotMatch(guard, /phone_verified_at|phone_e164/);
  assert.match(auth, /httpOnly: true/);
  assert.match(auth, /sameSite: "strict"/);
  assert.match(auth, /timingSafeEqual/);
});
