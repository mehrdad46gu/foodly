"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isStrongPassword } from "@/lib/auth/phone";
import { registerCurrentDevice } from "@/lib/auth/device";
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

export async function verifyRegistrationAction(formData: FormData): Promise<void> {
  const store = await cookies();
  const flow = store.get(FLOW_COOKIE)?.value;
  const phone = store.get(PHONE_COOKIE)?.value;
  const token = String(formData.get("token") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirm_password") ?? "");

  if (flow !== "registration" || !phone || !/^\d{6}$/.test(token)) {
    redirect("/register?error=otp-expired");
  }
  if (!isStrongPassword(password) || password !== confirmPassword) {
    redirect("/register/verify?error=password");
  }

  const supabase = await createSupabaseServerClient();
  const { error: verifyError } = await supabase.auth.verifyOtp({
    phone,
    token,
    type: "sms",
  });
  if (verifyError) redirect("/register/verify?error=otp-invalid");

  const { error: passwordError } = await supabase.auth.updateUser({ password });
  if (passwordError) {
    await supabase.auth.signOut();
    redirect("/register/verify?error=password");
  }

  const registered = await registerCurrentDevice(supabase);
  if (!registered) {
    await supabase.auth.signOut();
    redirect("/register/verify?error=device-limit");
  }

  store.delete(FLOW_COOKIE);
  store.delete(PHONE_COOKIE);
  redirect("/subscribe");
}
