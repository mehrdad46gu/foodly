"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUserContext } from "@/lib/auth/context";

function englishDigits(value: string) {
  return value
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
}

export async function recordRestaurantExpenseAction(formData: FormData) {
  const context = await getCurrentUserContext();
  if (context.membership.role !== "manager") redirect("/no-access");

  const expenseDate = String(formData.get("expense_date") ?? "");
  const category = String(formData.get("category") ?? "");
  const description = String(formData.get("description") ?? "").trim();
  const amountRaw = englishDigits(String(formData.get("amount_toman") ?? "")).replace(/[,\s٬]/g, "");
  const amount = Number(amountRaw);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(expenseDate) ||
      !["rent", "utilities", "payroll", "supplies", "maintenance", "marketing", "other"].includes(category) ||
      description.length < 2 || description.length > 300 ||
      !Number.isSafeInteger(amount) || amount < 1 || amount > 1000000000000) {
    redirect("/dashboard/reports?error=expense");
  }

  const { error } = await context.supabase.rpc("record_restaurant_expense", {
    p_expense_date: expenseDate,
    p_category: category,
    p_description: description,
    p_amount_toman: amount,
  });

  if (error) redirect("/dashboard/reports?error=expense-save");
  revalidatePath("/dashboard/reports");
  redirect("/dashboard/reports?success=expense");
}
