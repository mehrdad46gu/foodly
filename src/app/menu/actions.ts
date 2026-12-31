"use server";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { normalizePhoneNumber } from "@/lib/auth/phone";

export async function verifyReservationAccessAction(formData: FormData): Promise<void> {
  const slug = String(formData.get("slug") ?? "");
  const token = String(formData.get("token") ?? "");
  const rawPhone = String(formData.get("phone") ?? "").trim().replace(/[\s()-]/g, "");
  const phone = /^9\d{9}$/.test(rawPhone) ? "+98" + rawPhone : normalizePhoneNumber(rawPhone);
  if (!/^[a-z0-9](?:[a-z0-9-]{1,48}[a-z0-9])?$/.test(slug) || !/^[a-f0-9]{48}$/.test(token) || !phone) {
    redirect("/menu/" + slug + "/" + token + "?reservation=denied");
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("verify_table_reservation_access", {
    p_qr_token: token, p_phone_e164: phone,
  });
  if (error || data !== true) redirect("/menu/" + slug + "/" + token + "?reservation=denied");
  redirect("/menu/" + slug + "/" + token);
}
