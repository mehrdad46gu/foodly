import Link from "next/link";
import { getCurrentUserContext } from "@/lib/auth/context";
import { updateBusinessHoursAction, updateRestaurantSettingsAction, saveSpecialHoursAction, deleteSpecialHoursAction } from "./actions";
export const dynamic = "force-dynamic";
const days = [{id:6,label:"شنبه"},{id:0,label:"یکشنبه"},{id:1,label:"دوشنبه"},{id:2,label:"سه‌شنبه"},{id:3,label:"چهارشنبه"},{id:4,label:"پنجشنبه"},{id:5,label:"جمعه"}];

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const context = await getCurrentUserContext();
  if (!["manager","cashier"].includes(context.membership.role)) return <div className="rounded-2xl bg-white p-8">این بخش برای نقش شما فعال نیست.</div>;
  const [{ data: settings }, { data: hours }, { data: specialHours }, params] = await Promise.all([
    context.supabase.from("restaurant_settings").select("*").eq("restaurant_id",context.restaurant.id).maybeSingle(),
    context.supabase.from("restaurant_business_hours").select("*").eq("restaurant_id",context.restaurant.id),
    context.supabase.from("restaurant_special_hours").select("*").eq("restaurant_id",context.restaurant.id).order("local_date"),
    searchParams,
  ]);
  const errors: Record<string,string> = { invalid:"برخی اطلاعات واردشده معتبر نیستند.",save:"ذخیره تنظیمات انجام نشد.",hours:"ساعت شروع و پایان را درست وارد کنید.", "hours-save":"ذخیره ساعات کاری انجام نشد.",image:"تصویر باید JPG، PNG یا WebP و حداکثر ۵ مگابایت باشد.","image-upload":"بارگذاری تصویر انجام نشد." };
  return <div className="space-y-7">
    <header><p className="text-[10px] font-black tracking-widest text-[#d66b37]">شخصی‌سازی منو</p><h1 className="mt-2 text-2xl font-black sm:text-3xl">ظاهر و ساعات کاری</h1><p className="mt-2 text-xs leading-7 text-[#899197]">قالب منو، اطلاعات عمومی و زمان فعالیت مجموعه را تنظیم کنید.</p></header>
    {params.error && <p role="alert" className="rounded-xl bg-[#fff1ea] p-3 text-xs text-[#a64c2a]">{errors[params.error] ?? "عملیات انجام نشد."}</p>}
    {params.success && <p role="status" className="rounded-xl bg-[#eff8f1] p-3 text-xs text-[#3d7650]">{params.success === "hours" ? "ساعات کاری ذخیره شد." : params.success === "special" ? "ساعت ویژه ذخیره شد." : "تنظیمات ذخیره شد."}</p>}
    <form action={updateRestaurantSettingsAction} className="space-y-6 rounded-[1.5rem] border border-[#ebe5dc] bg-white p-5 sm:p-7">
      <div><p className="text-[10px] font-bold text-[#d66b37]">اطلاعات عمومی</p><h2 className="mt-1 text-lg font-black">معرفی مجموعه</h2></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="mb-1.5 block text-xs font-bold">نام مجموعه</label><input disabled value={context.restaurant.name} className="min-h-11 w-full rounded-xl border border-[#eee8df] bg-[#f8f6f2] px-3 text-sm text-[#7d878d]" /></div>
        <div><label className="mb-1.5 block text-xs font-bold">شماره تماس عمومی</label><input name="contact_phone" defaultValue={settings?.contact_phone ?? ""} placeholder="شماره‌ای که مشتری می‌تواند ببیند" className="min-h-11 w-full rounded-xl border border-[#e8e1d8] px-3 text-sm" /></div>
        <div className="sm:col-span-2"><label className="mb-1.5 block text-xs font-bold">معرفی کوتاه</label><textarea name="public_description" rows={3} maxLength={500} defaultValue={settings?.public_description ?? ""} placeholder="چند جمله درباره کافه یا رستوران..." className="w-full rounded-xl border border-[#e8e1d8] p-3 text-sm" /></div>
        <div className="sm:col-span-2"><label className="mb-1.5 block text-xs font-bold">نشانی</label><input name="address" maxLength={300} defaultValue={settings?.address ?? ""} placeholder="نشانی مجموعه" className="min-h-11 w-full rounded-xl border border-[#e8e1d8] px-3 text-sm" /></div>
        <div className="sm:col-span-2"><label className="mb-1.5 block text-xs font-bold">نشانی نقشه (اختیاری)</label><input name="map_url" type="url" defaultValue={settings?.map_url ?? ""} placeholder="https://maps.google.com/..." dir="ltr" className="min-h-11 w-full rounded-xl border border-[#e8e1d8] px-3 text-left text-sm" /></div>
        <div><label className="mb-1.5 block text-xs font-bold">بارگذاری لوگو</label><input name="logo_file" type="file" accept="image/png,image/jpeg,image/webp" className="min-h-11 w-full rounded-xl border border-[#e8e1d8] p-2 text-[11px]" /><input name="logo_url" type="url" defaultValue={settings?.logo_url ?? ""} placeholder="یا نشانی تصویر https://..." dir="ltr" className="mt-2 min-h-10 w-full rounded-xl border border-[#e8e1d8] px-3 text-left text-xs" /></div>
        <div><label className="mb-1.5 block text-xs font-bold">بارگذاری تصویر کاور</label><input name="cover_file" type="file" accept="image/png,image/jpeg,image/webp" className="min-h-11 w-full rounded-xl border border-[#e8e1d8] p-2 text-[11px]" /><input name="cover_url" type="url" defaultValue={settings?.cover_url ?? ""} placeholder="یا نشانی تصویر https://..." dir="ltr" className="mt-2 min-h-10 w-full rounded-xl border border-[#e8e1d8] px-3 text-left text-xs" /></div>
      </div>
      <div className="border-t border-[#f0ece6] pt-5"><p className="text-[10px] font-bold text-[#d66b37]">قالب بصری</p><h2 className="mt-1 text-lg font-black">انتخاب ظاهر منو</h2><p className="mt-2 text-xs text-[#899197]">قالب‌ها آماده و ثابت هستند؛ تغییر قالب محتوای منو را تغییر نمی‌دهد.</p>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <label className="cursor-pointer rounded-2xl border border-[#f0c7ae] bg-[#fff8f2] p-3"><input type="radio" name="active_theme" value="sunrise" defaultChecked={(settings?.active_theme ?? "sunrise") === "sunrise"} className="accent-[#ef783d]" /><div className="mt-3 overflow-hidden rounded-xl bg-[#fffaf4] p-3"><div className="h-3 w-1/3 rounded-full bg-[#f0783c]" /><div className="mt-3 grid grid-cols-2 gap-2"><div className="h-14 rounded-lg bg-[#f7dfca]" /><div className="h-14 rounded-lg bg-[#f0e9dd]" /></div></div><p className="mt-3 text-xs font-black">طلوع نارنجی</p><p className="mt-1 text-[10px] text-[#92999e]">روشن، گرم و عمودی</p></label>
          <label className="cursor-pointer rounded-2xl border border-[#e2e4e9] bg-[#f6f7fa] p-3"><input type="radio" name="active_theme" value="midnight" defaultChecked={settings?.active_theme === "midnight"} className="accent-[#26334b]" /><div className="mt-3 overflow-hidden rounded-xl bg-[#202a3a] p-3"><div className="h-3 w-1/3 rounded-full bg-[#e6a56c]" /><div className="mt-3 grid grid-cols-2 gap-2"><div className="h-14 rounded-lg bg-[#3b465b]" /><div className="h-14 rounded-lg bg-[#4b5364]" /></div></div><p className="mt-3 text-xs font-black">نیمه‌شب</p><p className="mt-1 text-[10px] text-[#92999e]">سرمه‌ای، عمیق و افقی</p></label>
          <label className="cursor-pointer rounded-2xl border border-[#e4e4e0] bg-[#fafaf8] p-3"><input type="radio" name="active_theme" value="minimal" defaultChecked={settings?.active_theme === "minimal"} className="accent-[#606a70]" /><div className="mt-3 overflow-hidden rounded-xl bg-white p-3"><div className="h-3 w-1/3 rounded-full bg-[#77817c]" /><div className="mt-3 grid grid-cols-2 gap-2"><div className="h-14 rounded-lg bg-[#e8ebe6]" /><div className="h-14 rounded-lg bg-[#f1f1ed]" /></div></div><p className="mt-3 text-xs font-black">مینیمال</p><p className="mt-1 text-[10px] text-[#92999e]">ساده، خلوت و سفید</p></label>
        </div>
      </div>
      <div className="border-t border-[#f0ece6] pt-5"><label className="mb-1.5 block text-xs font-bold">ترتیب نمایش غذاها</label><select name="menu_sort_mode" defaultValue={settings?.menu_sort_mode ?? "manual"} className="min-h-11 w-full rounded-xl border border-[#e8e1d8] bg-white px-3 text-sm sm:max-w-sm"><option value="manual">ترتیب دستی</option><option value="alphabetical">ترتیب الفبایی</option><option value="popular">پرفروش‌ترین‌ها</option></select><p className="mt-2 text-[10px] text-[#92999e]">رتبه‌بندی پرفروش‌ها با ثبت سفارش‌های تحویل‌شده در مرحله سفارش‌ها به‌روز می‌شود.</p></div>
      <div className="grid gap-3 border-t border-[#f0ece6] pt-5 sm:grid-cols-2">
        <label className="flex items-center gap-3 rounded-xl bg-[#faf8f4] p-4 text-xs font-bold"><input type="checkbox" name="public_menu_enabled" defaultChecked={settings?.public_menu_enabled ?? true} className="size-4 accent-[#ef783d]" />نمایش منوی عمومی فعال باشد</label>
        <label className="flex items-center gap-3 rounded-xl bg-[#faf8f4] p-4 text-xs font-bold"><input type="checkbox" name="ordering_enabled" defaultChecked={settings?.ordering_enabled ?? true} className="size-4 accent-[#ef783d]" />ثبت سفارش فعال باشد</label>
        <div><label className="mb-1.5 block text-xs font-bold">زمان آزادشدن میز پس از تحویل (دقیقه)</label><input name="table_release_minutes" type="number" min={15} max={240} step={15} defaultValue={settings?.table_release_minutes ?? 60} className="min-h-11 w-full rounded-xl border border-[#e8e1d8] px-3 text-sm" /></div>
      </div>
      <button className="min-h-12 w-full rounded-xl bg-[#f0783c] text-sm font-black text-white hover:bg-[#df6b34]">ذخیره تنظیمات</button>
    </form>
    <section className="rounded-[1.5rem] border border-[#ebe5dc] bg-white p-5 sm:p-7">
      <div><p className="text-[10px] font-bold text-[#d66b37]">برنامه هفتگی</p><h2 className="mt-1 text-lg font-black">ساعات کاری</h2><p className="mt-2 text-xs leading-7 text-[#899197]">منطقه زمانی همه روزها تهران است. روز تعطیل را مشخص کنید یا ساعت شروع و پایان را وارد کنید.</p></div>
      <div className="mt-5 space-y-3">{days.map((day) => {
        const current = (hours ?? []).find((h) => h.weekday === day.id);
        return <form key={day.id} action={updateBusinessHoursAction} className="grid gap-3 rounded-xl bg-[#faf8f4] p-3 sm:grid-cols-[90px_1fr_1fr_1fr_auto] sm:items-center">
          <input type="hidden" name="weekday" value={day.id} /><span className="text-xs font-black">{day.label}</span>
          <label className="flex items-center gap-2 text-[11px] text-[#69757b]"><input type="checkbox" name="is_closed" defaultChecked={current?.is_closed ?? true} className="size-4 accent-[#ef783d]" />تعطیل</label>
          <div><label className="mb-1 block text-[10px] text-[#92999e]">شروع</label><input type="time" name="opens_at" defaultValue={current?.opens_at?.slice(0,5) ?? "09:00"} className="min-h-10 w-full rounded-lg border border-[#e8e1d8] bg-white px-2 text-xs" /></div>
          <div><label className="mb-1 block text-[10px] text-[#92999e]">پایان</label><input type="time" name="closes_at" defaultValue={current?.closes_at?.slice(0,5) ?? "23:00"} className="min-h-10 w-full rounded-lg border border-[#e8e1d8] bg-white px-2 text-xs" /></div>
          <button className="min-h-10 rounded-lg border border-[#e7d8ca] bg-white px-4 text-[11px] font-bold text-[#a85b34]">ذخیره</button>
        </form>;
      })}</div>
    </section>
    <section className="rounded-[1.5rem] border border-[#ebe5dc] bg-white p-5 sm:p-7">
      <div><p className="text-[10px] font-bold text-[#d66b37]">استثنای تقویمی</p><h2 className="mt-1 text-lg font-black">ساعات یک تاریخ خاص</h2><p className="mt-2 text-xs leading-7 text-[#899197]">این تنظیم فقط روی همان تاریخ اثر دارد و برنامه هفتگی را تغییر نمی‌دهد. دلیل تعطیلی فقط در پنل مدیر نمایش داده می‌شود.</p></div>
      <form action={saveSpecialHoursAction} className="mt-5 grid gap-3 sm:grid-cols-2">
        <div><label className="mb-1 block text-xs font-bold">تاریخ</label><input name="local_date" type="date" required className="min-h-11 w-full rounded-xl border border-[#e8e1d8] px-3 text-sm" /></div>
        <div><label className="mb-1 block text-xs font-bold">دلیل داخلی (اختیاری)</label><input name="internal_reason" maxLength={300} placeholder="مثلاً مراسم خصوصی" className="min-h-11 w-full rounded-xl border border-[#e8e1d8] px-3 text-sm" /></div>
        <label className="flex items-center gap-2 rounded-xl bg-[#faf8f4] p-3 text-xs font-bold"><input type="checkbox" name="is_closed" defaultChecked className="size-4 accent-[#ef783d]" />در این تاریخ تعطیل هستیم</label>
        <div className="grid grid-cols-2 gap-2"><div><label className="mb-1 block text-[10px]">شروع</label><input name="opens_at" type="time" defaultValue="09:00" className="min-h-10 w-full rounded-lg border border-[#e8e1d8] px-2 text-xs" /></div><div><label className="mb-1 block text-[10px]">پایان</label><input name="closes_at" type="time" defaultValue="23:00" className="min-h-10 w-full rounded-lg border border-[#e8e1d8] px-2 text-xs" /></div></div>
        <button className="min-h-11 rounded-xl bg-[#202a32] text-xs font-bold text-white sm:col-span-2">ثبت ساعت ویژه</button>
      </form>
      {(specialHours ?? []).length > 0 && <div className="mt-5 space-y-2 border-t border-[#f0ece6] pt-4">{specialHours!.map((special) => <div key={special.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#faf8f4] p-3"><div><p className="text-xs font-bold">{special.local_date}</p><p className="mt-1 text-[10px] text-[#899197]">{special.is_closed ? "تعطیل" : "از " + String(special.opens_at).slice(0,5) + " تا " + String(special.closes_at).slice(0,5)}{special.internal_reason ? " · " + special.internal_reason : ""}</p></div><form action={deleteSpecialHoursAction}><input type="hidden" name="special_id" value={special.id} /><button className="rounded-lg border border-[#ead8cb] px-3 py-2 text-[10px] font-bold text-[#a75c3b]">حذف استثنا</button></form></div>)}</div>}
    </section>
    <p className="text-[10px] leading-6 text-[#a0a4a4]">در این نسخه تصاویر JPG، PNG و WebP تا ۵ مگابایت در فضای ذخیره‌سازی عمومی Foodly بارگذاری می‌شوند. استثنای ساعت برای تاریخ خاص نیز از همین صفحه مدیریت می‌شود.</p>
  </div>;
}
