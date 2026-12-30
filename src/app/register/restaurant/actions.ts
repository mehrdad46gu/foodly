"use server";

import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireVerifiedAccount } from "@/lib/subscriptions/session";

const GRANT_COOKIE = "foodly_registration_grant";

export async function completeRestaurantRegistrationAction(formData: FormData): Promise<void> {
  const restaurantName = String(formData.get("restaurant_name") ?? "").trim();
  const slug = String(formData.get("slug") ?? "").trim().toLowerCase();
  const managerName = String(formData.get("manager_name") ?? "").trim();

  if (restaurantName.length < 2 || restaurantName.length > 100) {
    redirect("/register/restaurant?error=restaurant-name");
  }
  if (!/^[a-z0-9](?:[a-z0-9-]{1,48}[a-z0-9])?$/.test(slug)) {
    redirect("/register/restaurant?error=slug");
  }
  if (managerName.length < 2 || managerName.length > 80) {
    redirect("/register/restaurant?error=manager-name");
  }

  const { admin, userId } = await requireVerifiedAccount();
  const store = await cookies();
  const rawGrant = store.get(GRANT_COOKIE)?.value ?? "";
  const separator = rawGrant.indexOf(".");
  if (separator <= 0 || separator === rawGrant.length - 1) {
    redirect("/subscribe?error=registration-grant-missing");
  }

  const paymentId = rawGrant.slice(0, separator);
  const token = rawGrant.slice(separator + 1);
  if (!/^[0-9a-f-]{36}$/i.test(paymentId) || !/^[A-Za-z0-9_-]{32,64}$/.test(token)) {
    redirect("/subscribe?error=registration-grant-missing");
  }

  const tokenHash = createHash("sha256").update(token, "utf8").digest("hex");
  const { data: restaurantId, error } = await admin.rpc(
    "complete_paid_restaurant_registration",
    {
      p_owner_user_id: userId,
      p_payment_id: paymentId,
      p_registration_token_hash: tokenHash,
      p_restaurant_name: restaurantName,
      p_restaurant_slug: slug,
      p_manager_name: managerName,
    },
  );

  if (error || typeof restaurantId !== "string") {
    const message = error?.message ?? "";
    if (message.includes("restaurants_slug_key") || message.includes("duplicate key")) {
      redirect("/register/restaurant?error=slug-taken");
    }
    if (message.includes("registration_grant_invalid_or_expired")) {
      redirect("/subscribe?error=registration-grant-expired");
    }
    if (message.includes("account_already_has_restaurant")) {
      redirect("/dashboard");
    }
    redirect("/register/restaurant?error=registration-failed");
  }

  store.delete(GRANT_COOKIE);
  redirect("/dashboard");
}
