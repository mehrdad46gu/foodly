import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUserContext } from "@/lib/auth/context";
import { updateMenuItemAction, archiveMenuItemAction } from "../actions";
export const dynamic = "force-dynamic";

export default async function EditMenuItemPage({ params, searchParams }: { params: Promise<{ itemId: string }>; searchParams: Promise<{ error?: string }> }) {
  const context = await getCurrentUserContext();
  if (!["manager", "cashier"].includes(context.membership.role)) redirect("/no-access");
  const { itemId } = await params;
  const [{ data: item }, { data: categories }, { data: stations }, query] = await Promise.all([
    context.supabase.from("menu_items").select("*").eq("id", itemId).eq("restaurant_id", context.restaurant.id).is("deleted_at", null).maybeSingle(),
    context.supabase.from("menu_categories").select("id,name").eq("restaurant_id", context.restaurant.id).is("deleted_at", null).order("sort_order"),
    context.supabase.from("preparation_stations").select("id,name").eq("restaurant_id", context.restaurant.id).eq("is_active", true).order("name"),
    searchParams,
  ]);
  if (!item) notFound();
  return <div className="mx-auto max-w-3xl space-y-6">
    <Link href="/dashboard/menu" className="text-xs font-bold text-[#b7653b]">← بازگشت به منو</Link>
    <header><p className="text-[10px] font-bold text-[#d66b37]">ویرایش آیتم</p><h1 className="mt-2 text-2xl font-black">{item.name}</h1><p className="mt-2 text-xs text-[#899197]">تغییر قیمت و وضعیت موجودی از همین صفحه انجام می‌شود.</p></header>
    {query.error && <p role="alert" className="rounded-xl bg-[#fff1ea] p-3 text-xs text-[#a64c2a]">ذخیره تغییرات انجام نشد. اطلاعات را بررسی کنید.</p>}
    <form action={updateMenuItemAction} className="space-y-4 rounded-[1.5rem] border border-[#ebe5dc] bg-white p-5 sm:p-7">
      <input type="hidden" name="item_id" value={item.id} />
      <div><label className="mb-1.5 block text-xs font-bold">نام</label><input name="name" required minLength={2} maxLength={100} defaultValue={item.name} className="min-h-11 w-full rounded-xl border border-[#e8e1d8] px-3 text-sm" /></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="mb-1.5 block text-xs font-bold">دسته‌بندی</label><select name="category_id" defaultValue={item.category_id} className="min-h-11 w-full rounded-xl border border-[#e8e1d8] px-3 text-sm">{(categories ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
        <div><label className="mb-1.5 block text-xs font-bold">قیمت به تومان</label><input name="price_toman" inputMode="numeric" required defaultValue={String(item.price_toman)} className="min-h-11 w-full rounded-xl border border-[#e8e1d8] px-3 text-sm" /></div>
      </div>
      <div><label className="mb-1.5 block text-xs font-bold">ایستگاه آماده‌سازی</label><select name="station_id" defaultValue={item.station_id ?? ""} className="min-h-11 w-full rounded-xl border border-[#e8e1d8] px-3 text-sm"><option value="">تعیین نشده</option>{(stations ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
      <div><label className="mb-1.5 block text-xs font-bold">توضیحات</label><textarea name="description" rows={4} maxLength={1000} defaultValue={item.description} className="w-full rounded-xl border border-[#e8e1d8] p-3 text-sm" /></div>
      <div><label className="mb-1.5 block text-xs font-bold">تصویر غذا</label><input name="image_file" type="file" accept="image/png,image/jpeg,image/webp" className="min-h-11 w-full rounded-xl border border-[#e8e1d8] p-2 text-[11px]" /><input name="image_url" type="url" defaultValue={item.image_url ?? ""} placeholder="یا نشانی تصویر https://..." dir="ltr" className="mt-2 min-h-10 w-full rounded-xl border border-[#e8e1d8] px-3 text-left text-xs" /></div>
      <label className="flex items-center gap-3 rounded-xl bg-[#faf8f4] p-4 text-sm font-bold"><input type="checkbox" name="is_available" defaultChecked={item.is_available} className="size-4 accent-[#ef783d]" />این غذا در حال حاضر موجود است</label>
      <button className="min-h-12 w-full rounded-xl bg-[#f0783c] text-sm font-black text-white hover:bg-[#df6b34]">ذخیره تغییرات</button>
    </form>
    <form action={archiveMenuItemAction} className="rounded-[1.5rem] border border-[#f0d7c8] bg-[#fff9f5] p-5">
      <input type="hidden" name="item_id" value={item.id} /><p className="text-sm font-bold text-[#a64c2a]">بایگانی غذا</p><p className="mt-2 text-xs leading-6 text-[#946e5c]">غذا از منوی عمومی خارج می‌شود؛ حذف فیزیکی انجام نمی‌شود.</p>
      <button className="mt-4 rounded-xl border border-[#e8c9b8] px-4 py-2.5 text-xs font-bold text-[#a64c2a]">انتقال به بایگانی</button>
    </form>
  </div>;
}
