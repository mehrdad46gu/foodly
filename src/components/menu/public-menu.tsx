import Link from "next/link";
import { verifyReservationAccessAction } from "@/app/menu/actions";

type PublicMenuProps = {
  data: {
    restaurant: { name: string; slug: string };
    settings: { public_description: string; logo_url: string | null; cover_url: string | null; address: string; contact_phone: string | null; map_url: string | null; active_theme: string; menu_sort_mode: string; ordering_enabled: boolean };
    categories: { id: string; name: string; icon_key: string; sort_order: number }[];
    items: { id: string; category_id: string; name: string; description: string; price_toman: number; image_url: string | null; is_available: boolean; sort_order: number; sales_count: number }[];
    table: { id: string; label: string } | null;
    reservationGate?: { startsAt: string; canVerify: boolean } | null;
    qrToken?: string | null;
    reservationError?: boolean;
    hoursInfo: { isOpen: boolean; weekly: { weekday: number; is_closed: boolean; opens_at: string | null; closes_at: string | null }[]; today: { is_closed: boolean; opens_at: string | null; closes_at: string | null } | null; localDate: string };
  };
};
const price = (value: number) => new Intl.NumberFormat("fa-IR").format(value) + " تومان";

export function PublicMenu({ data }: PublicMenuProps) {
  const dark = data.settings.active_theme === "midnight";
  const minimal = data.settings.active_theme === "minimal";
  const page = dark ? "bg-[#182233] text-white" : minimal ? "bg-white text-[#202a32]" : "bg-[#fbf6ef] text-[#202a32]";
  const muted = dark ? "text-white/55" : "text-[#899197]";
  const card = dark ? "border-white/10 bg-white/[0.05]" : "border-[#ebe5dc] bg-white";
  const accent = dark ? "text-[#f5b27d]" : "text-[#d66b37]";
  const unavailableItems = data.items.filter((item) => !item.is_available);

  return <main className={"min-h-screen " + page}>
    <header className="mx-auto max-w-6xl px-4 pb-5 pt-5 sm:px-7">
      <div className="flex items-center justify-between gap-3">
        <Link href="/" className={"text-lg font-black tracking-tight " + (dark ? "text-white" : "text-[#202a32]")}>foodly<span className="text-[#f0783c]">.</span></Link>
        <span className={"rounded-full px-3 py-1.5 text-[10px] font-bold " + (dark ? "bg-white/10 text-white/70" : "bg-[#f3ece3] text-[#8a7465]")}>{data.table ? "میز " + data.table.label : "منوی دیجیتال"}</span>
      </div>
    </header>
    <section className="mx-auto max-w-6xl px-4 sm:px-7">
      <div className={"relative overflow-hidden rounded-[2rem] " + (dark ? "bg-[#26364d]" : "bg-[#202a32]")}>
        {data.settings.cover_url && <img src={data.settings.cover_url} alt="" className="absolute inset-0 size-full object-cover opacity-35" />}
        <div className="absolute inset-0 bg-gradient-to-l from-[#18212a]/95 via-[#18212a]/75 to-transparent" />
        <div className="relative flex min-h-[220px] items-end gap-4 p-6 text-white sm:min-h-[270px] sm:p-9">
          {data.settings.logo_url && <img src={data.settings.logo_url} alt="" className="size-16 rounded-2xl border border-white/20 bg-white object-cover shadow-xl sm:size-20" />}
          <div className="max-w-2xl"><p className="text-[10px] font-bold tracking-widest text-[#ffb58f]">منوی رسمی مجموعه</p><h1 className="mt-2 text-2xl font-black sm:text-4xl">{data.restaurant.name}</h1>{data.settings.public_description && <p className="mt-3 max-w-xl text-xs leading-7 text-white/70 sm:text-sm">{data.settings.public_description}</p>}</div>
        </div>
      </div>

      {!data.reservationGate && <details className="relative mt-4 rounded-xl border border-current/10 bg-white/70 p-3 text-xs">
        <summary className="cursor-pointer list-none font-bold"><span className={"ml-2 inline-block size-2 rounded-full " + (data.hoursInfo.isOpen ? "bg-[#54a66b]" : "bg-[#c77c61]")}></span>{data.hoursInfo.isOpen ? "اکنون باز است" : "اکنون بسته است"} <span className="mr-2 text-[10px] font-normal text-[#92999e]">مشاهده ساعات هفتگی</span></summary>
        <div className="mt-3 space-y-2 border-t border-current/10 pt-3">
          {data.hoursInfo.weekly.map((hour) => <div key={hour.weekday} className="flex items-center justify-between gap-3 text-[11px]"><span>{(["یکشنبه","دوشنبه","سه‌شنبه","چهارشنبه","پنجشنبه","جمعه","شنبه"])[hour.weekday]}</span><span className="text-[#92999e]">{hour.is_closed ? "تعطیل" : String(hour.opens_at).slice(0,5) + " تا " + String(hour.closes_at).slice(0,5)}</span></div>)}
        </div>
      </details>}
      {data.reservationGate ? <div className="mx-auto my-10 max-w-md rounded-[1.7rem] border border-[#eee2d8] bg-white p-6 text-center shadow-[0_20px_60px_rgba(70,50,35,0.08)]">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-[#fff0e6] text-2xl text-[#c66a3c]">▣</span>
        <h2 className="mt-4 text-lg font-black text-[#202a32]">این میز رزرو شده است</h2>
        {data.reservationError && <p role="alert" className="mt-3 rounded-xl bg-[#fff0e9] p-3 text-xs text-[#a64c2a]">شماره واردشده با اطلاعات رزرو مطابقت ندارد یا مهلت ورود پایان یافته است.</p>}
        <p className="mt-2 text-xs leading-7 text-[#899197]">زمان رزرو: {new Intl.DateTimeFormat("fa-IR", { timeZone: "Asia/Tehran", dateStyle: "medium", timeStyle: "short" }).format(new Date(data.reservationGate.startsAt))}</p>
        {data.reservationGate.canVerify ? <>
          <p className="mt-3 text-xs leading-7 text-[#899197]">برای ورود به منوی این میز، شماره همراه ثبت‌شده هنگام رزرو را وارد کنید. شماره باید با اطلاعات مدیر مجموعه مطابقت داشته باشد.</p>
          <form action={verifyReservationAccessAction} className="mt-5 space-y-3">
            <input type="hidden" name="slug" value={data.restaurant.slug} /><input type="hidden" name="token" value={data.qrToken ?? ""} />
            <label className="block text-right text-xs font-bold text-[#3d484f]">شماره همراه رزروکننده</label>
            <input name="phone" required inputMode="tel" placeholder="مثلاً 912..." className="min-h-12 w-full rounded-xl border border-[#e8e1d8] px-4 text-left text-sm" dir="ltr" />
            <button className="min-h-12 w-full rounded-xl bg-[#f0783c] text-sm font-black text-white">تأیید شماره و ورود</button>
          </form>
        </> : <p className="mt-4 rounded-xl bg-[#faf7f2] p-3 text-xs leading-7 text-[#8b8178]">ورود به این میز از زمان شروع رزرو امکان‌پذیر است. پس از شروع، ۱۵ دقیقه برای تأیید شماره فرصت دارید.</p>}
      </div> : <>
        {data.categories.length > 0 && <nav className="sticky top-0 z-20 -mx-4 mt-5 flex gap-2 overflow-x-auto border-b border-black/5 bg-inherit px-4 py-3 sm:mx-0 sm:px-0" aria-label="دسته‌بندی منو">
          {data.categories.map((category) => <a key={category.id} href={"#category-" + category.id} className={"shrink-0 rounded-full px-4 py-2 text-[11px] font-bold transition " + (dark ? "bg-white/10 text-white/75 hover:bg-white/15" : "bg-white text-[#6e777c] shadow-sm hover:bg-[#fff0e6]")}>{category.name}</a>)}
        </nav>}
        {data.table && <div className={"mt-5 rounded-xl border px-4 py-3 text-xs font-bold " + (dark ? "border-[#4b8c68]/30 bg-[#2b604a]/20 text-[#b8e4c6]" : "border-[#cfe6d5] bg-[#f0f8f1] text-[#477d55]")}>منوی میز {data.table.label} برای شما باز شده است.</div>}
        {!data.categories.length && <div className={"mt-8 rounded-2xl border border-dashed p-9 text-center " + card}><h2 className="font-black">منو در حال آماده‌سازی است</h2><p className={"mt-2 text-xs " + muted}>این مجموعه هنوز آیتمی برای نمایش منتشر نکرده است.</p></div>}
        <div className="space-y-10 py-8 sm:py-10">
          {data.categories.map((category) => {
            const grouped = data.items.filter((item) => item.category_id === category.id).sort((a,b) => {
              const availableOrder = Number(b.is_available) - Number(a.is_available);
              if (availableOrder) return availableOrder;
              if (data.settings.menu_sort_mode === "alphabetical") return a.name.localeCompare(b.name, "fa");
              if (data.settings.menu_sort_mode === "popular") return Number(b.sales_count) - Number(a.sales_count);
              return a.sort_order - b.sort_order;
            });
            if (!grouped.length) return null;
            return <section key={category.id} id={"category-" + category.id} className="scroll-mt-24">
              <div className="mb-4 flex items-end justify-between"><div><p className={"text-[10px] font-bold " + accent}>انتخاب شما</p><h2 className="mt-1 text-xl font-black">{category.name}</h2></div><span className={"text-[10px] " + muted}>{grouped.length} مورد</span></div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {grouped.map((item) => <article key={item.id} className={"overflow-hidden rounded-2xl border transition " + card + (!item.is_available ? " opacity-70" : " hover:-translate-y-0.5 hover:shadow-lg")}>
                  {item.image_url ? <img src={item.image_url} alt={item.name} loading="lazy" className="h-40 w-full object-cover sm:h-44" /> : <div className={"grid h-32 place-items-center text-3xl " + (dark ? "bg-white/5 text-white/20" : "bg-[#f5eee5] text-[#d3a17e]")}>✳</div>}
                  <div className="p-4"><div className="flex items-start justify-between gap-2"><h3 className="text-sm font-black">{item.name}</h3>{!item.is_available && <span className="shrink-0 rounded-full bg-[#f4e8e2] px-2 py-1 text-[9px] font-bold text-[#a75d43]">ناموجود</span>}</div>
                    {item.description && <p className={"mt-2 min-h-10 text-[11px] leading-6 " + muted}>{item.description}</p>}
                    <div className="mt-4 flex items-center justify-between border-t border-current/10 pt-3"><strong className={"text-xs " + accent}>{price(Number(item.price_toman))}</strong><span className={"text-[10px] " + muted}>{item.is_available ? "آماده سفارش در محل" : "فعلاً قابل سفارش نیست"}</span></div>
                  </div>
                </article>)}
              </div>
            </section>;
          })}
          {unavailableItems.length > 0 && <p className={"text-[10px] " + muted}>اقلام ناموجود در انتهای دسته‌بندی خود نمایش داده می‌شوند.</p>}
        </div>
        <footer className={"mb-8 rounded-2xl border p-5 " + card}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-sm font-black">{data.restaurant.name}</p>{data.settings.address && <p className={"mt-1 text-[11px] " + muted}>{data.settings.address}</p>}</div><div className="flex flex-wrap gap-3 text-xs font-bold">{data.settings.contact_phone && <a href={"tel:" + data.settings.contact_phone} className={accent}>تماس با مجموعه</a>}{data.settings.map_url && <a href={data.settings.map_url} target="_blank" rel="noreferrer" className={accent}>مسیریابی ↗</a>}</div></div>
          <p className={"mt-4 border-t border-current/10 pt-3 text-center text-[10px] " + muted}>طراحی و مدیریت منو با Foodly</p>
        </footer>
        {data.table && <div className="pb-8 text-center"><p className={"text-xs " + muted}>{data.settings.ordering_enabled ? "ثبت سفارش از این میز در مرحله بعد فعال می‌شود." : "ثبت سفارش در حال حاضر توسط مجموعه غیرفعال شده است."}</p></div>}
      </>}
    </section>
  </main>;
}
