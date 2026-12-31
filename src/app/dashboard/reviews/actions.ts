"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUserContext } from "@/lib/auth/context";

export async function respondToFoodReviewAction(formData: FormData) {
  const context = await getCurrentUserContext();
  if (context.membership.role !== "manager") redirect("/no-access");

  const reviewId = String(formData.get("review_id") ?? "");
  const responseText = String(formData.get("response_text") ?? "").trim();

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(reviewId) ||
      responseText.length < 2 || responseText.length > 1000) {
    redirect("/dashboard/reviews?error=invalid");
  }

  const { error } = await context.supabase.rpc("respond_to_customer_food_review", {
    p_review_id: reviewId,
    p_response_text: responseText,
  });

  if (error) {
    redirect("/dashboard/reviews?error=" +
      (error.message.includes("already_answered") ? "answered" :
        error.message.includes("not_found") ? "missing" : "save"));
  }

  revalidatePath("/dashboard/reviews");
  revalidatePath("/menu/" + context.restaurant.slug);
  redirect("/dashboard/reviews?success=responded");
}
