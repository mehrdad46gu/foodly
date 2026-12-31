"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUserContext } from "@/lib/auth/context";

export async function updateStationItemAction(formData: FormData) {
  const itemId = String(formData.get("itemId") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(itemId) || !["preparing", "ready"].includes(status)) {
    redirect("/dashboard/station?error=invalid");
  }
  const { supabase } = await getCurrentUserContext();
  const { error } = await supabase.rpc("update_station_order_item", {
    p_order_item_id: itemId,
    p_new_status: status,
  });
  if (error) redirect("/dashboard/station?error=update");
  revalidatePath("/dashboard/station");
  revalidatePath("/dashboard/orders");
  redirect("/dashboard/station");
}
