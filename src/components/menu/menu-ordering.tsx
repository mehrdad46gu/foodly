"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type Category = { id: string; name: string; icon_key: string; sort_order: number };
type MenuItem = {
  id: string;
  category_id: string;
  name: string;
  description: string;
  price_toman: number;
  image_url: string | null;
  is_available: boolean;
  sort_order: number;
  sales_count: number;
};
type CartLine = { lineId: string; itemId: string; quantity: number; note: string };
type OrderAttempt = { idempotencyKey: string; accessToken: string };
type PersistedCart = {
  version: 2;
  savedAt: number;
  cart: CartLine[];
  attempt: OrderAttempt | null;
};

const cartStorageKey = (qrToken: string) => "foodly-cart-v1:" + qrToken;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const accessTokenPattern = /^[a-f0-9]{64}$/i;

function readPersistedCart(raw: string | null): PersistedCart | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as {
      version?: unknown;
      savedAt?: unknown;
      cart?: unknown;
      attempt?: unknown;
    };
    if (
      (value.version !== 1 && value.version !== 2) ||
      typeof value.savedAt !== "number" ||
      !Number.isFinite(value.savedAt) ||
      Date.now() - value.savedAt > 7 * 24 * 60 * 60 * 1000 ||
      !Array.isArray(value.cart) ||
      value.cart.length > 30
    ) return null;

    const cart: CartLine[] = [];
    value.cart.forEach((line, index) => {
      if (!line || typeof line !== "object") return;
      const candidate = line as Record<string, unknown>;
      if (
        typeof candidate.itemId !== "string" ||
        !uuidPattern.test(candidate.itemId) ||
        !Number.isInteger(candidate.quantity) ||
        Number(candidate.quantity) < 1 ||
        Number(candidate.quantity) > 50 ||
        typeof candidate.note !== "string" ||
        candidate.note.length > 300
      ) return;

      cart.push({
        lineId: typeof candidate.lineId === "string" && candidate.lineId.length <= 100
          ? candidate.lineId
          : "legacy-" + candidate.itemId + "-" + index,
        itemId: candidate.itemId,
        quantity: Number(candidate.quantity),
        note: candidate.note,
      });
    });

    const rawAttempt = value.attempt as Partial<OrderAttempt> | null;
    const attempt = rawAttempt &&
      typeof rawAttempt.idempotencyKey === "string" &&
      uuidPattern.test(rawAttempt.idempotencyKey) &&
      typeof rawAttempt.accessToken === "string" &&
      accessTokenPattern.test(rawAttempt.accessToken)
      ? {
          idempotencyKey: rawAttempt.idempotencyKey,
          accessToken: rawAttempt.accessToken,
        }
      : null;

    return { version: 2, savedAt: value.savedAt, cart, attempt };
  } catch {
    return null;
  }
}

type Props = {
  qrToken: string;
  tableLabel: string;
  orderingEnabled: boolean;
  hasTableAccess: boolean;
  isOpen: boolean;
  categories: Category[];
  items: MenuItem[];
  dark: boolean;
  mutedClass: string;
  cardClass: string;
  accentClass: string;
  previewMode?: boolean;
};

const toman = (value: number) => new Intl.NumberFormat("fa-IR").format(value) + " تومان";
const orderHistoryStorageKey = "foodly-orders-index:v1";

function iranianPhone(value: string) {
  const translated = value
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
  const clean = translated.trim().replace(/[\s()-]/g, "");
  if (clean.startsWith("+")) return /^\+[1-9][0-9]{7,14}$/.test(clean) ? clean : null;
  const digits = clean.replace(/\D/g, "");
  if (digits.startsWith("0098") && digits.length === 14) return "+98" + digits.slice(4);
  if (digits.startsWith("98") && digits.length === 12) return "+" + digits;
  if (digits.startsWith("09") && digits.length === 11) return "+98" + digits.slice(1);
  if (digits.startsWith("9") && digits.length === 10) return "+98" + digits;
  return null;
}

function randomToken() {
  const bytes = new Uint8Array(32);
  window.crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function MenuOrdering({
  qrToken,
  tableLabel,
  orderingEnabled,
  hasTableAccess,
  isOpen,
  categories,
  items,
  dark,
  mutedClass,
  cardClass,
  accentClass,
  previewMode = false,
}: Props) {
  const router = useRouter();
  const [cart, setCart] = useState<CartLine[]>([]);
  const [isCartOpen, setCartOpen] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [orderNote, setOrderNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState<OrderAttempt | null>(null);
  const [cartReady, setCartReady] = useState(false);
  const [previewOrderComplete, setPreviewOrderComplete] = useState(false);

  useEffect(() => {
    if (previewMode) {
      setCart([]);
      setAttempt(null);
      setCartReady(true);
      return;
    }
    let active = true;
    const timer = window.setTimeout(() => {
      if (!active) return;
      try {
        const storageKey = cartStorageKey(qrToken);
        const raw = window.localStorage.getItem(storageKey);
        const saved = readPersistedCart(raw);
        if (!saved) {
          window.localStorage.removeItem(storageKey);
          setCart([]);
          setAttempt(null);
        } else {
          const availableIds = new Set(items.filter((item) => item.is_available).map((item) => item.id));
          setCart(saved.cart.filter((line) => availableIds.has(line.itemId)));
          setAttempt(saved.attempt);
        }
      } catch {
        setCart([]);
        setAttempt(null);
        setError("ذخیره‌سازی محلی این مرورگر در دسترس نیست.");
      }
      setCartReady(true);
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [qrToken, items, previewMode]);

  useEffect(() => {
    if (!cartReady || previewMode) return;
    const timer = window.setTimeout(() => {
      const storageKey = cartStorageKey(qrToken);
      try {
        if (cart.length === 0 && attempt === null) {
          window.localStorage.removeItem(storageKey);
        } else {
          const saved: PersistedCart = {
            version: 2,
            savedAt: Date.now(),
            cart,
            attempt,
          };
          window.localStorage.setItem(storageKey, JSON.stringify(saved));
        }
      } catch {
        setError("ذخیره سبد خرید ممکن نشد. فضای ذخیره‌سازی مرورگر را بررسی کنید.");
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [cart, attempt, cartReady, qrToken, previewMode]);

  const itemsByCategory = useMemo(() => {
    const grouped = new Map<string, MenuItem[]>();
    for (const category of categories) grouped.set(category.id, []);

    for (const item of items) {
      grouped.get(item.category_id)?.push(item);
    }

    for (const groupedItems of grouped.values()) {
      groupedItems.sort((a, b) => {
        const availableOrder = Number(b.is_available) - Number(a.is_available);
        return availableOrder || a.sort_order - b.sort_order;
      });
    }

    return grouped;
  }, [categories, items]);

  const quantitiesByItem = useMemo(() => {
    const quantities = new Map<string, number>();
    for (const line of cart) {
      quantities.set(line.itemId, (quantities.get(line.itemId) ?? 0) + line.quantity);
    }
    return quantities;
  }, [cart]);

  const pricesByItem = useMemo(
    () => new Map(items.map((item) => [item.id, item.price_toman])),
    [items],
  );

  const totalQuantity = useMemo(() => cart.reduce((sum, line) => sum + line.quantity, 0), [cart]);
  const totalPrice = useMemo(() => cart.reduce(
    (sum, line) => sum + (pricesByItem.get(line.itemId) ?? 0) * line.quantity,
    0,
  ), [cart, pricesByItem]);

  function add(itemId: string) {
    if (previewMode) setPreviewOrderComplete(false);
    setCart((current) => {
      const existing = current.find((line) => line.itemId === itemId && line.note.trim() === "");
      if (existing) {
        if (existing.quantity >= 50) return current;
        return current.map((line) =>
          line.lineId === existing.lineId
            ? { ...line, quantity: line.quantity + 1 }
            : line
        );
      }

      if (current.length >= 30) return current;
      return [
        ...current,
        { lineId: window.crypto.randomUUID(), itemId, quantity: 1, note: "" },
      ];
    });
  }

  function changeQuantity(lineId: string, delta: number) {
    setCart((current) => {
      const target = current.find((line) => line.lineId === lineId);
      if (!target || (delta > 0 && target.quantity >= 50)) return current;
      return current
        .map((line) => line.lineId === lineId
          ? { ...line, quantity: line.quantity + delta }
          : line)
        .filter((line) => line.quantity > 0);
    });
  }

  function changeItemQuantity(itemId: string, delta: number) {
    if (delta > 0) {
      add(itemId);
      return;
    }

    setCart((current) => {
      const target = [...current].reverse().find((line) => line.itemId === itemId);
      if (!target) return current;
      if (target.quantity <= 1) {
        return current.filter((line) => line.lineId !== target.lineId);
      }
      return current.map((line) =>
        line.lineId === target.lineId
          ? { ...line, quantity: line.quantity - 1 }
          : line
      );
    });
  }

  function changeNote(lineId: string, note: string) {
    const normalizedNote = note.trim();
    const target = cart.find((line) => line.lineId === lineId);
    const duplicate = target && cart.find((line) =>
      line.lineId !== lineId &&
      line.itemId === target.itemId &&
      line.note.trim() === normalizedNote
    );

    if (target && duplicate && duplicate.quantity + target.quantity > 50) {
      setError("برای یک غذا با یک یادداشت، حداکثر تعداد ۵۰ است.");
      return;
    }

    setCart((current) => {
      const currentTarget = current.find((line) => line.lineId === lineId);
      if (!currentTarget) return current;
      const currentDuplicate = current.find((line) =>
        line.lineId !== lineId &&
        line.itemId === currentTarget.itemId &&
        line.note.trim() === normalizedNote
      );

      if (currentDuplicate && currentDuplicate.quantity + currentTarget.quantity <= 50) {
        return current
          .filter((line) => line.lineId !== lineId)
          .map((line) => line.lineId === currentDuplicate.lineId
            ? { ...line, quantity: line.quantity + currentTarget.quantity, note: normalizedNote }
            : line);
      }

      return current.map((line) => line.lineId === lineId
        ? { ...line, note: normalizedNote }
        : line);
    });
  }

  async function submitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (previewMode) {
      setPreviewOrderComplete(true);
      setCart([]);
      return;
    }
    const name = customerName.trim();
    const phoneE164 = iranianPhone(phone);
    if (name.length < 2 || name.length > 80) {
      setError("نام باید بین ۲ تا ۸۰ نویسه باشد.");
      return;
    }
    if (!phoneE164) {
      setError("شماره همراه را به شکل ۰۹۱۲۳۴۵۶۷۸۹ وارد کنید.");
      return;
    }
    if (!cartReady) {
      setError("سبد خرید هنوز در حال بازیابی است. دوباره تلاش کنید.");
      return;
    }
    if (!cart.length || cart.length > 30) {
      setError("سبد خرید خالی یا بیش از حد بزرگ است.");
      return;
    }
    if (orderNote.length > 500 || cart.some((line) => line.note.length > 300)) {
      setError("یادداشت سفارش یا غذا بیش از حد طولانی است.");
      return;
    }

    const credentials = attempt ?? { idempotencyKey: window.crypto.randomUUID(), accessToken: randomToken() };
    try {
      const saved: PersistedCart = {
        version: 2,
        savedAt: Date.now(),
        cart,
        attempt: credentials,
      };
      window.localStorage.setItem(cartStorageKey(qrToken), JSON.stringify(saved));
    } catch {
      setError("برای جلوگیری از ثبت سفارش تکراری، ابتدا باید امکان ذخیره امن سبد در مرورگر فراهم شود.");
      return;
    }
    setAttempt(credentials);
    setSubmitting(true);

    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          qrToken,
          idempotencyKey: credentials.idempotencyKey,
          customerAccessToken: credentials.accessToken,
          customerName: name,
          customerPhoneE164: phoneE164,
          orderNote: orderNote.trim(),
          items: cart.map((line) => ({
            menu_item_id: line.itemId,
            quantity: line.quantity,
            note: line.note.trim(),
          })),
        }),
      });
      const result = await response.json() as { order?: { order_id: string }; error?: string };
      if (!response.ok || !result.order?.order_id) {
        setError(result.error ?? "ثبت سفارش ممکن نشد. دوباره تلاش کنید.");
        return;
      }
      try {
        window.localStorage.setItem("foodly-order:" + result.order.order_id, credentials.accessToken);
        try {
          const rawHistory = window.localStorage.getItem(orderHistoryStorageKey);
          const parsed = rawHistory ? JSON.parse(rawHistory) as unknown : [];
          const previousIds = Array.isArray(parsed)
            ? parsed.filter((id): id is string => typeof id === "string" && uuidPattern.test(id))
            : [];
          const nextIds = [...new Set([...previousIds, result.order.order_id])].slice(-50);
          window.localStorage.setItem(orderHistoryStorageKey, JSON.stringify(nextIds));
        } catch {
          // The order token is still saved; OTP recovery can rebuild the local index.
        }
        window.localStorage.removeItem(cartStorageKey(qrToken));
      } catch {
        setError("سفارش ثبت شده است، اما ذخیره کد پیگیری در مرورگر انجام نشد. برای بازیابی دوباره از شماره همراه استفاده کنید.");
        return;
      }
      setCart([]);
      setAttempt(null);
      router.push("/order/" + result.order.order_id);
    } catch {
      setError("ارتباط با سرور برقرار نشد. پس از بررسی اینترنت دوباره تلاش کنید.");
    } finally {
      setSubmitting(false);
    }
  }

  return <>
    <div className="space-y-10 py-8 sm:py-10">
      {categories.map((category) => {
        const grouped = itemsByCategory.get(category.id) ?? [];
        if (!grouped.length) return null;
        return <section key={category.id} id={"category-" + category.id} className="scroll-mt-24">
          <div className="mb-4 flex items-end justify-between">
            <div><p className={"text-[10px] font-bold " + accentClass}>انتخاب شما</p><h2 className="mt-1 text-xl font-black">{category.name}</h2></div>
            <span className={"text-[10px] " + mutedClass}>{grouped.length} مورد</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {grouped.map((item) => {
              const itemQuantity = quantitiesByItem.get(item.id) ?? 0;
              return <article key={item.id} className={"overflow-hidden rounded-2xl border transition " + cardClass + (!item.is_available ? " opacity-70" : " hover:-translate-y-0.5 hover:shadow-lg")}>
                {item.image_url ? <img src={item.image_url} alt={item.name} loading="lazy" decoding="async" fetchPriority="low" className="h-40 w-full object-cover sm:h-44" /> : <div className={"grid h-32 place-items-center text-3xl " + (dark ? "bg-white/5 text-white/20" : "bg-[#f5eee5] text-[#d3a17e]")}>✳</div>}
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2"><h3 className="text-sm font-black">{item.name}</h3>{!item.is_available && <span className="shrink-0 rounded-full bg-[#f4e8e2] px-2 py-1 text-[9px] font-bold text-[#a75d43]">ناموجود</span>}</div>
                  {item.description && <p className={"mt-2 min-h-10 text-[11px] leading-6 " + mutedClass}>{item.description}</p>}
                  <div className="mt-4 flex items-center justify-between border-t border-current/10 pt-3">
                    <strong className={"text-xs " + accentClass}>{toman(Number(item.price_toman))}</strong>
                    {orderingEnabled && isOpen && item.is_available ? (
                      itemQuantity > 0 ? <div className="flex items-center gap-3"><button type="button" aria-label="کم کردن تعداد" onClick={() => changeItemQuantity(item.id, -1)} className="grid size-8 place-items-center rounded-lg border border-current/15 font-black">−</button><span className="min-w-4 text-center text-xs font-black">{itemQuantity}</span><button type="button" aria-label="افزودن تعداد" disabled={!cartReady} onClick={() => add(item.id)} className="grid size-8 place-items-center rounded-lg bg-[#f0783c] font-black text-white">+</button></div>
                      : <button type="button" disabled={!cartReady} onClick={() => add(item.id)} className="min-h-9 rounded-xl bg-[#f0783c] px-4 text-[11px] font-black text-white transition hover:bg-[#df6b34]">افزودن به سبد</button>
                    ) : <span className={"text-[10px] " + mutedClass}>{!item.is_available ? "فعلاً قابل سفارش نیست" : !hasTableAccess ? "برای سفارش QR میز را اسکن کنید" : !orderingEnabled ? "ثبت سفارش غیرفعال است" : "خارج از ساعت سفارش"}</span>}
                  </div>
                </div>
              </article>;
            })}
          </div>
        </section>;
      })}
    </div>

    {orderingEnabled && isOpen && totalQuantity > 0 && <button type="button" onClick={() => setCartOpen(true)} className={(previewMode ? "absolute bottom-4 left-4 right-4" : "fixed bottom-4 left-4 right-4 sm:bottom-6") + " z-30 mx-auto flex max-w-xl items-center justify-between rounded-2xl bg-[#202a32] px-5 py-4 text-white shadow-[0_16px_50px_rgba(20,30,40,.28)]"}>
      <span className="flex items-center gap-3"><span className="grid size-8 place-items-center rounded-xl bg-white/10 text-xs font-black">{totalQuantity}</span><span className="text-sm font-black">مشاهده سبد خرید</span></span>
      <span className="text-xs font-bold text-[#ffb58f]">{toman(totalPrice)}</span>
    </button>}

    {isCartOpen && <div className={(previewMode ? "absolute inset-0" : "fixed inset-0") + " z-50 flex items-end justify-center bg-[#101820]/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"} role="dialog" aria-modal="true" aria-labelledby="cart-title">
      <button type="button" aria-label="بستن سبد خرید" onClick={() => setCartOpen(false)} className="absolute inset-0 cursor-default" />
      <section className={"relative " + (previewMode ? "max-h-full" : "max-h-[92vh]") + " w-full max-w-xl overflow-y-auto rounded-t-[1.7rem] bg-white p-5 text-[#202a32] shadow-2xl sm:rounded-[1.7rem] sm:p-7"}>
        <div className="flex items-start justify-between gap-3 border-b border-[#eee8df] pb-4">
          <div><p className="text-[10px] font-bold text-[#d66b37]">میز {tableLabel}</p><h2 id="cart-title" className="mt-1 text-xl font-black">تکمیل سفارش</h2></div>
          <button type="button" onClick={() => setCartOpen(false)} className="grid size-9 place-items-center rounded-xl bg-[#f6f2ec] text-lg">×</button>
        </div>
        <form onSubmit={submitOrder} className="mt-4 space-y-4">
          <div className="space-y-3">
            {cart.map((line) => {
              const item = items.find((entry) => entry.id === line.itemId);
              if (!item) return null;
              return <div key={line.lineId} className="rounded-xl border border-[#eee8df] p-3">
                <div className="flex items-center justify-between gap-3"><div className="min-w-0"><p className="truncate text-sm font-bold">{item.name}</p><p className="mt-1 text-[10px] text-[#8b9499]">{toman(Number(item.price_toman))}</p></div>
                  <div className="flex shrink-0 items-center gap-2"><button type="button" onClick={() => changeQuantity(line.lineId, -1)} className="grid size-8 place-items-center rounded-lg bg-[#f6f2ec]">−</button><span className="min-w-4 text-center text-xs font-black">{line.quantity}</span><button type="button" onClick={() => changeQuantity(line.lineId, 1)} className="grid size-8 place-items-center rounded-lg bg-[#fff0e6] text-[#bd5b2e]">+</button></div>
                </div>
                <label className="mt-3 block text-[10px] font-bold text-[#68747b]">یادداشت این غذا (اختیاری)</label>
                <input value={line.note} onChange={(event) => changeNote(line.lineId, event.target.value)} maxLength={300} placeholder="مثلاً بدون پیاز یا با سس جداگانه" className="mt-1 min-h-10 w-full rounded-lg border border-[#eee8df] px-3 text-xs outline-none focus:border-[#f0783c]" />
              </div>;
            })}
          </div>
          <div className="rounded-xl bg-[#fbf7f1] p-4">
            <div className="flex items-center justify-between text-xs"><span className="text-[#7e898f]">جمع کل</span><strong className="text-base font-black">{toman(totalPrice)}</strong></div>
          </div>
          {previewMode ? (
            <div className="rounded-xl border border-[#dce9dc] bg-[#f1f7f0] p-4 text-xs leading-6 text-[#507257]">
              این نسخه، پیش‌نمایش همان منوی مشتری است. با تأیید، فقط نتیجهٔ نمایشی نشان داده می‌شود و هیچ اطلاعاتی ذخیره یا به رستوران ارسال نخواهد شد.
            </div>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-[11px] font-bold text-[#58656d]">نام شما<input required minLength={2} maxLength={80} value={customerName} onChange={(event) => setCustomerName(event.target.value)} className="mt-2 min-h-11 w-full rounded-xl border border-[#e9e3da] px-3 text-sm font-normal outline-none focus:border-[#f0783c]" placeholder="نام و نام خانوادگی" /></label>
                <label className="text-[11px] font-bold text-[#58656d]">شماره همراه<input required inputMode="tel" value={phone} onChange={(event) => setPhone(event.target.value)} className="mt-2 min-h-11 w-full rounded-xl border border-[#e9e3da] px-3 text-left text-sm font-normal outline-none focus:border-[#f0783c]" dir="ltr" placeholder="09123456789" /></label>
              </div>
              <label className="block text-[11px] font-bold text-[#58656d]">توضیح کلی سفارش (اختیاری)<textarea value={orderNote} onChange={(event) => setOrderNote(event.target.value)} maxLength={500} rows={2} className="mt-2 w-full rounded-xl border border-[#e9e3da] p-3 text-sm font-normal outline-none focus:border-[#f0783c]" placeholder="نکته‌ای که لازم است صندوق‌دار بداند" /></label>
            </>
          )}
          {previewMode && previewOrderComplete && <p role="status" className="rounded-xl border border-[#dce9dc] bg-[#f1f7f0] p-4 text-xs leading-6 text-[#507257]">تأیید نمایشی انجام شد. در دنیای واقعی، سفارش از همین بخش برای مجموعه ارسال می‌شود؛ این پیش‌نمایش سفارشی ثبت نکرده است.</p>}
          {error && <p role="alert" className="rounded-xl bg-[#fff0e9] p-3 text-xs leading-6 text-[#a64c2a]">{error}</p>}
          {(!previewMode || !previewOrderComplete) && <button disabled={submitting || (!previewMode && (!cart.length || !cartReady))} type="submit" className="min-h-12 w-full rounded-xl bg-[#f0783c] px-5 text-sm font-black text-white transition hover:bg-[#df6b34] disabled:cursor-not-allowed disabled:opacity-60">{previewMode ? "نمایش تأیید سفارش نمونه" : submitting ? "در حال ثبت سفارش..." : "ثبت سفارش نهایی"}</button>}
          {!previewMode && <p className="text-center text-[10px] leading-6 text-[#9aa1a4]">پس از ثبت، امکان ویرایش یا لغو سفارش از سمت مشتری وجود ندارد.</p>}
        </form>
      </section>
    </div>}
  </>;
}
