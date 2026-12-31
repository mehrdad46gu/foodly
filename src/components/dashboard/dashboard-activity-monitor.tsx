"use client";

import { useEffect, useState } from "react";

type ActivityOrder = {
  order_id: string;
  order_number: number;
  status: string;
  items: { id: string; preparation_status: "waiting" | "preparing" | "ready" }[];
};

type ActivityTable = { table_id: string; label: string; occupancy_status: string; release_at: string | null };
type ActivityResponse = { role: string; orders: ActivityOrder[]; tables?: ActivityTable[] };
type Preferences = { newOrders: boolean; allReady: boolean; tableReleased: boolean; sound: boolean };

const preferenceKey = (restaurantId: string, role: string) =>
  "foodly-alert-preferences:v1:" + restaurantId + ":" + role;

function readPreferences(key: string): Preferences {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return { newOrders: true, allReady: true, tableReleased: true, sound: true };
    const value = JSON.parse(raw) as Partial<Preferences>;
    return {
      newOrders: value.newOrders !== false,
      allReady: value.allReady !== false,
      tableReleased: value.tableReleased !== false,
      sound: value.sound !== false,
    };
  } catch {
    return { newOrders: true, allReady: true, tableReleased: true, sound: true };
  }
}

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
    // Audio can be blocked until the user interacts with the page.
  }
}

export function DashboardActivityMonitor({
  role,
  restaurantId,
}: {
  role: string;
  restaurantId: string;
}) {
  const [preferences, setPreferences] = useState<Preferences>({
    newOrders: true,
    allReady: true,
    tableReleased: true,
    sound: true,
  });
  const [preferencesLoaded, setPreferencesLoaded] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");
  const [lastAlert, setLastAlert] = useState("");

  const isStation = role === "station";
  const storageKey = preferenceKey(restaurantId, role);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPreferences(readPreferences(storageKey));
      setPermission("Notification" in window ? window.Notification.permission : "unsupported");
      setPreferencesLoaded(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [storageKey]);

  useEffect(() => {
    if (!preferencesLoaded || isStation) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(preferences));
    } catch {
      // Defaults remain active for this page session.
    }
  }, [preferences, preferencesLoaded, isStation, storageKey]);

  useEffect(() => {
    let active = true;
    let initialized = false;
    let previous = new Map<string, ActivityOrder>();
    let previousTables = new Map<string, ActivityTable>();

    async function poll() {
      try {
        const response = await fetch("/api/dashboard/activity", {
          cache: "no-store",
          headers: { Accept: "application/json" },
        });
        if (!response.ok) return;
        const result = await response.json() as ActivityResponse;
        if (!active || !Array.isArray(result.orders)) return;

        const current = new Map(result.orders.map((order) => [order.order_id, order]));
        const currentTables = new Map((result.tables ?? []).map((table) => [table.table_id, table]));
        if (initialized) {
          const events: { key: string; title: string; body: string; enabled: boolean }[] = [];
          for (const table of result.tables ?? []) {
            const oldTable = previousTables.get(table.table_id);
            if (!isStation && oldTable?.occupancy_status === "cooling" && table.occupancy_status === "available") {
              events.push({
                key: "table-released:" + table.table_id,
                title: "میز آزاد شد",
                body: table.label + " دوباره آزاد است.",
                enabled: preferences.tableReleased,
              });
            }
          }
          for (const order of result.orders) {
            const old = previous.get(order.order_id);
            if (!old) {
              if (isStation && order.status !== "delivered") {
                events.push({
                  key: "station:" + order.order_id,
                  title: "سفارش جدید ایستگاه",
                  body: "سفارش شماره " + order.order_number.toLocaleString("fa-IR") + " به ایستگاه شما ارجاع شد.",
                  enabled: true,
                });
              } else if (!isStation && order.status === "registered") {
                events.push({
                  key: "new:" + order.order_id,
                  title: "سفارش جدید",
                  body: "سفارش شماره " + order.order_number.toLocaleString("fa-IR") + " در انتظار بررسی صندوق است.",
                  enabled: preferences.newOrders,
                });
              }
              continue;
            }

            const wasReady = old.items.length > 0 && old.items.every((item) => item.preparation_status === "ready");
            const isReady = order.items.length > 0 && order.items.every((item) => item.preparation_status === "ready");
            if (!isStation && !wasReady && isReady && (order.status === "confirmed" || order.status === "preparing")) {
              events.push({
                key: "ready:" + order.order_id,
                title: "همه اقلام آماده‌اند",
                body: "تمام اقلام سفارش شماره " + order.order_number.toLocaleString("fa-IR") + " آماده شده‌اند.",
                enabled: preferences.allReady,
              });
            }
          }

          for (const event of events) {
            if (!event.enabled) continue;
            setLastAlert(event.title);
            if (preferences.sound || isStation) playAlert();
            if (document.visibilityState === "hidden" && "Notification" in window && window.Notification.permission === "granted") {
              try {
                new window.Notification(event.title, { body: event.body, tag: event.key });
              } catch {
                // Browser notification support varies by device.
              }
            }
          }
        }
        previous = current;
        previousTables = currentTables;
        initialized = true;
      } catch {
        // The dashboard remains usable if background polling temporarily fails.
      }
    }

    void poll();
    const interval = window.setInterval(() => { void poll(); }, 10000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [isStation, preferences.allReady, preferences.newOrders, preferences.tableReleased, preferences.sound]);

  async function enableBrowserNotifications() {
    if (!("Notification" in window)) {
      setPermission("unsupported");
      return;
    }
    const next = await window.Notification.requestPermission();
    setPermission(next);
  }

  function updatePreference(key: keyof Preferences, value: boolean) {
    setPreferences((current) => ({ ...current, [key]: value }));
  }

  return (
    <section className="mb-5 flex flex-col gap-3 rounded-2xl border border-[#ebe5dc] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="text-xs font-black text-[#35424a]">اعلان‌های پنل</p>
        <p className="mt-1 text-[10px] leading-5 text-[#8b9499]">
          بررسی خودکار هر ۱۰ ثانیه؛ اعلان مرورگر فقط با اجازهٔ شما و هنگام بازبودن پنل کار می‌کند.
          {lastAlert ? " آخرین رویداد: " + lastAlert : ""}
        </p>
        {!isStation && (
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
            <label className="flex items-center gap-2 text-[10px] font-semibold text-[#68747b]">
              <input type="checkbox" checked={preferences.newOrders} onChange={(event) => updatePreference("newOrders", event.target.checked)} />
              سفارش جدید
            </label>
            <label className="flex items-center gap-2 text-[10px] font-semibold text-[#68747b]">
              <input type="checkbox" checked={preferences.allReady} onChange={(event) => updatePreference("allReady", event.target.checked)} />
              آماده‌شدن همه اقلام
            </label>
            <label className="flex items-center gap-2 text-[10px] font-semibold text-[#68747b]">
              <input type="checkbox" checked={preferences.tableReleased} onChange={(event) => updatePreference("tableReleased", event.target.checked)} />
              آزادشدن میز
            </label>
            <label className="flex items-center gap-2 text-[10px] font-semibold text-[#68747b]">
              <input type="checkbox" checked={preferences.sound} onChange={(event) => updatePreference("sound", event.target.checked)} />
              صدای اعلان
            </label>
          </div>
        )}
      </div>
      <button
        type="button"
        onClick={() => { void enableBrowserNotifications(); }}
        className="min-h-10 shrink-0 rounded-xl border border-[#e8dfd5] bg-[#fbf7f1] px-4 text-[10px] font-bold text-[#a75d37]"
      >
        {permission === "granted" ? "اعلان مرورگر فعال است" : permission === "denied" ? "اجازه اعلان در مرورگر مسدود است" : permission === "unsupported" ? "اعلان مرورگر پشتیبانی نمی‌شود" : "فعال‌کردن اعلان مرورگر"}
      </button>
    </section>
  );
}
