"use client";

import { PublicMenu } from "@/components/menu/public-menu";

const categories = [
  { id: "10000000-0000-4000-8000-000000000001", name: "پیشنهادهای نارنج", icon_key: "star", sort_order: 0 },
  { id: "10000000-0000-4000-8000-000000000002", name: "قهوه گرم", icon_key: "coffee", sort_order: 1 },
  { id: "10000000-0000-4000-8000-000000000003", name: "نوشیدنی سرد", icon_key: "drink", sort_order: 2 },
  { id: "10000000-0000-4000-8000-000000000004", name: "چای و دمنوش", icon_key: "tea", sort_order: 3 },
  { id: "10000000-0000-4000-8000-000000000005", name: "صبحانه", icon_key: "breakfast", sort_order: 4 },
  { id: "10000000-0000-4000-8000-000000000006", name: "پیش‌غذا", icon_key: "starter", sort_order: 5 },
  { id: "10000000-0000-4000-8000-000000000007", name: "غذای اصلی", icon_key: "main", sort_order: 6 },
  { id: "10000000-0000-4000-8000-000000000008", name: "دسر", icon_key: "dessert", sort_order: 7 },
];

const items = [
  { id: "20000000-0000-4000-8000-000000000001", category_id: categories[0].id, name: "لاته کاراملی", description: "اسپرسو تازه، شیر بخار داده‌شده و کارامل دست‌ساز", price_toman: 125000, image_url: "https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=700&q=85", is_available: true, sort_order: 1, sales_count: 0 },
  { id: "20000000-0000-4000-8000-000000000002", category_id: categories[6].id, name: "پاستا آلفردو", description: "سس آلفردو، قارچ تازه و پنیر پارمزان", price_toman: 285000, image_url: "https://images.unsplash.com/photo-1645112411341-6c4fd023714a?auto=format&fit=crop&w=700&q=85", is_available: true, sort_order: 1, sales_count: 0 },
  { id: "20000000-0000-4000-8000-000000000003", category_id: categories[2].id, name: "آیس لاته", description: "اسپرسو دوبل با شیر سرد و یخ", price_toman: 135000, image_url: "https://images.unsplash.com/photo-1517701604599-bb29b565090c?auto=format&fit=crop&w=700&q=85", is_available: true, sort_order: 1, sales_count: 0 },
  { id: "20000000-0000-4000-8000-000000000004", category_id: categories[1].id, name: "کاپوچینو", description: "اسپرسو با فوم شیر لطیف و بافت مخملی", price_toman: 110000, image_url: "https://images.unsplash.com/photo-1534778101976-628275a6f7c5?auto=format&fit=crop&w=700&q=85", is_available: true, sort_order: 2, sales_count: 0 },
  { id: "20000000-0000-4000-8000-000000000005", category_id: categories[6].id, name: "برگر مخصوص نارنج", description: "گوشت گریل‌شده، پنیر چدار و سس مخصوص کافه", price_toman: 320000, image_url: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=700&q=85", is_available: true, sort_order: 2, sales_count: 0 },
  { id: "20000000-0000-4000-8000-000000000006", category_id: categories[4].id, name: "صبحانه انگلیسی", description: "تخم‌مرغ، قارچ، لوبیا، گوجه و نان تست", price_toman: 260000, image_url: "https://images.unsplash.com/photo-1533089860892-a7c6f0a88666?auto=format&fit=crop&w=700&q=85", is_available: true, sort_order: 1, sales_count: 0 },
  { id: "20000000-0000-4000-8000-000000000007", category_id: categories[7].id, name: "چیزکیک توت‌فرنگی", description: "چیزکیک لطیف با سس توت‌فرنگی تازه", price_toman: 145000, image_url: "https://images.unsplash.com/photo-1533134242443-d4fd215305ad?auto=format&fit=crop&w=700&q=85", is_available: false, sort_order: 1, sales_count: 0 },
  { id: "20000000-0000-4000-8000-000000000008", category_id: categories[1].id, name: "موکا", description: "ترکیب اسپرسو، شکلات تلخ و شیر", price_toman: 145000, image_url: "https://images.unsplash.com/photo-1578314675249-a6910f80cc4e?auto=format&fit=crop&w=700&q=85", is_available: true, sort_order: 3, sales_count: 0 },
  { id: "20000000-0000-4000-8000-000000000009", category_id: categories[2].id, name: "لیموناد نعنا", description: "آب‌لیموی تازه، نعنا و یخ", price_toman: 98000, image_url: "https://images.unsplash.com/photo-1513558161293-cdaf765edfd4?auto=format&fit=crop&w=700&q=85", is_available: true, sort_order: 2, sales_count: 0 },
  { id: "20000000-0000-4000-8000-000000000010", category_id: categories[6].id, name: "سالاد سزار", description: "کاهو تازه، مرغ گریل، کروتان و سس سزار", price_toman: 235000, image_url: "https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?auto=format&fit=crop&w=700&q=85", is_available: true, sort_order: 3, sales_count: 0 },
  { id: "20000000-0000-4000-8000-000000000011", category_id: categories[4].id, name: "پنکیک میوه‌ای", description: "پنکیک نرم با میوهٔ فصل و عسل", price_toman: 185000, image_url: "https://images.unsplash.com/photo-1528207776546-365bb710ee93?auto=format&fit=crop&w=700&q=85", is_available: true, sort_order: 2, sales_count: 0 },
  { id: "20000000-0000-4000-8000-000000000012", category_id: categories[7].id, name: "براونی شکلاتی", description: "براونی گرم با شکلات تلخ", price_toman: 115000, image_url: "https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=700&q=85", is_available: true, sort_order: 2, sales_count: 0 },
  { id: "20000000-0000-4000-8000-000000000013", category_id: categories[3].id, name: "چای ماسالا", description: "چای سیاه با شیر، هل، دارچین و ادویه‌های معطر", price_toman: 98000, image_url: "https://images.unsplash.com/photo-1544787219-7f47ccb76574?auto=format&fit=crop&w=700&q=85", is_available: true, sort_order: 1, sales_count: 0 },
  { id: "20000000-0000-4000-8000-000000000014", category_id: categories[3].id, name: "دمنوش به‌لیمو", description: "ترکیب به‌لیمو و گیاهان معطر، مناسب یک نوشیدنی سبک", price_toman: 85000, image_url: "https://images.unsplash.com/photo-1576092768241-dec231879fc3?auto=format&fit=crop&w=700&q=85", is_available: true, sort_order: 2, sales_count: 0 },
  { id: "20000000-0000-4000-8000-000000000015", category_id: categories[5].id, name: "سیب‌زمینی با دیپ نارنج", description: "سیب‌زمینی ترد با دیپ مخصوص و سبزی‌های معطر", price_toman: 155000, image_url: "https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=700&q=85", is_available: true, sort_order: 1, sales_count: 0 },
  { id: "20000000-0000-4000-8000-000000000016", category_id: categories[5].id, name: "سوپ قارچ خامه‌ای", description: "سوپ گرم قارچ با خامه و نان برشته", price_toman: 145000, image_url: "https://images.unsplash.com/photo-1547592166-23ac45744acd?auto=format&fit=crop&w=700&q=85", is_available: true, sort_order: 2, sales_count: 0 },
  { id: "20000000-0000-4000-8000-000000000017", category_id: categories[2].id, name: "موهیتو", description: "نعنا تازه، لیموترش، آب گازدار و یخ", price_toman: 115000, image_url: "https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&w=700&q=85", is_available: true, sort_order: 3, sales_count: 0 },
  { id: "20000000-0000-4000-8000-000000000018", category_id: categories[4].id, name: "املت مخصوص نارنج", description: "املت گوجه تازه با ادویه مخصوص و نان گرم", price_toman: 175000, image_url: "https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=700&q=85", is_available: true, sort_order: 3, sales_count: 0 },
  { id: "20000000-0000-4000-8000-000000000019", category_id: categories[6].id, name: "پیتزای سبزیجات", description: "خمیر نازک، سبزیجات تازه، پنیر و سس گوجه", price_toman: 295000, image_url: "https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=700&q=85", is_available: true, sort_order: 4, sales_count: 0 },
  { id: "20000000-0000-4000-8000-000000000020", category_id: categories[7].id, name: "تیرامیسو", description: "لایه‌های لطیف کرم ماسکارپونه و بیسکویت قهوه‌ای", price_toman: 155000, image_url: "https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?auto=format&fit=crop&w=700&q=85", is_available: true, sort_order: 3, sales_count: 0 },
];

const previewData = {
  restaurant: { name: "کافه نارنج", slug: "cafe-narenj" },
  settings: {
    public_description: "قهوهٔ تازه، خوراکی‌های خوش‌طعم و لحظه‌هایی آرام در نارنج.",
    logo_url: null,
    cover_url: "https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=1200&q=88",
    address: "نشانی نمونهٔ کافه نارنج",
    contact_phone: null,
    map_url: null,
    active_theme: "warm",
    menu_sort_mode: "manual",
    ordering_enabled: true,
  },
  categories,
  items,
  reviews: [],
  table: { id: "30000000-0000-4000-8000-000000000001", label: "۰۴" },
  qrToken: "foodly-showcase-preview-only",
  hoursInfo: {
    isOpen: true,
    weekly: [
      { weekday: 0, is_closed: false, opens_at: "08:00", closes_at: "23:00" },
      { weekday: 1, is_closed: false, opens_at: "08:00", closes_at: "23:00" },
      { weekday: 2, is_closed: false, opens_at: "08:00", closes_at: "23:00" },
      { weekday: 3, is_closed: false, opens_at: "08:00", closes_at: "23:00" },
      { weekday: 4, is_closed: false, opens_at: "08:00", closes_at: "23:00" },
      { weekday: 5, is_closed: false, opens_at: "08:00", closes_at: "23:00" },
      { weekday: 6, is_closed: false, opens_at: "08:00", closes_at: "23:00" },
    ],
    today: { is_closed: false, opens_at: "08:00", closes_at: "23:00" },
    localDate: "2027-01-01",
  },
};

export function InteractiveMenuShowcase({ compact = false }: { compact?: boolean }) {
  return (
    <div className={compact ? "relative mx-auto w-full max-w-[410px]" : "relative mx-auto grid w-full max-w-7xl items-center gap-12 lg:grid-cols-[0.92fr_1.08fr]"}>
      {!compact && (
        <div className="order-2 lg:order-1">
          <p className="text-xs font-black text-[#d86c37]">ویترین تعاملی Foodly</p>
          <h2 className="mt-4 text-3xl font-black leading-[1.55] tracking-tight text-[#202a32] sm:text-4xl">
            منوی کافه را واقعاً امتحان کنید؛ نه فقط تماشایش کنید.
          </h2>
          <p className="mt-5 text-sm leading-8 text-[#737d85]">
            دسته‌ها را عوض کنید، جست‌وجو و فیلتر قیمت را به کار ببرید، جزئیات هر محصول را ببینید و یک سبد نمونه بسازید. این محیط نمایشی است و سفارشی به رستوران ارسال نمی‌کند.
          </p>
          <div className="mt-7 grid gap-3 sm:grid-cols-2">
            {[
              ["دسته‌بندی عمودی", "حرکت میان قهوه، نوشیدنی، غذا، صبحانه و دسر"],
              ["جست‌وجو و فیلتر", "پیدا کردن محصول بر اساس نام، قیمت و موجودی"],
              ["وضعیت واقعی محصول", "نمایش محصول ناموجود در انتهای همان دسته"],
              ["یادداشت هر غذا", "ثبت یادداشت نمونه برای یک قلم سفارش"],
            ].map(([title, description]) => (
              <div key={title} className="rounded-2xl border border-[#eee5db] bg-[#fffdfa] p-4">
                <p className="text-sm font-black text-[#303b40]">{title}</p>
                <p className="mt-1 text-xs leading-6 text-[#879096]">{description}</p>
              </div>
            ))}
          </div>
          <p className="mt-5 text-xs leading-6 text-[#92999d]">
            نام «کافه نارنج»، تصاویر و قیمت‌ها در این پیش‌نمایش نمونه‌اند؛ منوی واقعی هر کسب‌وکار از داده‌های همان رستوران ساخته می‌شود.
          </p>
        </div>
      )}

      <div className={compact ? "" : "order-1 mx-auto w-full max-w-[410px] lg:order-2"}>
        <div className="relative mx-auto w-full max-w-[390px]">
          <div className="absolute -inset-6 rounded-[3.5rem] bg-[radial-gradient(ellipse_at_center,rgba(231,132,79,0.2),transparent_70%)] blur-2xl" />
          <div className="relative rounded-[3.1rem] border-[7px] border-[#182126] bg-[#182126] p-[5px] shadow-[0_32px_78px_rgba(28,38,43,0.22)]">
            <div className="absolute -right-[9px] top-28 h-14 w-[3px] rounded-l bg-[#3b464c]" />
            <div className="absolute -left-[9px] top-20 h-9 w-[3px] rounded-r bg-[#3b464c]" />
            <div className="relative h-[min(700px,calc(100vh-110px))] min-h-[520px] overflow-y-auto overscroll-contain rounded-[2.55rem] bg-[#fbf6ef] [scrollbar-width:none]">
              <PublicMenu data={previewData} previewMode />
              <div className="pointer-events-none sticky bottom-2 z-[60] mx-auto -mt-3 h-1 w-20 rounded-full bg-[#a9afb2]/90 shadow-sm" />
            </div>
          </div>
        </div>
        {!compact && <p className="mt-5 text-center text-[10px] leading-6 text-[#989fa3]">برای دیدن بخش‌های دیگر، داخل صفحهٔ گوشی اسکرول کنید. این محیط نمایشی است.</p>}
      </div>
    </div>
  );
}
