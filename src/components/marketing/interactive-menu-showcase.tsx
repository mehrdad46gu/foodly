"use client";

import Image from "next/image";
import { useMemo, useState } from "react";

type MenuItem = {
  id: number;
  name: string;
  category: string;
  price: number;
  description: string;
  image: string;
  badge?: string;
  available: boolean;
  featured?: boolean;
  prep: string;
};

const categories = ["پیشنهادهای نارنج", "قهوه گرم", "نوشیدنی سرد", "چای و دمنوش", "صبحانه", "پیش‌غذا", "غذای اصلی", "دسر"];

const items: MenuItem[] = [
  { id: 1, name: "لاته کاراملی", category: "قهوه گرم", price: 125000, description: "اسپرسو تازه، شیر بخار داده‌شده و کارامل دست‌ساز", image: "https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=700&q=85", badge: "پیشنهاد نارنج", available: true, featured: true, prep: "۵ تا ۷ دقیقه" },
  { id: 2, name: "پاستا آلفردو", category: "غذای اصلی", price: 285000, description: "سس آلفردو، قارچ تازه و پنیر پارمزان", image: "https://images.unsplash.com/photo-1645112411341-6c4fd023714a?auto=format&fit=crop&w=700&q=85", badge: "پیشنهاد سرآشپز", available: true, featured: true, prep: "۱۵ تا ۲۰ دقیقه" },
  { id: 3, name: "آیس لاته", category: "نوشیدنی سرد", price: 135000, description: "اسپرسو دوبل با شیر سرد و یخ", image: "https://images.unsplash.com/photo-1517701604599-bb29b565090c?auto=format&fit=crop&w=700&q=85", badge: "خنک و تازه", available: true, featured: true, prep: "۵ دقیقه" },
  { id: 4, name: "کاپوچینو", category: "قهوه گرم", price: 110000, description: "اسپرسو با فوم شیر لطیف و بافت مخملی", image: "https://images.unsplash.com/photo-1534778101976-628275a6f7c5?auto=format&fit=crop&w=700&q=85", badge: "کلاسیک", available: true, prep: "۵ دقیقه" },
  { id: 5, name: "برگر مخصوص نارنج", category: "غذای اصلی", price: 320000, description: "گوشت گریل‌شده، پنیر چدار و سس مخصوص کافه", image: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=700&q=85", badge: "ویژه", available: true, featured: true, prep: "۱۸ تا ۲۲ دقیقه" },
  { id: 6, name: "صبحانه انگلیسی", category: "صبحانه", price: 260000, description: "تخم‌مرغ، قارچ، لوبیا، گوجه و نان تست", image: "https://images.unsplash.com/photo-1533089860892-a7c6f0a88666?auto=format&fit=crop&w=700&q=85", badge: "کامل", available: true, prep: "۱۲ تا ۱۵ دقیقه" },
  { id: 7, name: "چیزکیک توت‌فرنگی", category: "دسر", price: 145000, description: "چیزکیک لطیف با سس توت‌فرنگی تازه", image: "https://images.unsplash.com/photo-1533134242443-d4fd215305ad?auto=format&fit=crop&w=700&q=85", badge: "خانگی", available: false, prep: "آمادهٔ سرو" },
  { id: 8, name: "موکا", category: "قهوه گرم", price: 145000, description: "ترکیب اسپرسو، شکلات تلخ و شیر", image: "https://images.unsplash.com/photo-1578314675249-a6910f80cc4e?auto=format&fit=crop&w=700&q=85", available: true, prep: "۶ دقیقه" },
  { id: 9, name: "لیموناد نعنا", category: "نوشیدنی سرد", price: 98000, description: "آب‌لیموی تازه، نعنا و یخ", image: "https://images.unsplash.com/photo-1513558161293-cdaf765edfd4?auto=format&fit=crop&w=700&q=85", available: true, prep: "۴ دقیقه" },
  { id: 10, name: "سالاد سزار", category: "غذای اصلی", price: 235000, description: "کاهو تازه، مرغ گریل، کروتان و سس سزار", image: "https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?auto=format&fit=crop&w=700&q=85", badge: "سبک", available: true, prep: "۱۰ دقیقه" },
  { id: 11, name: "پنکیک میوه‌ای", category: "صبحانه", price: 185000, description: "پنکیک نرم با میوهٔ فصل و عسل", image: "https://images.unsplash.com/photo-1528207776546-365bb710ee93?auto=format&fit=crop&w=700&q=85", available: true, prep: "۱۰ تا ۱۲ دقیقه" },
  { id: 12, name: "براونی شکلاتی", category: "دسر", price: 115000, description: "براونی گرم با شکلات تلخ", image: "https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=700&q=85", available: true, prep: "آمادهٔ سرو" },
  { id: 13, name: "چای ماسالا", category: "چای و دمنوش", price: 98000, description: "چای سیاه با شیر، هل، دارچین و ادویه‌های معطر", image: "https://images.unsplash.com/photo-1544787219-7f47ccb76574?auto=format&fit=crop&w=700&q=85", badge: "گرم و معطر", available: true, prep: "۶ تا ۸ دقیقه" },
  { id: 14, name: "دمنوش به‌لیمو", category: "چای و دمنوش", price: 85000, description: "ترکیب به‌لیمو و گیاهان معطر، مناسب یک نوشیدنی سبک", image: "https://images.unsplash.com/photo-1576092768241-dec231879fc3?auto=format&fit=crop&w=700&q=85", available: true, prep: "۷ دقیقه" },
  { id: 15, name: "سیب‌زمینی با دیپ نارنج", category: "پیش‌غذا", price: 155000, description: "سیب‌زمینی ترد با دیپ مخصوص و سبزی‌های معطر", image: "https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=700&q=85", badge: "محبوب", available: true, prep: "۱۰ تا ۱۲ دقیقه" },
  { id: 16, name: "سوپ قارچ خامه‌ای", category: "پیش‌غذا", price: 145000, description: "سوپ گرم قارچ با خامه و نان برشته", image: "https://images.unsplash.com/photo-1547592166-23ac45744acd?auto=format&fit=crop&w=700&q=85", available: true, prep: "۱۰ دقیقه" },
  { id: 17, name: "موهیتو", category: "نوشیدنی سرد", price: 115000, description: "نعنا تازه، لیموترش، آب گازدار و یخ", image: "https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&w=700&q=85", badge: "خنک و تازه", available: true, prep: "۵ دقیقه" },
  { id: 18, name: "املت مخصوص نارنج", category: "صبحانه", price: 175000, description: "املت گوجه تازه با ادویه مخصوص و نان گرم", image: "https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=700&q=85", badge: "صبحانهٔ محبوب", available: true, featured: true, prep: "۱۰ تا ۱۲ دقیقه" },
  { id: 19, name: "پیتزای سبزیجات", category: "غذای اصلی", price: 295000, description: "خمیر نازک، سبزیجات تازه، پنیر و سس گوجه", image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=700&q=85", available: true, prep: "۱۸ تا ۲۲ دقیقه" },
  { id: 20, name: "تیرامیسو", category: "دسر", price: 155000, description: "لایه‌های لطیف کرم ماسکارپونه و بیسکویت قهوه‌ای", image: "https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?auto=format&fit=crop&w=700&q=85", badge: "دسر ویژه", available: true, featured: true, prep: "آمادهٔ سرو" },
];

const money = (value: number) => new Intl.NumberFormat("fa-IR").format(value);

function normalizeMenuText(value: string) {
  return value
    .normalize("NFKC")
    .replace(/[يى]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLocaleLowerCase("fa-IR");
}

export function InteractiveMenuShowcase({ compact = false }: { compact?: boolean }) {
  const [category, setCategory] = useState(categories[0]);
  const [query, setQuery] = useState("");
  const [priceRange, setPriceRange] = useState("all");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [cart, setCart] = useState<Record<number, number>>({});
  const [activeItem, setActiveItem] = useState<MenuItem | null>(null);
  const [activeQuantity, setActiveQuantity] = useState(1);
  const [noteDraft, setNoteDraft] = useState("");
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [cartOpen, setCartOpen] = useState(false);

  const normalizedQuery = normalizeMenuText(query);
  const visibleItems = useMemo(() => {
    return items
      .filter((item) => {
        const matchesCategory = category === categories[0] ? item.featured : item.category === category;
        const searchableText = normalizeMenuText(item.name + " " + item.description);
        return (normalizedQuery ? true : matchesCategory) && (!normalizedQuery || searchableText.includes(normalizedQuery));
      })
      .filter((item) => !availableOnly || item.available)
      .filter((item) => {
        if (priceRange === "under150") return item.price < 150000;
        if (priceRange === "150to250") return item.price >= 150000 && item.price <= 250000;
        if (priceRange === "over250") return item.price > 250000;
        return true;
      })
      .sort((a, b) => Number(b.available) - Number(a.available));
  }, [category, normalizedQuery, priceRange, availableOnly]);

  const cartCount = Object.values(cart).reduce((total, quantity) => total + quantity, 0);
  const cartTotal = items.reduce((total, item) => total + item.price * (cart[item.id] ?? 0), 0);
  const selectedCartItems = items.filter((item) => (cart[item.id] ?? 0) > 0);

  function changeQuantity(itemId: number, delta: number) {
    setCart((current) => {
      const nextQuantity = Math.max(0, (current[itemId] ?? 0) + delta);
      const next = { ...current };
      if (nextQuantity === 0) delete next[itemId];
      else next[itemId] = nextQuantity;
      return next;
    });
  }

  function openItem(item: MenuItem) {
    setActiveItem(item);
    setActiveQuantity(1);
    setNoteDraft(notes[item.id] ?? "");
  }

  function changeActiveQuantity(delta: number) {
    setActiveQuantity((current) => Math.min(20, Math.max(1, current + delta)));
  }

  function addActiveItem() {
    if (!activeItem || !activeItem.available) return;
    changeQuantity(activeItem.id, activeQuantity);
    setNotes((current) => ({ ...current, [activeItem.id]: noteDraft.trim() }));
    setActiveItem(null);
    setActiveQuantity(1);
    setNoteDraft("");
  }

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

      <div className={compact ? "" : "order-1 mx-auto w-full max-w-[430px] lg:order-2"}>
        <div className="relative mx-auto w-full max-w-[430px]">
          <div className="absolute -inset-8 rounded-[4rem] bg-[radial-gradient(ellipse_at_center,rgba(231,132,79,0.2),transparent_70%)] blur-2xl" />
          <div className="relative rounded-[3.45rem] border-[8px] border-[#182126] bg-[#182126] p-[5px] shadow-[0_38px_95px_rgba(28,38,43,0.25)]">
            <div className="absolute -right-[10px] top-32 h-16 w-[3px] rounded-l bg-[#3b464c]" />
            <div className="absolute -left-[10px] top-24 h-10 w-[3px] rounded-r bg-[#3b464c]" />
            <div className="relative overflow-hidden rounded-[2.85rem] bg-[#fbf8f2]">
              <div className="relative z-20 flex h-9 items-center justify-between bg-[#fbf8f2] px-6 text-[9px] font-bold text-[#344149]">
                <span>۹:۴۱</span>
                <span className="flex items-center gap-1.5"><span>● ● ●</span><span>▰</span></span>
              </div>
              <div className="absolute left-1/2 top-2 z-30 h-5 w-[92px] -translate-x-1/2 rounded-full bg-[#182126]" />
              <div className="relative h-36 overflow-hidden bg-[#d7c4b0]">
                <Image
                  src="https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=1000&q=88"
                  alt="فضای نمونهٔ کافه نارنج"
                  fill
                  unoptimized
                  priority
                  sizes="430px"
                  className="object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#1b292a]/85 via-[#1b292a]/15 to-transparent" />
                <div className="absolute bottom-4 right-4 text-white">
                  <p className="text-[9px] font-semibold text-white/75">منوی دیجیتال</p>
                  <h3 className="mt-1 text-2xl font-black">کافه نارنج</h3>
                </div>
                <span className="absolute bottom-4 left-4 rounded-full border border-white/35 bg-white/15 px-3 py-1.5 text-[9px] font-bold text-white backdrop-blur">میز ۰۴</span>
              </div>

              <div className="px-3 pb-3 pt-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-black text-[#29353b]">از منوی نارنج انتخاب کنید</p>
                    <p className="mt-1 text-[8px] text-[#929a9e]">تصاویر و اطلاعات نمونه</p>
                  </div>
                  <span className="rounded-full bg-[#eaf2e8] px-2.5 py-1.5 text-[8px] font-bold text-[#547858]">داخل مجموعه</span>
                </div>

                <label className="mt-3 flex items-center gap-2 rounded-xl border border-[#ece4d9] bg-white px-3 py-2.5">
                  <span aria-hidden="true" className="text-sm text-[#9aa1a5]">⌕</span>
                  <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="جست‌وجوی نام غذا یا نوشیدنی..."
                    aria-label="جست‌وجو در منو"
                    className="w-full bg-transparent text-right text-[10px] text-[#303b40] outline-none placeholder:text-[#a7adb0]"
                  />
                  {query && <button type="button" onClick={() => setQuery("")} aria-label="پاک کردن جست‌وجو" className="text-sm text-[#9aa1a5]">×</button>}
                </label>

                <div className="mt-2 flex items-center gap-2">
                  <select value={priceRange} onChange={(event) => setPriceRange(event.target.value)} aria-label="فیلتر قیمت" className="min-w-0 flex-1 rounded-xl border border-[#ece4d9] bg-white px-2 py-2 text-[9px] font-semibold text-[#59646b] outline-none">
                    <option value="all">همهٔ قیمت‌ها</option>
                    <option value="under150">کمتر از ۱۵۰ هزار</option>
                    <option value="150to250">۱۵۰ تا ۲۵۰ هزار</option>
                    <option value="over250">بیشتر از ۲۵۰ هزار</option>
                  </select>
                  <button
                    type="button"
                    aria-pressed={availableOnly}
                    onClick={() => setAvailableOnly((value) => !value)}
                    className={"shrink-0 rounded-xl px-3 py-2 text-[9px] font-bold transition " + (availableOnly ? "bg-[#2f684e] text-white" : "bg-[#f0e9df] text-[#59646b]")}
                  >
                    {availableOnly ? "فقط موجود ✓" : "فقط موجود"}
                  </button>
                </div>

                <div className="mt-3 grid grid-cols-[82px_minmax(0,1fr)] gap-2">
                  <nav aria-label="دسته‌بندی منو" className="max-h-[360px] space-y-1 overflow-y-auto border-l border-[#eee5da] pl-2 [scrollbar-width:thin]">
                    {categories.map((item) => (
                      <button
                        key={item}
                        type="button"
                        aria-pressed={category === item}
                        onClick={() => setCategory(item)}
                        className={"w-full rounded-xl px-2 py-3 text-right text-[8px] font-bold leading-4 transition " + (category === item ? "bg-[#e9783e] text-white shadow-sm" : "bg-white text-[#69747b] hover:bg-[#fff0e7]")}
                      >
                        {item}
                      </button>
                    ))}
                  </nav>
                  <div className="min-w-0">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <p className="text-[10px] font-black text-[#29353b]">{normalizedQuery ? "نتایج جست‌وجو" : category}</p>
                      <span className="text-[8px] text-[#929a9e]">{normalizedQuery ? "جست‌وجو در همهٔ دسته‌ها" : "نمایش محصولات"}</span>
                    </div>
                    <div className="max-h-[318px] space-y-2 overflow-y-auto pl-1 [scrollbar-width:thin]">
                      {visibleItems.map((item) => (
                        <article key={item.id} className={"overflow-hidden rounded-xl border bg-white p-2 shadow-[0_3px_12px_rgba(40,35,28,0.035)] " + (item.available ? "border-[#efe8de]" : "border-dashed border-[#d8d0c5] opacity-75")}>
                          <div className="flex items-start gap-2">
                            <div className="relative size-[58px] shrink-0 overflow-hidden rounded-lg bg-[#f0e8de]">
                              <Image src={item.image} alt={item.name} fill unoptimized sizes="58px" className="object-cover" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-start justify-between gap-1">
                                <h4 className="text-[9px] font-black leading-4 text-[#303b40]">{item.name}</h4>
                                {!item.available ? <span className="shrink-0 rounded-md bg-[#f0ece6] px-1.5 py-1 text-[7px] font-bold text-[#8a8178]">ناموجود</span> : item.badge ? <span className="shrink-0 rounded-md bg-[#fff0e7] px-1.5 py-1 text-[7px] font-bold text-[#bd6136]">{item.badge}</span> : null}
                              </div>
                              <p className="mt-1 line-clamp-2 text-[8px] leading-4 text-[#879096]">{item.description}</p>
                              <div className="mt-1.5 flex items-center justify-between gap-1">
                                <p className="text-[8px] font-black text-[#9e5733]">{money(item.price)} <span className="font-medium">تومان</span></p>
                                <button type="button" disabled={!item.available} onClick={() => openItem(item)} className="rounded-lg bg-[#fff0e7] px-2 py-1.5 text-[8px] font-black text-[#c15f32] transition hover:bg-[#e9783e] hover:text-white disabled:cursor-not-allowed disabled:bg-[#efede9] disabled:text-[#9a9892]">
                                  {item.available ? "جزئیات + " : "فعلاً نیست"}
                                </button>
                              </div>
                            </div>
                          </div>
                        </article>
                      ))}
                      {!visibleItems.length && (
                        <div className="rounded-xl bg-white p-4 text-center">
                          <p className="text-[9px] leading-5 text-[#899197]">برای این جست‌وجو یا فیلتر محصولی پیدا نشد.</p>
                          <button
                            type="button"
                            onClick={() => {
                              setQuery("");
                              setPriceRange("all");
                              setAvailableOnly(false);
                              setCategory(categories[0]);
                            }}
                            className="mt-2 text-[9px] font-black text-[#c16035]"
                          >
                            پاک کردن جست‌وجو و فیلترها
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <button type="button" onClick={() => setCartOpen(true)} className="mt-3 flex w-full items-center justify-between rounded-xl bg-[#202c32] px-4 py-3 text-white transition hover:bg-[#31434b]">
                  <span className="text-right"><span className="block text-[8px] text-white/60">سبد سفارش نمونه</span><span className="mt-0.5 block text-[10px] font-black">{cartCount} قلم · {money(cartTotal)} تومان</span></span>
                  <span className="rounded-full bg-[#e9783e] px-3 py-2 text-[8px] font-bold">مشاهده سبد</span>
                </button>
              </div>

              <div className="mx-auto mb-2 mt-0.5 h-1 w-24 rounded-full bg-[#c8cdd0]" />
            </div>
          </div>
        </div>
        {!compact && <p className="mt-5 text-center text-[10px] leading-6 text-[#989fa3]">برای دیدن بخش‌های دیگر، داخل صفحهٔ گوشی اسکرول کنید. این محیط نمایشی است.</p>}
      </div>

      {activeItem && (
        <div className="absolute inset-2 z-40 flex items-center justify-center rounded-[3rem] bg-[#172126]/65 p-4 backdrop-blur-sm">
          <section role="dialog" aria-modal="true" aria-label={"جزئیات " + activeItem.name} className="max-h-[calc(100%-1rem)] w-full max-w-[320px] overflow-y-auto rounded-[1.8rem] bg-white shadow-2xl">
            <div className="relative h-32">
              <Image src={activeItem.image} alt={activeItem.name} fill unoptimized sizes="320px" className="object-cover" />
              <button type="button" onClick={() => setActiveItem(null)} aria-label="بستن جزئیات" className="absolute left-3 top-3 grid size-8 place-items-center rounded-full bg-white/90 text-lg text-[#344149]">×</button>
            </div>
            <div className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div><h4 className="text-sm font-black text-[#27343a]">{activeItem.name}</h4><p className="mt-1 text-[10px] text-[#899197]">{activeItem.prep}</p></div>
                <p className="text-xs font-black text-[#a45d3b]">{money(activeItem.price)} تومان</p>
              </div>
              <p className="mt-3 text-xs leading-6 text-[#68737a]">{activeItem.description}</p>
              <div className="mt-4 flex items-center justify-between rounded-xl bg-[#f7f3ec] p-3">
                <span className="text-[10px] font-bold text-[#566168]">تعداد</span>
                <div className="flex items-center gap-3">
                  <button type="button" onClick={() => changeActiveQuantity(-1)} disabled={activeQuantity <= 1} aria-label="کم کردن تعداد" className="grid size-8 place-items-center rounded-full bg-white text-sm font-black disabled:opacity-40">−</button>
                  <span aria-live="polite" className="min-w-5 text-center text-xs font-black text-[#27343a]">{money(activeQuantity)}</span>
                  <button type="button" onClick={() => changeActiveQuantity(1)} disabled={activeQuantity >= 20} aria-label="افزایش تعداد" className="grid size-8 place-items-center rounded-full bg-white text-sm font-black text-[#bd6136] disabled:opacity-40">+</button>
                </div>
              </div>
              <label className="mt-4 block text-[10px] font-bold text-[#46525a]">
                یادداشت این غذا (اختیاری)
                <textarea value={noteDraft} onChange={(event) => setNoteDraft(event.target.value)} maxLength={240} rows={3} placeholder="اگر ویژگی خاصی می‌خواهید یا حساسیتی دارید، بنویسید..." className="mt-2 w-full resize-none rounded-xl border border-[#e9e1d7] bg-[#fffdfa] p-3 text-[10px] leading-5 outline-none focus:border-[#e9783e]" />
              </label>
              <button type="button" onClick={addActiveItem} className="mt-4 min-h-11 w-full rounded-xl bg-[#e9783e] text-xs font-black text-white transition hover:bg-[#d96530]">افزودن به سبد نمونه</button>
            </div>
          </section>
        </div>
      )}

      {cartOpen && (
        <div className="absolute inset-2 z-40 flex items-center justify-center rounded-[3rem] bg-[#172126]/65 p-3 backdrop-blur-sm">
          <section role="dialog" aria-modal="true" aria-label="سبد سفارش نمایشی" className="w-full max-w-[340px] rounded-[1.8rem] bg-white p-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-black text-[#27343a]">سبد سفارش نمونه</h4>
              <button type="button" onClick={() => setCartOpen(false)} aria-label="بستن سبد" className="grid size-8 place-items-center rounded-full bg-[#f5f1e9] text-lg">×</button>
            </div>
            <div className="mt-4 max-h-[330px] space-y-3 overflow-y-auto">
              {selectedCartItems.map((item) => (
                <div key={item.id} className="flex items-center gap-2 border-b border-[#f0ebe4] pb-3">
                  <div className="relative size-12 shrink-0 overflow-hidden rounded-lg"><Image src={item.image} alt="" fill unoptimized sizes="48px" className="object-cover" /></div>
                  <div className="min-w-0 flex-1"><p className="text-[10px] font-bold text-[#334149]">{item.name}</p><p className="mt-1 text-[9px] text-[#929a9e]">{cart[item.id]} × {money(item.price)}</p>{notes[item.id] && <p className="mt-1 line-clamp-1 text-[8px] text-[#9a6548]">یادداشت: {notes[item.id]}</p>}</div>
                  <div className="flex items-center gap-2"><button type="button" onClick={() => changeQuantity(item.id, -1)} aria-label={"کم کردن " + item.name} className="grid size-7 place-items-center rounded-full bg-[#f4eee6]">−</button><span className="text-xs font-black">{cart[item.id]}</span><button type="button" onClick={() => changeQuantity(item.id, 1)} aria-label={"افزودن " + item.name} className="grid size-7 place-items-center rounded-full bg-[#fff0e7] text-[#bd6136]">+</button></div>
                </div>
              ))}
              {!selectedCartItems.length && <p className="py-8 text-center text-xs text-[#929a9e]">هنوز محصولی انتخاب نشده است.</p>}
            </div>
            <div className="mt-4 flex items-center justify-between rounded-xl bg-[#f7f3ec] p-3"><span className="text-xs font-bold text-[#566168]">جمع نمونه</span><span className="text-sm font-black text-[#27343a]">{money(cartTotal)} تومان</span></div>
            <p className="mt-3 text-center text-[9px] leading-5 text-[#a0a5a7]">این سبد فقط برای نمایش تجربهٔ منو است و سفارش واقعی ثبت نمی‌کند.</p>
          </section>
        </div>
      )}
    </div>
  );
}
