"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUserContext } from "@/lib/auth/context";

function englishDigits(value: string) {
  return value
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
}

function decimalValue(value: FormDataEntryValue | null) {
  const clean = englishDigits(String(value ?? ""))
    .replace(/[,\s٬]/g, "")
    .replace("٫", ".");
  if (!/^\d+(?:\.\d{1,3})?$/.test(clean)) return null;
  const parsed = Number(clean);
  return Number.isFinite(parsed) ? parsed : null;
}

function integerValue(value: FormDataEntryValue | null) {
  const clean = englishDigits(String(value ?? "")).replace(/[,\s٬]/g, "");
  if (!/^\d+$/.test(clean)) return null;
  const parsed = Number(clean);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

function fail(key: string): never {
  redirect("/dashboard/inventory?error=" + encodeURIComponent(key));
}

export async function createInventoryIngredientAction(formData: FormData) {
  const context = await getCurrentUserContext();
  if (!["manager", "cashier"].includes(context.membership.role)) redirect("/no-access");

  const name = String(formData.get("name") ?? "").trim();
  const unit = String(formData.get("unit") ?? "");
  const threshold = decimalValue(formData.get("reorder_threshold"));
  const openingQuantity = decimalValue(formData.get("opening_quantity"));
  const openingCost = integerValue(formData.get("opening_unit_cost_toman"));

  if (name.length < 2 || name.length > 100 ||
      !["g", "kg", "ml", "l", "piece"].includes(unit) ||
      threshold === null || openingQuantity === null || openingCost === null) {
    fail("ingredient");
  }

  const { error } = await context.supabase.rpc("create_inventory_ingredient", {
    p_name: name,
    p_unit: unit,
    p_reorder_threshold: threshold,
    p_opening_quantity: openingQuantity,
    p_opening_unit_cost_toman: openingCost,
  });

  if (error) fail(error.message.includes("ingredient_name_already_exists") ? "duplicate-ingredient" : "ingredient-save");
  revalidatePath("/dashboard/inventory");
  revalidatePath("/dashboard");
  redirect("/dashboard/inventory?success=ingredient");
}

export async function recordInventoryPurchaseAction(formData: FormData) {
  const context = await getCurrentUserContext();
  if (!["manager", "cashier"].includes(context.membership.role)) redirect("/no-access");

  const ingredientId = String(formData.get("ingredient_id") ?? "");
  const quantity = decimalValue(formData.get("quantity"));
  const totalCost = integerValue(formData.get("total_cost_toman"));
  const reason = String(formData.get("reason") ?? "").trim();

  if (!/^[0-9a-f-]{36}$/i.test(ingredientId) || quantity === null || quantity <= 0 ||
      totalCost === null || totalCost < 0 || reason.length > 300) fail("purchase");

  const { error } = await context.supabase.rpc("record_inventory_purchase", {
    p_ingredient_id: ingredientId,
    p_quantity: quantity,
    p_total_cost_toman: totalCost,
    p_reason: reason,
  });
  if (error) fail("purchase-save");

  revalidatePath("/dashboard/inventory");
  revalidatePath("/dashboard/reports");
  redirect("/dashboard/inventory?success=purchase");
}

export async function adjustInventoryStockAction(formData: FormData) {
  const context = await getCurrentUserContext();
  if (!["manager", "cashier"].includes(context.membership.role)) redirect("/no-access");

  const ingredientId = String(formData.get("ingredient_id") ?? "");
  const quantityChange = decimalValue(formData.get("quantity_change"));
  const direction = String(formData.get("direction") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();
  if (!/^[0-9a-f-]{36}$/i.test(ingredientId) || quantityChange === null ||
      quantityChange <= 0 || !["in", "out"].includes(direction) ||
      reason.length < 2 || reason.length > 300) fail("adjustment");

  const { error } = await context.supabase.rpc("adjust_inventory_stock", {
    p_ingredient_id: ingredientId,
    p_quantity_change: direction === "in" ? quantityChange : -quantityChange,
    p_reason: reason,
  });
  if (error) fail(error.message.includes("inventory_cannot_be_negative") ? "negative-stock" : "adjustment-save");

  revalidatePath("/dashboard/inventory");
  revalidatePath("/dashboard/reports");
  redirect("/dashboard/inventory?success=adjustment");
}

export async function saveMenuItemRecipeAction(formData: FormData) {
  const context = await getCurrentUserContext();
  if (!["manager", "cashier"].includes(context.membership.role)) redirect("/no-access");

  const menuItemId = String(formData.get("menu_item_id") ?? "");
  const ingredientId = String(formData.get("ingredient_id") ?? "");
  const quantity = decimalValue(formData.get("quantity_per_item"));
  if (!/^[0-9a-f-]{36}$/i.test(menuItemId) || !/^[0-9a-f-]{36}$/i.test(ingredientId) ||
      quantity === null || quantity <= 0) fail("recipe");

  const { error } = await context.supabase.rpc("save_menu_item_recipe", {
    p_menu_item_id: menuItemId,
    p_ingredient_id: ingredientId,
    p_quantity_per_item: quantity,
  });
  if (error) fail("recipe-save");

  revalidatePath("/dashboard/inventory");
  redirect("/dashboard/inventory?success=recipe");
}

export async function removeMenuItemRecipeAction(formData: FormData) {
  const context = await getCurrentUserContext();
  if (!["manager", "cashier"].includes(context.membership.role)) redirect("/no-access");
  const recipeId = String(formData.get("recipe_id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(recipeId)) fail("recipe");

  const { error } = await context.supabase.rpc("remove_menu_item_recipe", { p_recipe_id: recipeId });
  if (error) fail("recipe-remove");

  revalidatePath("/dashboard/inventory");
  redirect("/dashboard/inventory?success=recipe-removed");
}
