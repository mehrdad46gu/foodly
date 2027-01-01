"use client";

import Image from "next/image";
import { useMemo, useState } from "react";

const categories = ["پیشنهادها", "نوشیدنی", "قهوه", "غذای اصلی", "صبحانه", "دسر"];
const items = [
  { id: 1, name: "لاته کاراملی", category: "پیشنهادها", price: "۱۲۵٬۰۰۰", description: "اسپرسو، شیر بخار داده‌شده و کارامل", image: "https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=700&q=85", tag: "محبوب" },
  { id: 2, name: "پاستا آلفردو", category: "پیشنهادها", price: "۲۸۵٬۰۰۰", description: "سس آلفردو، قارچ و پنیر پارمزان", image: "https://images.unsplash.com/photo-1645112411341-6c4fd023714a?auto=format&fit=crop&w=700&q=85", tag: "پیشنهاد سرآشپز" },
  { id: 3, name: "آیس لاته", category: "نوشیدنی", price: "۱۳۵٬۰۰۰", description: "اسپرسو تازه با شیر سرد و یخ", image: "https://images.unsplash.com/photo-1517701604599-bb29b565090c?auto=format&fit=crop&w=700&q=85", tag: "خنک و تازه" },
  { id: 4, name: "کاپوچینو", category: "قهوه", price: "۱۱۰٬۰۰۰", description: "اسپرسو با فوم شیر لطیف", image: "https://images.unsplash.com/photo-1534778101976-628275a6f7c5?auto=format&fit=crop&w=700&q=85", tag: "کلاسیک" },
  { id: 5, name: "برگر مخصوص نارنج", category: "غذای اصلی", price: "۳۲۰٬۰۰۰", description: "گوشت گریل‌شده، پنیر و سس مخصوص", image: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=700&q=85", tag: "ویژه" },
  { id: 6, name: "صبحانه انگلیسی", category: "صبحانه", price: "۲۶۰٬۰۰۰", description: "تخم‌مرغ، قارچ، لوبیا و نان تست", image: "https://images.unsplash.com/photo-1533089860892-a7c6f0a88666?auto=format&fit=crop&w=700&q=85", tag: "کامل" },
  { id: 7, name: "چیزکیک", category: "دسر", price: "۱۴۵٬۰۰۰", description: "چیزکیک خانگی با سس توت", image: "https://images.unsplash.com/photo-1533134242443-d4fd215305ad?auto=format&fit=crop&w=700&q=85", tag: "خانگی" },
];

export function InteractiveMenuShowcase({ compact = false }: { compact?: boolean }) {
  const [category, setCategory] = useState("پیشنهادها");
  const [cart, setCart] = useState<number[]>([]);
  const [query, setQuery] = useState("");
  const visibleItems = useMemo(() => items.filter((item) =>
    (category === "پیشنهادها" ? item.category === "پیشنهادها" : item.category === category) &&
    (item.name.includes(query) || item.description.includes(query))
  ), [category, query]);
  const shownItems = visibleItems.length ? visibleItems : items.filter((item) => item.name.includes(query));
  const count = cart.length;

  return (
    <div className={compact ? "mx-auto w-full max-w-[390px]" : "mx-auto grid w-full max-w-6xl items-center gap-12 lg:grid-cols-[0.9fr_1.1fr]"}>
      {!compact && (
        <div className="order-2 lg:order-1">
          <p className="text-xs font-black text-[#d86c37]">ویترین زندهٔ Foodly</p>
          <h2 className="mt-4 text-3xl font-black leading-[1.6] tracking-tight text-[#202a32] sm:text-4xl">منوی کافه را مثل یک اپلیکیشن واقعی تجربه کنید.</h2>
          <p className="mt-5 text-sm leading-8 text-[#737d85]">این فقط یک تصویر ثابت نیست. دسته‌بندی‌ها را عوض کنید، محصولات را جست‌وجو کنید و دکمهٔ افزودن را امتحان کنید؛ پیش‌نمایش داخل گوشی مانند منوی مشتری کار می‌کند.</p>
          <div className="mt-7 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#eee5db] bg-[#fffdfa] p-4"><p className="text-sm font-black text-[#303b40]">دسته‌بندی‌های مستقل</p><p className="mt-1 text-xs leading-6 text-[#879096]">نوشیدنی، قهوه، غذا، صبحانه و دسر</p></div>
            <div className="rounded-2xl border border-[#eee5db] bg-[#fffdfa] p-4"><p className="text-sm font-black text-[#303b40]">محصولات تصویری</p><p className="mt-1 text-xs leading-6 text-[#879096]">عکس، توضیحات، قیمت و برچسب محصول</p></div>
            <div className="rounded-2xl border border-[#eee5db] bg-[#fffdfa] p-4"><p className="text-sm font-black text-[#303b40]">جست‌وجوی منو</p><p className="mt-1 text-xs leading-6 text-[#879096]">پیدا کردن سریع محصول موردنظر</p></div>
            <div className="rounded-2xl border border-[#eee5db] bg-[#fffdfa] p-4"><p className="text-sm font-black text-[#303b40]">سبد سفارش نمایشی</p><p className="mt-1 text-xs leading-6 text-[#879096]">امتحان کردن تجربهٔ ثبت سفارش</p></div>
          </div>
          <p className="mt-5 text-xs leading-6 text-[#92999d]">اطلاعات، قیمت‌ها و نام «کافه نارنج» در این پیش‌نمایش نمونه هستند.</p>
        </div>
      )}

      <div className={compact ? "" : "order-1 mx-auto w-full max-w-[390px] lg:order-2"}>
        <div className="relative rounded-[3.2rem] border-[9px] border-[#202a30] bg-[#202a30] p-[5px] shadow-[0_35px_90px_rgba(28,38,43,0.24)]">
          <div className="absolute left-1/2 top-[10px] z-20 h-6 w-[108px] -translate-x-1/2 rounded-full bg-[#202a30]" />
          <div className="overflow-hidden rounded-[2.55rem] bg-[#fbf7f0]">
            <div className="relative h-[116px]">
              <Image src="https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=1000&q=85" alt="فضای کافه نارنج" fill sizes="390px" className="object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#1d292b]/75 via-[#1d292b]/15 to-transparent" />
              <div className="absolute bottom-3 right-4 text-white">
                <p className="text-[10px] font-semibold text-white/75">منوی دیجیتال</p>
                <h3 className="mt-1 text-xl font-black">کافه نارنج</h3>
              </div>
              <span className="absolute bottom-4 left-4 rounded-full bg-white/90 px-3 py-1 text-[9px] font-bold text-[#a45d3b]">میز ۰۴</span>
            </div>
            <div className="px-3 pb-4 pt-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-black text-[#26343a]">منوی کافه</p>
                <span className="rounded-full bg-[#f5e8dc] px-2.5 py-1 text-[9px] font-bold text-[#a45d3b]">نمونه تعاملی</span>
              </div>
              <label className="mt-3 flex items-center gap-2 rounded-xl border border-[#eee5db] bg-white px-3 py-2.5">
                <span className="text-sm text-[#9aa1a5]">⌕</span>
                <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="جست‌وجو در منو..." className="w-full bg-transparent text-right text-[11px] text-[#303b40] outline-none placeholder:text-[#a7adb0]" />
              </label>
              <div className="mt-3 flex gap-2 overflow-x-auto pb-2 [scrollbar-width:none]">
                {categories.map((item) => (
                  <button key={item} type="button" onClick={() => setCategory(item)} className={"shrink-0 rounded-full px-3 py-2 text-[10px] font-bold transition " + (category === item ? "bg-[#e9783e] text-white shadow-sm" : "bg-white text-[#68737a]")}>{item}</button>
                ))}
              </div>
              <div className="mt-1 flex items-center justify-between">
                <p className="text-[10px] font-black text-[#303b40]">{category}</p>
                <p className="text-[9px] text-[#9aa1a5]">{shownItems.length} محصول</p>
              </div>
              <div className="mt-2 max-h-[390px] space-y-2.5 overflow-y-auto pl-1 [scrollbar-width:thin]">
                {shownItems.map((item) => (
                  <article key={item.id} className="flex gap-3 rounded-2xl border border-[#f0e9df] bg-white p-2.5 shadow-[0_3px_12px_rgba(40,35,28,0.035)]">
                    <div className="relative h-[88px] w-[88px] shrink-0 overflow-hidden rounded-xl bg-[#f1e8dc]">
                      <Image src={item.image} alt={item.name} fill sizes="88px" className="object-cover" />
                      <span className="absolute bottom-1 right-1 rounded-md bg-white/90 px-1.5 py-0.5 text-[8px] font-bold text-[#a45d3b]">{item.tag}</span>
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
                      <div>
                        <h4 className="text-[11px] font-black text-[#303b40]">{item.name}</h4>
                        <p className="mt-1 line-clamp-2 text-[9px] leading-5 text-[#899197]">{item.description}</p>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[10px] font-black text-[#a45d3b]">{item.price} <span className="font-medium">تومان</span></p>
                        <button type="button" onClick={() => setCart((current) => [...current, item.id])} className="rounded-lg bg-[#fff0e7] px-2.5 py-1.5 text-[9px] font-black text-[#d96a34] transition hover:bg-[#e9783e] hover:text-white">+ افزودن</button>
                      </div>
                    </div>
                  </article>
                ))}
                {!shownItems.length && <p className="rounded-xl bg-white p-5 text-center text-xs text-[#899197]">محصولی پیدا نشد.</p>}
              </div>
              <div className="mt-3 flex items-center justify-between rounded-2xl bg-[#202c32] px-4 py-3 text-white">
                <div><p className="text-[9px] text-white/60">سبد سفارش نمایشی</p><p className="mt-0.5 text-xs font-black">{count} قلم انتخاب‌شده</p></div>
                <button type="button" onClick={() => setCart([])} className="rounded-full bg-white/10 px-3 py-2 text-[9px] font-bold text-white">پاک‌کردن سبد</button>
              </div>
            </div>
          </div>
        </div>
        {!compact && <p className="mt-4 text-center text-[10px] text-[#9aa1a5]">برای دیدن بخش‌های مختلف، داخل گوشی اسکرول کنید و دسته‌بندی‌ها را تغییر دهید.</p>}
      </div>
    </div>
  );
}
