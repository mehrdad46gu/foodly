import { getCurrentUserContext } from "@/lib/auth/context";
import { PrintQrButton } from "@/components/tables/print-qr-button";
import { TableOccupancyAutoRefresh } from "@/components/tables/occupancy-auto-refresh";
import { createDiningTableAction, setDiningTableActiveAction, reassignTableQrAction, createTableReservationAction, cancelTableReservationAction, extendTableReservationAction } from "./actions";
export const dynamic = "force-dynamic";
const dateTime = (value: string) => new Intl.DateTimeFormat("fa-IR", { timeZone: "Asia/Tehran", dateStyle: "short", timeStyle: "short" }).format(new Date(value));
const localDate = (value: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tehran" }).format(new Date(value));
const localTime = (value: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Tehran", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(value));
type TableOccupancyRow = { table_id: string; occupancy_status: string; active_orders_count: number; release_at: string | null; reservation_active: boolean; reservation_arrived: boolean };

export default async function TablesPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const context = await getCurrentUserContext();
  if (!["manager","cashier"].includes(context.membership.role)) return <div className="rounded-2xl bg-white p-8">این بخش برای نقش شما فعال نیست.</div>;
  const [{ data: tables }, { data: qrCodes }, { data: reservations }, { data: occupancyRows }, params] = await Promise.all([
    context.supabase.from("dining_tables").select("id,label,is_active,sort_order,created_at").eq("restaurant_id",context.restaurant.id).is("deleted_at",null).order("sort_order"),
    context.supabase.from("table_qr_codes").select("id,table_id,token,is_active,transferred_at").eq("restaurant_id",context.restaurant.id).eq("is_active",true),
    context.supabase.from("table_reservations").select("id,table_id,customer_name,phone_e164,starts_at,ends_at,notes,status,arrived_at").eq("restaurant_id",context.restaurant.id).eq("status","active").gt("ends_at",new Date().toISOString()).order("starts_at"),
    context.supabase.rpc("list_dining_table_occupancy"),
    searchParams,
  ]);
  const errors: Record<string,string> = { label:"نام میز باید حداکثر ۴۰ نویسه باشد.",create:"ساخت میز انجام نشد. احتمالاً نام تکراری است.",update:"تغییر وضعیت میز انجام نشد.",reassign:"انتقال QR انجام نشد. مقصد را بررسی کنید.",reservation:"اطلاعات رزرو معتبر نیست یا زمان آن مجاز نیست.",conflict:"زمان انتخابی با رزرو دیگری تداخل دارد یا از محدودیت زمانی خارج است." };
  const successes: Record<string,string> = { created:"میز و QR اختصاصی آن ساخته شد.",updated:"وضعیت میز و QRهای وابسته به‌روزرسانی شد.",reassigned:"QR به میز جدید منتقل شد.",reservation:"رزرو ثبت شد.",cancelled:"رزرو لغو شد.",extended:"زمان پایان رزرو تغییر کرد." };
  const origin = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/,"");
  const qrFor = (id: string) => (qrCodes ?? []).find((q) => q.table_id === id);
  const occupancy = Array.isArray(occupancyRows) ? occupancyRows as TableOccupancyRow[] : [];
  const occupancyFor = (id: string) => occupancy.find((row: TableOccupancyRow) => row.table_id === id);
  const occupancyLabels: Record<string, string> = {
    occupied: "اشغال",
    reserved: "رزرو شده",
    cooling: "در انتظار آزادسازی",
    available: "آزاد",
  };
  const occupancyColors: Record<string, string> = {
    occupied: "bg-[#fff0e6] text-[#a75c35]",
    reserved: "bg-[#f1effb] text-[#695c9b]",
    cooling: "bg-[#fff8e6] text-[#92722f]",
    available: "bg-[#edf7ef] text-[#4b8057]",
  };
  const isManager = context.membership.role === "manager";
  return <div className="space-y-7">
    <TableOccupancyAutoRefresh />
    <header className="no-print flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-[10px] font-black tracking-widest text-[#d66b37]">فضای سالن</p><h1 className="mt-2 text-2xl font-black sm:text-3xl">میزها و کدهای QR</h1><p className="mt-2 text-xs leading-7 text-[#899197]">هر میز شناسه و QR مستقل دارد. غیرفعال‌سازی میز، QR آن را هم از دسترس خارج می‌کند.</p></div><PrintQrButton /></header>
    {params.error && <p role="alert" className="rounded-xl bg-[#fff1ea] p-3 text-xs text-[#a64c2a]">{errors[params.error] ?? "عملیات انجام نشد."}</p>}
    {params.success && <p role="status" className="rounded-xl bg-[#eff8f1] p-3 text-xs text-[#3d7650]">{successes[params.success] ?? "عملیات موفق بود."}</p>}
    <section className="no-print rounded-[1.5rem] border border-[#ebe5dc] bg-white p-5 sm:p-6">
      <div className="mb-4"><p className="text-[10px] font-bold text-[#d66b37]">افزودن میز</p><h2 className="mt-1 text-lg font-black">ساخت میز جدید</h2></div>
      <form action={createDiningTableAction} className="flex flex-col gap-3 sm:flex-row"><input name="label" required maxLength={40} placeholder="مثلاً میز ۱۲ یا تراس A" className="min-h-12 flex-1 rounded-xl border border-[#e8e1d8] bg-[#fffdfa] px-4 text-sm outline-none focus:border-[#ed9a6d]" /><button className="min-h-12 rounded-xl bg-[#f0783c] px-6 text-sm font-black text-white hover:bg-[#df6b34]">ساخت میز و QR</button></form>
    </section>
    <section className="qr-print-area grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {(tables ?? []).map((table) => {
        const qr = qrFor(table.id);
        const publicUrl = qr ? origin + "/menu/" + context.restaurant.slug + "/" + qr.token : "";
        const qrImage = publicUrl ? "https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=10&data=" + encodeURIComponent(publicUrl) : "";
        const tableReservations = (reservations ?? []).filter((r) => r.table_id === table.id);
        return <article key={table.id} className="qr-card overflow-hidden rounded-[1.5rem] border border-[#ebe5dc] bg-white">
          <div className="flex items-start justify-between gap-3 border-b border-[#f0ece6] p-4"><div><p className="text-[10px] text-[#92999e]">میز</p><h2 className="mt-1 text-lg font-black">{table.label}</h2></div><div className="flex flex-col items-end gap-1.5"><span className={"rounded-full px-3 py-1.5 text-[10px] font-bold " + (table.is_active ? "bg-[#edf7ef] text-[#4b8057]" : "bg-[#f4eeee] text-[#9b6464]")}>{table.is_active ? "فعال" : "غیرفعال"}</span>{occupancyFor(table.id) && <span className={"rounded-full px-3 py-1.5 text-[10px] font-bold " + (occupancyColors[occupancyFor(table.id).occupancy_status] ?? "bg-[#f2f2f2] text-[#666]")}>{occupancyLabels[occupancyFor(table.id).occupancy_status] ?? "نامشخص"}</span>}</div></div>
          <div className="grid grid-cols-[1fr_116px] gap-3 p-4"><div className="min-w-0"><p className="text-xs font-bold">کد اختصاصی میز</p><p className="mt-2 break-all text-[10px] leading-5 text-[#8c9599]">{publicUrl || "QR فعال موجود نیست"}</p>{publicUrl && <a href={publicUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex text-[10px] font-bold text-[#c46a3c]">بازکردن منوی میز ↗</a>}<p className="mt-3 text-[10px] text-[#9aa0a2]">{tableReservations.length} رزرو فعال</p>{occupancyFor(table.id) && <><p className="mt-2 text-[10px] text-[#7f898f]">{new Intl.NumberFormat("fa-IR").format(occupancyFor(table.id).active_orders_count)} سفارش فعال</p>{occupancyFor(table.id).occupancy_status === "cooling" && occupancyFor(table.id).release_at && <p className="mt-1 text-[10px] font-bold text-[#92722f]">آزادسازی خودکار: {dateTime(occupancyFor(table.id).release_at)}</p>}</>}</div>
            {qrImage && table.is_active ? <a href={qrImage} target="_blank" rel="noreferrer" className="rounded-xl bg-white p-1"><img src={qrImage} alt={"QR " + table.label} width="112" height="112" className="size-28 rounded-lg" /></a> : <div className="grid size-28 place-items-center rounded-xl bg-[#f5f2ed] text-[10px] text-[#9aa0a2]">QR غیرفعال</div>}
          </div>
          <div className="no-print grid grid-cols-2 gap-2 border-t border-[#f0ece6] p-3"><form action={setDiningTableActiveAction}><input type="hidden" name="table_id" value={table.id} /><input type="hidden" name="active" value={String(!table.is_active)} /><button className="min-h-10 w-full rounded-lg bg-[#f7f5f0] text-[11px] font-bold text-[#606c73]">{table.is_active ? "غیرفعال‌کردن" : "فعال‌کردن"}</button></form>
            {isManager && qr && <form action={reassignTableQrAction} className="flex gap-1"><input type="hidden" name="qr_id" value={qr.id} /><select name="table_id" defaultValue="" aria-label="انتقال QR به میز" required className="min-w-0 flex-1 rounded-lg border border-[#eee6dd] px-1 text-[10px]"><option value="" disabled>انتقال به...</option>{(tables ?? []).filter((t) => t.id !== table.id && t.is_active).map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select><button className="rounded-lg border border-[#eee6dd] px-2 text-[10px] font-bold">انتقال</button></form>}
          </div>
          {isManager && table.is_active && <div className="no-print border-t border-[#f0ece6] p-4">
            <details><summary className="cursor-pointer text-xs font-black text-[#b7653b]">ثبت رزرو برای این میز</summary>
              <form action={createTableReservationAction} className="mt-4 space-y-3">
                <input type="hidden" name="table_id" value={table.id} />
                <div><label className="mb-1 block text-[10px] font-bold">نام مشتری</label><input name="customer_name" required minLength={2} maxLength={80} className="min-h-10 w-full rounded-lg border border-[#e8e1d8] px-3 text-xs" /></div>
                <div><label className="mb-1 block text-[10px] font-bold">شماره همراه</label><input name="phone" required inputMode="tel" placeholder="0912... یا 912..." className="min-h-10 w-full rounded-lg border border-[#e8e1d8] px-3 text-xs" /></div>
                <div className="grid grid-cols-3 gap-2"><div className="col-span-3"><label className="mb-1 block text-[10px] font-bold">تاریخ رزرو (تقویم میلادی)</label><input name="date" type="date" required className="min-h-10 w-full rounded-lg border border-[#e8e1d8] px-2 text-xs" /></div><div><label className="mb-1 block text-[10px]">شروع</label><input name="start_time" type="time" required className="min-h-10 w-full rounded-lg border border-[#e8e1d8] px-1 text-xs" /></div><div><label className="mb-1 block text-[10px]">پایان</label><input name="end_time" type="time" required className="min-h-10 w-full rounded-lg border border-[#e8e1d8] px-1 text-xs" /></div><div className="flex items-end"><button className="min-h-10 w-full rounded-lg bg-[#202a32] text-[10px] font-bold text-white">ثبت رزرو</button></div></div>
                <textarea name="notes" rows={2} maxLength={500} placeholder="یادداشت اختیاری" className="w-full rounded-lg border border-[#e8e1d8] p-2 text-xs" />
              </form>
            </details>
            {tableReservations.length > 0 && <div className="mt-4 space-y-2 border-t border-[#f0ece6] pt-3"><p className="text-[10px] font-black">رزروهای این میز</p>{tableReservations.map((reservation) => <div key={reservation.id} className="rounded-xl bg-[#faf8f4] p-3">
              <div className="flex items-start justify-between gap-2"><div><p className="text-xs font-bold">{reservation.customer_name}</p><p className="mt-1 text-[10px] text-[#8e979b]">{dateTime(reservation.starts_at)} تا {dateTime(reservation.ends_at)}</p><p className="mt-1 text-[10px] text-[#8e979b]">{reservation.phone_e164}</p></div><span className="rounded-full bg-[#fff0e6] px-2 py-1 text-[9px] font-bold text-[#b7653b]">{reservation.arrived_at ? "مراجعه کرده" : "در انتظار مراجعه"}</span></div>
              <div className="mt-3 flex flex-wrap gap-2"><form action={cancelTableReservationAction}><input type="hidden" name="reservation_id" value={reservation.id} /><button className="rounded-lg border border-[#ecd7ca] px-3 py-2 text-[10px] font-bold text-[#a75c3b]">لغو رزرو</button></form>
                <form action={extendTableReservationAction} className="flex items-center gap-1"><input type="hidden" name="reservation_id" value={reservation.id} /><input type="hidden" name="date" value={localDate(reservation.ends_at)} /><input name="end_time" type="time" defaultValue={localTime(reservation.ends_at)} required className="min-h-8 rounded-lg border border-[#e8e1d8] px-2 text-[10px]" /><button className="rounded-lg bg-[#202a32] px-3 py-2 text-[10px] font-bold text-white">تمدید تا</button></form>
              </div>
            </div>)}</div>}
          </div>}
        </article>;
      })}
      {!tables?.length && <div className="rounded-[1.5rem] border border-dashed border-[#e4d9ce] bg-white p-8 text-center sm:col-span-2 xl:col-span-3"><span className="text-3xl text-[#d58b63]">▦</span><h2 className="mt-3 font-black">هنوز میزی تعریف نشده است</h2><p className="mt-2 text-xs text-[#92999e]">با ساخت اولین میز، QR اختصاصی آن هم به‌صورت خودکار ایجاد می‌شود.</p></div>}
    </section>
    <p className="no-print text-[10px] leading-6 text-[#a0a4a4]">تاریخ رزرو در فرم میلادی و تمام ساعت‌ها بر اساس منطقه زمانی تهران محاسبه می‌شوند. مشتری برای ورود به میز رزروشده باید شماره ثبت‌شده را تأیید کند.</p>
  </div>;
}
