"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";

type SenderRole = "customer" | "manager" | "cashier" | "station";
type ChatMessage = {
  id: string;
  sender_role: SenderRole;
  sender_label: string;
  body: string;
  created_at: string;
};
type ItemThread = {
  order_item_id: string;
  item_name: string;
  quantity: number;
  station_name: string | null;
  messages: ChatMessage[];
};
type ChatData = {
  can_send: boolean;
  order_status: string;
  delivered_at: string | null;
  general: ChatMessage[];
  items: ItemThread[];
};

type Props = {
  orderId: string;
  mode: "customer" | "staff" | "station";
  viewerRole?: "manager" | "cashier" | "station";
  focusItemId?: string;
};

const dateTime = (value: string) =>
  new Intl.DateTimeFormat("fa-IR", {
    timeZone: "Asia/Tehran",
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));

export function OrderChat({ orderId, mode, viewerRole, focusItemId }: Props) {
  const [open, setOpen] = useState(false);
  const [chat, setChat] = useState<ChatData | null>(null);
  const [customerToken, setCustomerToken] = useState<string | null>(null);
  const [tokenReady, setTokenReady] = useState(mode !== "customer");
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [selectedThread, setSelectedThread] = useState(focusItemId ?? "general");
  const inFlight = useRef(false);
  const hasChat = useRef(false);
  const pendingMessage = useRef<{ body: string; id: string; threadId: string } | null>(null);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      if (mode === "customer") {
        setCustomerToken(window.localStorage.getItem("foodly-order:" + orderId));
      }
      setTokenReady(true);
    }, 0);

    return () => window.clearTimeout(timeout);
  }, [mode, orderId]);

  const refreshChat = useCallback(async () => {
    if (inFlight.current || !tokenReady) return;
    if (mode === "customer" && !customerToken) {
      setError("کد پیگیری این سفارش در این مرورگر پیدا نشد.");
      return;
    }

    inFlight.current = true;
    setLoading((current) => current || !hasChat.current);
    try {
      const response = await fetch("/api/orders/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          action: "list",
          orderId,
          customerAccessToken: customerToken,
        }),
      });
      const result = await response.json() as { chat?: ChatData; error?: string };
      if (!response.ok || !result.chat) {
        setError(result.error ?? "گفت‌وگو دریافت نشد.");
        return;
      }
      setChat(result.chat);
      hasChat.current = true;
      setError("");
    } catch {
      setError("ارتباط با گفت‌وگو برقرار نشد. اینترنت را بررسی کنید.");
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }, [customerToken, orderId, mode, tokenReady]);

  useEffect(() => {
    if (!open || !tokenReady || (mode === "customer" && !customerToken)) return;
    const initialLoad = window.setTimeout(() => { void refreshChat(); }, 0);
    const interval = window.setInterval(() => { void refreshChat(); }, 7000);
    return () => {
      window.clearTimeout(initialLoad);
      window.clearInterval(interval);
    };
  }, [open, tokenReady, customerToken, mode, refreshChat]);

  const threads = useMemo(() => chat?.items ?? [], [chat?.items]);
  const selectedItem = useMemo(
    () => threads.find((thread) => thread.order_item_id === (focusItemId ?? selectedThread)),
    [threads, focusItemId, selectedThread],
  );
  const isGeneral = mode !== "station" && !focusItemId && selectedThread === "general";
  const messages = isGeneral ? (chat?.general ?? []) : (selectedItem?.messages ?? []);
  const canSend = Boolean(chat?.can_send && (isGeneral || (selectedItem && chat?.order_status !== "registered")));
  const tokenMissing = mode === "customer" && tokenReady && !customerToken;
  const sendClosedText = chat?.order_status === "registered" && !isGeneral
    ? "گفت‌وگوی اختصاصی غذا پس از تأیید سفارش توسط صندوق فعال می‌شود."
    : chat?.order_status === "delivered" && !chat.can_send
      ? "مهلت ۲۴ساعتهٔ گفت‌وگو به پایان رسیده است. پیام‌های قبلی همچنان قابل مشاهده‌اند."
      : "ارسال پیام برای این سفارش بسته است. تاریخچهٔ قبلی همچنان قابل مشاهده است.";

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = draft.trim();
    if (!body || body.length > 1000 || sending || !canSend) return;
    if (mode === "customer" && !customerToken) {
      setError("کد پیگیری این سفارش در این مرورگر پیدا نشد.");
      return;
    }

    const threadId = isGeneral ? "general" : selectedItem?.order_item_id ?? focusItemId ?? selectedThread;
    const retry = pendingMessage.current;
    const clientMessageId = retry && retry.body === body && retry.threadId === threadId
      ? retry.id
      : window.crypto.randomUUID();

    pendingMessage.current = { body, id: clientMessageId, threadId };
    setSending(true);
    setError("");

    try {
      const response = await fetch("/api/orders/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send",
          orderId,
          customerAccessToken: customerToken,
          orderItemId: isGeneral ? null : selectedItem?.order_item_id ?? focusItemId ?? null,
          clientMessageId,
          message: body,
        }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        setError(result.error ?? "ارسال پیام انجام نشد.");
        return;
      }

      pendingMessage.current = null;
      setDraft("");
      await refreshChat();
    } catch {
      setError("پیام ارسال نشد. برای تلاش مجدد، متن پیام را نگه دارید.");
    } finally {
      setSending(false);
    }
  }

  const panelId = "order-chat-" + orderId + "-" + (focusItemId ?? "all");
  const heading = mode === "station"
    ? "گفت‌وگو دربارهٔ این غذا"
    : "گفت‌وگو با صندوق و آشپزخانه";

  return <section className={mode === "station" ? "mt-3" : "mt-4 border-t border-[#eee8df] pt-4"}>
    <button
      type="button"
      aria-expanded={open}
      aria-controls={panelId}
      onClick={() => setOpen((value) => !value)}
      className="flex min-h-10 w-full items-center justify-between gap-3 rounded-xl border border-[#eee8df] bg-[#fbf8f3] px-3 py-2.5 text-right text-xs font-bold text-[#45515a] transition hover:bg-[#f8f1e8]"
    >
      <span className="flex items-center gap-2"><span className="grid size-7 place-items-center rounded-lg bg-white text-[#c66b3c]">✉</span>{heading}</span>
      <span className="text-[10px] text-[#92999c]">{open ? "بستن" : "باز کردن"} {open ? "−" : "+"}</span>
    </button>

    {open && <div id={panelId} className="mt-3 rounded-2xl border border-[#ebe5dc] bg-white p-3 sm:p-4" dir="rtl">
      {mode !== "station" && !focusItemId && <div className="mb-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSelectedThread("general")}
          className={"rounded-full px-3 py-2 text-[10px] font-bold transition " + (selectedThread === "general" ? "bg-[#202a32] text-white" : "bg-[#f5f2ed] text-[#657079]")}
        >
          گفت‌وگوی عمومی با صندوق
        </button>
        {threads.map((thread) => <button
          key={thread.order_item_id}
          type="button"
          onClick={() => setSelectedThread(thread.order_item_id)}
          className={"rounded-full px-3 py-2 text-[10px] font-bold transition " + (selectedThread === thread.order_item_id ? "bg-[#f0783c] text-white" : "bg-[#f5f2ed] text-[#657079]")}
        >
          {thread.item_name}
        </button>)}
      </div>}

      {!tokenReady && <p className="py-5 text-center text-xs text-[#8b9499]">در حال آماده‌سازی گفت‌وگو...</p>}
      {tokenMissing && <p role="alert" className="py-5 text-center text-xs leading-6 text-[#a64c2a]">کد پیگیری این سفارش در این مرورگر پیدا نشد؛ گفت‌وگو در این دستگاه در دسترس نیست.</p>}
      {loading && !chat && <p className="py-5 text-center text-xs text-[#8b9499]">در حال دریافت پیام‌ها...</p>}
      {error && <p role="alert" className="mb-3 rounded-xl bg-[#fff0e9] p-3 text-[11px] leading-6 text-[#a64c2a]">{error}</p>}

      {chat && mode === "station" && !selectedItem && <p className="py-5 text-center text-xs leading-6 text-[#8b9499]">این گفت‌وگو برای ایستگاه شما در دسترس نیست.</p>}

      {chat && (mode !== "station" || selectedItem) && <>
        {selectedItem && mode !== "station" && <p className="mb-2 text-[10px] text-[#899197]">گفت‌وگو دربارهٔ {selectedItem.item_name}{selectedItem.station_name ? " · " + selectedItem.station_name : ""}</p>}
        <div className="max-h-72 min-h-24 space-y-2 overflow-y-auto rounded-xl bg-[#faf8f4] p-3">
          {!messages.length && <p className="py-6 text-center text-[11px] text-[#9aa1a4]">هنوز پیامی در این گفت‌وگو وجود ندارد.</p>}
          {messages.map((message) => {
            const mine = mode === "customer"
              ? message.sender_role === "customer"
              : message.sender_role === (viewerRole ?? "station");
            return <div key={message.id} className={"flex " + (mine ? "justify-start" : "justify-end")}>
              <div className={"max-w-[88%] rounded-2xl px-3 py-2.5 " + (mine ? "rounded-tr-sm bg-[#202a32] text-white" : "rounded-tl-sm border border-[#eee8df] bg-white text-[#35414a]")}>
                <p className={"mb-1 text-[9px] font-bold " + (mine ? "text-[#ffbd98]" : "text-[#b46b43]")}>{message.sender_label}</p>
                <p className="whitespace-pre-wrap break-words text-xs leading-6">{message.body}</p>
                <p className={"mt-1 text-left text-[8px] " + (mine ? "text-white/45" : "text-[#a1a7aa]")}>{dateTime(message.created_at)}</p>
              </div>
            </div>;
          })}
        </div>

        {canSend ? <form onSubmit={sendMessage} className="mt-3 space-y-2">
          <label className="sr-only" htmlFor={panelId + "-input"}>متن پیام</label>
          <textarea
            id={panelId + "-input"}
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              if (pendingMessage.current?.body !== event.target.value.trim()) pendingMessage.current = null;
            }}
            maxLength={1000}
            rows={2}
            placeholder="پیام خود را بنویسید..."
            className="w-full resize-y rounded-xl border border-[#e9e3da] p-3 text-xs leading-6 outline-none transition focus:border-[#f0783c]"
          />
          <div className="flex items-center justify-between gap-3">
            <span className="text-[9px] text-[#9aa1a4]">{draft.length.toLocaleString("fa-IR")} / ۱۰۰۰</span>
            <button type="submit" disabled={!draft.trim() || sending || draft.length > 1000} className="min-h-10 rounded-xl bg-[#f0783c] px-5 text-xs font-black text-white transition hover:bg-[#df6b34] disabled:cursor-not-allowed disabled:opacity-50">
              {sending ? "در حال ارسال..." : "ارسال پیام"}
            </button>
          </div>
          <p className="text-[9px] leading-5 text-[#9aa1a4]">گفت‌وگو فقط داخل Foodly است و پیامکی ارسال نمی‌شود.</p>
        </form> : <p className="mt-3 rounded-xl bg-[#f7f4ef] p-3 text-center text-[10px] leading-6 text-[#858e92]">{sendClosedText}</p>}
      </>}
    </div>}
  </section>;
}
