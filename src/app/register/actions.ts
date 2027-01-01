"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { normalizePhoneNumber } from "@/lib/auth/phone";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const FLOW_COOKIE = "foodly_signup_flow";
const PHONE_COOKIE = "foodly_signup_phone";

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: 10 * 60,
};

export async function startRegistrationAction(formData: FormData): Promise<void> {
  if (process.env.FOODLY_SMS_OTP_ENABLED !== "true") {
    redirect("/register?error=otp-unavailable");
  }

  const phone = normalizePhoneNumber(String(formData.get("phone") ?? ""));
  if (!phone) redirect("/register?error=invalid-phone");

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithOtp({
    phone,
    options: {
      shouldCreateUser: true,
      data: { account_purpose: "restaurant_manager" },
    },
  });

  if (error) {
    redirect("/register?error=otp-send");
  }

  const store = await cookies();
  store.set(FLOW_COOKIE, "registration", cookieOptions);
  store.set(PHONE_COOKIE, phone, cookieOptions);
  redirect("/register/verify");
}
