"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type NotificationCategory =
  | "new_order"
  | "station_assignment"
  | "all_items_ready"
  | "table_released"
  | "low_stock"
  | "new_review"
  | "review_reported";

type FoodlyNotification = {
  id: string;
  category: NotificationCategory;
  title: string;
  body: string;
  href: string;
  related_record_id: string | null;
  created_at: string;
  read_at: string | null;
};

type CategoryPreference = { enabled: boolean; sound_enabled: boolean };
type NotificationResponse = {
  items: FoodlyNotification[];
  unreadCount: number;
  mutedAll: boolean;
  preferences: Partial<Record<NotificationCategory, CategoryPreference>>;
};

const defaults: Record<NotificationCategory, CategoryPreference> = {
  new_order: { enabled: true, sound_enabled: true },
  station_assignment: { enabled: true, sound_enabled: true },
  all_items_ready: { enabled: true, sound_enabled: true },
  table_released: { enabled: true, sound_enabled: true },
  low_stock: { enabled: true, sound_enabled: true },
  new_review: { enabled: true, sound_enabled: true },
  review_reported: { enabled: true, sound_enabled: true },
};

const labels: Record<NotificationCategory, string> = {
  new_order: "سفارش جدید",
  station_assignment: "ارجاع سفارش به ایستگاه",
  all_items_ready: "آماده‌شدن همهٔ اقلام",
  table_released: "آزادشدن میز",
  low_stock: "هشدار موجودی انبار",
  new_review: "نظر جدید مشتری",
  review_reported: "گزارش نظر مشتری",
};

const categoryList: NotificationCategory[] = [
  "new_order",
  "all_items_ready",
  "table_released",
  "low_stock",
  "new_review",
  "review_reported",
];

function playAlert() {
  try {
    const AudioContextConstructor = window.AudioContext;
    if (!AudioContextConstructor) return;
    const context = new AudioContextConstructor();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.12, context.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.24);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.25);
    oscillator.onended = () => { void context.close(); };
  } catch {
    // Sound may be blocked until the browser receives a user gesture.
  }
}

function dateLabel(value: string) {
  return new Intl.DateTimeFormat("fa-IR", {
    timeZone: "Asia/Tehran",
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

export function NotificationCenter({ role }: { role: string }) {
  const [items, setItems] = useState<FoodlyNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [preferences, setPreferences] = useState(defaults);
  const [mutedAll, setMutedAll] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");
  const [open, setOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const seenIds = useRef<Set<string> | null>(null);
  const polling = useRef(false);

  const isStation = role === "station";
  const visibleCategories = useMemo(
    () => isStation
      ? ["station_assignment"] as NotificationCategory[]
      : role === "manager"
        ? categoryList
        : categoryList.filter((category) => category !== "new_review" && category !== "review_reported"),
    [isStation, role],
  );

  const loadNotifications = useCallback(async () => {
    if (polling.current) return;
    polling.current = true;
    try {
      const response = await fetch("/api/dashboard/notifications", {
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      if (!response.ok) return;
      const result = await response.json() as NotificationResponse;
      if (!Array.isArray(result.items)) return;

      const normalizedPreferences = { ...defaults };
      for (const category of Object.keys(defaults) as NotificationCategory[]) {
        const saved = result.preferences?.[category];
        if (saved) {
          normalizedPreferences[category] = {
            enabled: saved.enabled !== false,
            sound_enabled: saved.sound_enabled !== false,
          };
        }
      }

      const previous = seenIds.current;
      if (previous !== null) {
        const fresh = result.items.filter((item) => !previous.has(item.id));
        for (const item of fresh) {
          const preference = normalizedPreferences[item.category];
          if (result.mutedAll || !preference?.enabled) continue;
          if (preference.sound_enabled) playAlert();
          if (
            document.visibilityState === "hidden"
            && "Notification" in window
            && window.Notification.permission === "granted"
          ) {
            try {
              new window.Notification(item.title, {
                body: item.body,
                tag: "foodly-notification:" + item.id,
              });
            } catch {
              // Browser notification support varies by device.
            }
          }
        }
      }

      const currentIds = new Set(result.items.map((item) => item.id));
      for (const id of previous ?? []) {
        if (currentIds.size < 500) currentIds.add(id);
      }
      if (currentIds.size > 500) {
        seenIds.current = new Set([...currentIds].slice(-350));
      } else {
        seenIds.current = currentIds;
      }

      setItems(result.items);
      setUnreadCount(Number.isFinite(result.unreadCount) ? result.unreadCount : 0);
      setPreferences(normalizedPreferences);
      setMutedAll(result.mutedAll === true);
      setError("");
    } catch {
      setError("اتصال به مرکز اعلان‌ها موقتاً برقرار نشد.");
    } finally {
      polling.current = false;
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPermission("Notification" in window ? window.Notification.permission : "unsupported");
      void loadNotifications();
    }, 0);
    const interval = window.setInterval(() => { void loadNotifications(); }, 10000);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(interval);
    };
  }, [loadNotifications]);

  async function sendAction(payload: Record<string, unknown>) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/dashboard/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        setError("ذخیرهٔ تغییر انجام نشد. دوباره تلاش کنید.");
        return false;
      }
      await loadNotifications();
      return true;
    } catch {
      setError("ارتباط با سرور برقرار نشد.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function markRead(id: string) {
    await sendAction({ action: "mark_read", notificationId: id });
  }

  async function markAllRead() {
    await sendAction({ action: "mark_all_read" });
  }

  async function setCategoryPreference(
    category: NotificationCategory,
    key: "enabled" | "sound_enabled",
    value: boolean,
  ) {
    const current = preferences[category];
    const next = { ...current, [key]: value };
    setPreferences((existing) => ({ ...existing, [category]: next }));
    const saved = await sendAction({
      action: "set_preference",
      category,
      enabled: next.enabled,
      soundEnabled: next.sound_enabled,
    });
    if (!saved) setPreferences((existing) => ({ ...existing, [category]: current }));
  }

  async function toggleMuteAll() {
    const next = !mutedAll;
    setMutedAll(next);
    const saved = await sendAction({ action: "set_all_muted", muted: next });
    if (!saved) setMutedAll(!next);
  }

  async function enableBrowserNotifications() {
    if (!("Notification" in window)) {
      setPermission("unsupported");
      return;
    }
    const next = await window.Notification.requestPermission();
    setPermission(next);
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => { setOpen((value) => !value); setSettingsOpen(false); }}
        aria-label={"اعلان‌ها، " + unreadCount + " خوانده‌نشده"}
        aria-expanded={open}
        className="relative grid size-10 place-items-center rounded-xl border border-[#eee2d8] bg-white text-[#35424a] transition hover:bg-[#fff7f1]"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 fill-none stroke-current" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
          <path d="M10 21h4" />
        </svg>
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-[#d66b37] px-1 text-center text-[10px] font-black leading-5 text-white">
            {unreadCount > 99 ? "۹۹+" : unreadCount.toLocaleString("fa-IR")}
          </span>
        )}
      </button>

      {open && (
        <section
          aria-label="مرکز اعلان‌ها"
          className="absolute right-0 top-12 z-50 w-[min(92vw,390px)] overflow-hidden rounded-2xl border border-[#e9e1d7] bg-white shadow-[0_20px_60px_rgba(32,42,50,0.18)]"
        >
          <header className="flex items-center justify-between gap-3 border-b border-[#f0ebe4] p-4">
            <div>
              <h2 className="text-sm font-black text-[#26333b]">اعلان‌ها</h2>
              <p className="mt-1 text-[10px] text-[#92999e]">{unreadCount.toLocaleString("fa-IR")} اعلان خوانده‌نشده</p>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={busy || unreadCount === 0}
                onClick={() => { void markAllRead(); }}
                className="rounded-lg px-2.5 py-2 text-[10px] font-bold text-[#b05d35] hover:bg-[#fff4ec] disabled:opacity-40"
              >
                خواندن همه
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen((value) => !value)}
                aria-label="تنظیمات اعلان‌ها"
                className="grid size-9 place-items-center rounded-lg border border-[#eee7de] text-[#65717a] hover:bg-[#faf7f2]"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4 fill-none stroke-current" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z" />
                  <path d="m19.4 15 .1.1a1.8 1.8 0 0 1-2.5 2.5l-.1-.1a1.8 1.8 0 0 0-3 .9v.2a1.8 1.8 0 0 1-3.6 0v-.2a1.8 1.8 0 0 0-3-.9l-.1.1a1.8 1.8 0 0 1-2.5-2.5l.1-.1a1.8 1.8 0 0 0-.9-3h-.2a1.8 1.8 0 0 1 0-3.6h.2a1.8 1.8 0 0 0 .9-3l-.1-.1a1.8 1.8 0 0 1 2.5-2.5l.1.1a1.8 1.8 0 0 0 3-.9v-.2a1.8 1.8 0 0 1 3.6 0v.2a1.8 1.8 0 0 0 3 .9l.1-.1a1.8 1.8 0 0 1 2.5 2.5l-.1.1a1.8 1.8 0 0 0 .9 3h.2a1.8 1.8 0 0 1 0 3.6h-.2a1.8 1.8 0 0 0-.9 3Z" />
                </svg>
              </button>
              <button
                type="button"
                onClick={() => { setOpen(false); setSettingsOpen(false); }}
                aria-label="بستن اعلان‌ها"
                className="grid size-9 place-items-center rounded-lg text-[#92999e] hover:bg-[#f5f2ed]"
              >
                ×
              </button>
            </div>
          </header>

          {settingsOpen ? (
            <div className="max-h-[65vh] space-y-4 overflow-y-auto p-4">
              <div className="flex items-center justify-between gap-3 rounded-xl bg-[#f8f5ef] p-3">
                <div>
                  <p className="text-xs font-black text-[#35424a]">بی‌صداکردن همه</p>
                  <p className="mt-1 text-[10px] text-[#899197]">اعلان مرورگر و صدا را متوقف می‌کند؛ فهرست اعلان‌ها باقی می‌ماند.</p>
                </div>
                <input
                  aria-label="بی‌صداکردن همه اعلان‌ها"
                  type="checkbox"
                  checked={mutedAll}
                  disabled={busy}
                  onChange={() => { void toggleMuteAll(); }}
                  className="size-4 accent-[#d66b37]"
                />
              </div>

              <div className="space-y-3">
                <div><h3 className="text-xs font-black text-[#35424a]">تنظیمات هر رویداد</h3><p className="mt-1 text-[10px] leading-5 text-[#92999e]">خاموش‌کردن یک دسته، هشدار مرورگر و صدای همان رویداد را متوقف می‌کند؛ سابقهٔ آن در فهرست اعلان‌ها باقی می‌ماند.</p></div>
                {visibleCategories.map((category) => (
                  <div key={category} className="rounded-xl border border-[#eee8df] p-3">
                    <p className="text-xs font-bold text-[#39464e]">{labels[category]}</p>
                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
                      <label className="flex items-center gap-2 text-[10px] text-[#69757c]">
                        <input
                          type="checkbox"
                          checked={preferences[category].enabled}
                          disabled={busy}
                          onChange={(event) => { void setCategoryPreference(category, "enabled", event.target.checked); }}
                          className="accent-[#d66b37]"
                        />
                        اعلان فعال
                      </label>
                      <label className="flex items-center gap-2 text-[10px] text-[#69757c]">
                        <input
                          type="checkbox"
                          checked={preferences[category].sound_enabled}
                          disabled={busy || !preferences[category].enabled}
                          onChange={(event) => { void setCategoryPreference(category, "sound_enabled", event.target.checked); }}
                          className="accent-[#d66b37]"
                        />
                        صدای اعلان
                      </label>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => { void enableBrowserNotifications(); }}
                className="w-full rounded-xl border border-[#eadfd3] bg-white px-3 py-3 text-[11px] font-bold text-[#9b5b39] hover:bg-[#fff8f2]"
              >
                {permission === "granted" ? "اعلان مرورگر فعال است"
                  : permission === "denied" ? "اجازه اعلان در تنظیمات مرورگر مسدود است"
                    : permission === "unsupported" ? "این مرورگر اعلان را پشتیبانی نمی‌کند"
                      : "فعال‌کردن اعلان مرورگر"}
              </button>
              <p className="text-[10px] leading-5 text-[#969da1]">
                اعلان مرورگر تا وقتی پنل باز است و اتصال برقرار است بررسی می‌شود؛ پس از بسته‌شدن مرورگر، اعلان فوری تضمین نمی‌شود.
              </p>
            </div>
          ) : (
            <div className="max-h-[65vh] overflow-y-auto">
              {error && <p role="alert" className="border-b border-[#f0ebe4] bg-[#fff7f2] px-4 py-2 text-[10px] text-[#a54c2b]">{error}</p>}
              {items.length === 0 ? (
                <div className="px-5 py-12 text-center">
                  <p className="text-sm font-bold text-[#53616a]">اعلانی وجود ندارد</p>
                  <p className="mt-2 text-[10px] text-[#92999e]">رویدادهای جدید اینجا نمایش داده می‌شوند.</p>
                </div>
              ) : (
                <ul className="divide-y divide-[#f1ede7]">
                  {items.map((item) => (
                    <li key={item.id} className={item.read_at ? "bg-white" : "bg-[#fffaf6]"}>
                      <div className="flex items-start gap-3 p-4">
                        <span className={"mt-1 size-2 shrink-0 rounded-full " + (item.read_at ? "bg-[#d9dedf]" : "bg-[#df7a45]")} />
                        <div className="min-w-0 flex-1">
                          <Link
                            href={item.href}
                            onClick={() => { if (!item.read_at) void markRead(item.id); setOpen(false); }}
                            className="block rounded-md outline-none focus-visible:ring-2 focus-visible:ring-[#d66b37]"
                          >
                            <p className="text-xs font-black leading-6 text-[#34414a]">{item.title}</p>
                            <p className="mt-1 text-[11px] leading-6 text-[#727e85]">{item.body}</p>
                            <p className="mt-2 text-[9px] text-[#a0a6a9]">{dateLabel(item.created_at)}</p>
                          </Link>
                          {!item.read_at && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => { void markRead(item.id); }}
                              className="mt-2 text-[10px] font-bold text-[#b05d35] hover:underline disabled:opacity-40"
                            >
                              علامت‌گذاری به‌عنوان خوانده‌شده
                            </button>
                          )}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <footer className="border-t border-[#f0ebe4] px-4 py-2.5">
            <p className="text-[9px] text-[#9ba2a5]">همگام‌سازی خودکار هر ۱۰ ثانیه</p>
          </footer>
        </section>
      )}
    </div>
  );
}
