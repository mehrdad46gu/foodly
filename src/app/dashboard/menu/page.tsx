import Link from "next/link";
import { getCurrentUserContext } from "@/lib/auth/context";
import { createMenuCategoryAction, createMenuItemAction, reorderMenuCategoryAction } from "./actions";
export const dynamic = "force-dynamic";
const icons = [["utensils","غذای اصلی"],["coffee","نوشیدنی"],["pizza","پیتزا"],["salad","سالاد"],["cake","دسر"],["ice-cream","بستنی"],["soup","سوپ"],["sandwich","ساندویچ"]];
const money = (value: number) => new Intl.NumberFormat("fa-IR").format(value) + " تومان";

export default async function MenuManagementPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const context = await getCurrentUserContext();
  if (!["manager", "cashier"].includes(context.membership.role)) return <div className="rounded-2xl bg-white p-8">این بخش برای نقش شما فعال نیست.</div>;
  const [{ data: categories }, { data: items }, { data: stations }, params] = await Promise.all([
    context.supabase.from("menu_categories").select("id,name,icon_key,sort_order").eq("restaurant_id", context.restaurant.id).is("deleted_at", null).order("sort_order"),
    context.supabase.from("menu_items").select("id,category_id,name,description,price_toman,image_url,is_available,sort_order").eq("restaurant_id", context.restaurant.id).is("deleted_at", null).order("sort_order"),
    context.supabase.from("preparation_stations").select("id,name").eq("restaurant_id", context.restaurant.id).eq("is_active", true).order("name"),
    searchParams,
  ]);
  const errors: Record<string,string> = { category:"نام دسته‌بندی باید بین ۲ تا ۶۰ نویسه باشد.","category-save":"ذخیره دسته‌بندی انجام نشد. نام تکراری یا اطلاعات نامعتبر را بررسی کنید.",item:"اطلاعات غذا معتبر نیست. قیمت و نشانی تصویر را بررسی کنید.",image:"تصویر باید JPG، PNG یا WebP و حداکثر ۵ مگابایت باشد.","image-upload":"بارگذاری تصویر انجام نشد.","item-save":"ذخیره غذا انجام نشد. دسته‌بندی و ایستگاه را بررسی کنید.",archive:"بایگانی غذا انجام نشد.",reorder:"تغییر ترتیب دسته‌بندی انجام نشد." };
  const successes: Record<string,string> = { category:"دسته‌بندی اضافه شد.",item:"آیتم منو ثبت شد.",updated:"تغییرات غذا ذخیره شد.",archived:"غذا به بایگانی منتقل شد.",reordered:"ترتیب دسته‌بندی‌ها تغییر کرد." };
  return <div className="space-y-7">
    <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div><p className="text-[10px] font-black tracking-widest text-[#d66b37]">منوی رستوران</p><h1 className="mt-2 text-2xl font-black sm:text-3xl">غذاها و دسته‌بندی‌ها</h1><p className="mt-2 text-xs leading-7 text-[#899197]">یک منوی مشترک برای تمام قالب‌ها؛ هر تغییر پس از ذخیره در منوی عمومی اعمال می‌شود.</p></div>
      <Link href={"/menu/" + context.restaurant.slug} target="_blank" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#eaded2] bg-white px-4 text-xs font-bold text-[#9b5b39] hover:bg-[#fff8f2]">پیش‌نمایش منوی عمومی ↗</Link>
    </header>
    {params.error && <p role="alert" className="rounded-xl border border-[#f1d0c0] bg-[#fff4ee] px-4 py-3 text-xs text-[#a64c2a]">{errors[params.error] ?? "عملیات انجام نشد."}</p>}
    {params.success && <p role="status" className="rounded-xl border border-[#cfe6d5] bg-[#f0f8f1] px-4 py-3 text-xs text-[#3d7650]">{successes[params.success] ?? "تغییرات ذخیره شد."}</p>}
    <section className="grid gap-5 xl:grid-cols-[0.8fr_1.2fr]">
      <div className="rounded-[1.5rem] border border-[#ebe5dc] bg-white p-5 sm:p-6">
        <div className="mb-5 flex items-center justify-between"><div><p className="text-[10px] font-bold text-[#d66b37]">ساختار منو</p><h2 className="mt-1 text-lg font-black">دسته‌بندی‌ها</h2></div><span className="rounded-full bg-[#fff0e6] px-3 py-1.5 text-xs font-bold text-[#c56636]">{(categories ?? []).length} دسته</span></div>
        {(categories ?? []).length ? <div className="space-y-2">{categories!.map((category,index) => <div key={category.id} className="flex items-center gap-3 rounded-xl bg-[#faf8f4] px-3 py-3"><span className="grid size-9 place-items-center rounded-xl bg-white text-sm text-[#c66a3c] shadow-sm">{String(index+1).padStart(2,"0")}</span><span className="min-w-0 flex-1 truncate text-sm font-bold">{category.name}</span><span className="text-[10px] text-[#a0a5a6]">{(items ?? []).filter((item) => item.category_id === category.id).length} آیتم</span>
              <div className="flex gap-1"><form action={reorderMenuCategoryAction}><input type="hidden" name="category_id" value={category.id}/><input type="hidden" name="direction" value="-1"/><button aria-label="انتقال دسته به بالا" className="grid size-8 place-items-center rounded-lg border border-[#eee6dd] text-xs">↑</button></form><form action={reorderMenuCategoryAction}><input type="hidden" name="category_id" value={category.id}/><input type="hidden" name="direction" value="1"/><button aria-label="انتقال دسته به پایین" className="grid size-8 place-items-center rounded-lg border border-[#eee6dd] text-xs">↓</button></form></div></div>)}</div> : <div className="rounded-xl border border-dashed border-[#e7ddd2] px-4 py-7 text-center"><p className="text-sm font-bold">هنوز دسته‌ای ندارید</p><p className="mt-2 text-xs text-[#92999e]">از فرم زیر اولین دسته را بسازید.</p></div>}
        <form action={createMenuCategoryAction} className="mt-5 space-y-3 border-t border-[#f0ece6] pt-5">
          <label className="block text-xs font-bold">نام دسته‌بندی</label><input name="name" required minLength={2} maxLength={60} placeholder="مثلاً قهوه‌های گرم" className="min-h-11 w-full rounded-xl border border-[#e8e1d8] bg-[#fffdfa] px-3 text-sm outline-none focus:border-[#ed9a6d]" />
          <label className="block text-xs font-bold">نماد دسته</label><select name="icon_key" className="min-h-11 w-full rounded-xl border border-[#e8e1d8] bg-[#fffdfa] px-3 text-sm">{icons.map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select>
          <button className="min-h-11 w-full rounded-xl bg-[#202a32] text-xs font-bold text-white transition hover:bg-[#34434d]">افزودن دسته‌بندی</button>
        </form>
      </div>
      <div className="rounded-[1.5rem] border border-[#ebe5dc] bg-white p-5 sm:p-6">
        <div className="mb-5"><p className="text-[10px] font-bold text-[#d66b37]">افزودن محصول</p><h2 className="mt-1 text-lg font-black">ثبت غذای جدید</h2><p className="mt-2 text-xs text-[#899197]">قیمت به تومان وارد می‌شود. توضیحات غذا برای مشتری نمایش داده می‌شود.</p></div>
        {(categories ?? []).length ? <form action={createMenuItemAction} className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2"><label className="mb-1.5 block text-xs font-bold">نام غذا یا نوشیدنی</label><input name="name" required minLength={2} maxLength={100} placeholder="مثلاً لاته کاراملی" className="min-h-11 w-full rounded-xl border border-[#e8e1d8] bg-[#fffdfa] px-3 text-sm outline-none focus:border-[#ed9a6d]" /></div>
          <div><label className="mb-1.5 block text-xs font-bold">دسته‌بندی</label><select name="category_id" required className="min-h-11 w-full rounded-xl border border-[#e8e1d8] bg-[#fffdfa] px-3 text-sm">{categories!.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
          <div><label className="mb-1.5 block text-xs font-bold">قیمت (تومان)</label><input name="price_toman" required inputMode="numeric" placeholder="مثلاً ۱۲۰۰۰۰" className="min-h-11 w-full rounded-xl border border-[#e8e1d8] bg-[#fffdfa] px-3 text-sm outline-none focus:border-[#ed9a6d]" /></div>
          <div className="sm:col-span-2"><label className="mb-1.5 block text-xs font-bold">ایستگاه آماده‌سازی</label><select name="station_id" className="min-h-11 w-full rounded-xl border border-[#e8e1d8] bg-[#fffdfa] px-3 text-sm"><option value="">تعیین نشده</option>{(stations ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
          <div className="sm:col-span-2"><label className="mb-1.5 block text-xs font-bold">توضیحات</label><textarea name="description" rows={3} maxLength={1000} placeholder="مواد تشکیل‌دهنده یا توضیح کوتاه غذا..." className="w-full rounded-xl border border-[#e8e1d8] bg-[#fffdfa] p-3 text-sm outline-none focus:border-[#ed9a6d]" /></div>
          <div className="sm:col-span-2"><label className="mb-1.5 block text-xs font-bold">تصویر غذا (اختیاری)</label><input name="image_file" type="file" accept="image/png,image/jpeg,image/webp" className="min-h-11 w-full rounded-xl border border-[#e8e1d8] bg-[#fffdfa] p-2 text-[11px]" /><input name="image_url" type="url" placeholder="یا نشانی تصویر https://..." className="mt-2 min-h-10 w-full rounded-xl border border-[#e8e1d8] px-3 text-left text-xs" dir="ltr" /></div>
          <button className="min-h-12 rounded-xl bg-[#f0783c] text-sm font-black text-white transition hover:bg-[#df6b34] sm:col-span-2">ثبت در منو</button>
        </form> : <div className="rounded-xl bg-[#fff7f0] p-5 text-xs leading-7 text-[#956448]">ابتدا حداقل یک دسته‌بندی بسازید تا بتوانید غذا ثبت کنید.</div>}
      </div>
    </section>
    <section className="rounded-[1.5rem] border border-[#ebe5dc] bg-white p-5 sm:p-6">
      <div className="mb-5 flex items-center justify-between"><div><p className="text-[10px] font-bold text-[#d66b37]">محتوای قابل انتشار</p><h2 className="mt-1 text-lg font-black">آیتم‌های منو</h2></div><span className="text-xs text-[#92999e]">{(items ?? []).length} آیتم</span></div>
      {(categories ?? []).length ? categories!.map((category) => {
        const grouped = (items ?? []).filter((item) => item.category_id === category.id).sort((a,b) => Number(a.is_available) - Number(b.is_available) || a.sort_order - b.sort_order);
        if (!grouped.length) return null;
        return <div key={category.id} className="mb-6 last:mb-0"><h3 className="mb-3 border-b border-[#f0ece6] pb-2 text-sm font-black">{category.name}</h3><div className="grid gap-2 lg:grid-cols-2">{grouped.map((item) => <Link key={item.id} href={"/dashboard/menu/" + item.id} className="flex items-center gap-3 rounded-xl border border-[#f0ece6] p-3 transition hover:border-[#edc2a8] hover:bg-[#fffaf6]">
          <div className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#f5eee5] text-lg text-[#bd7047]">{item.image_url ? <img src={item.image_url} alt="" className="size-full object-cover" /> : "✳"}</div>
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{item.name}</p><p className="mt-1 truncate text-[11px] text-[#92999e]">{item.description || "بدون توضیحات"}</p></div>
          <div className="text-left"><p className="whitespace-nowrap text-xs font-black">{money(Number(item.price_toman))}</p><p className={"mt-1 text-[10px] " + (item.is_available ? "text-[#54845f]" : "text-[#b46a4b]")}>{item.is_available ? "قابل سفارش" : "ناموجود"}</p></div>
        </Link>)}</div></div>;
      }) : <p className="rounded-xl bg-[#faf8f4] p-5 text-xs text-[#899197]">با ایجاد دسته‌بندی، می‌توانید فهرست غذاها را بسازید.</p>}
    </section>
    <p className="text-[10px] leading-6 text-[#a0a4a4]">برای تغییر موجودی یا ویرایش قیمت، وارد صفحه همان غذا شوید. حذف غذا به‌صورت بایگانی انجام می‌شود تا سوابق آینده قابل نگهداری باشند.</p>
  </div>;
}
