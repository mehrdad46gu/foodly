import { getCurrentUserContext } from "@/lib/auth/context";
import { revokeDeviceSessionAction } from "../actions";

type DevicePageProps = {
  searchParams: Promise<{ error?: string; success?: string }>;
};

export default async function DevicesPage({ searchParams }: DevicePageProps) {
  const { supabase, sessionId } = await getCurrentUserContext();
  const { error, success } = await searchParams;

  const { data: devices, error: devicesError } = await supabase
    .from("device_sessions")
    .select("id, session_id, device_name, user_agent, created_at, last_activity_at, revoked_at")
    .order("last_activity_at", { ascending: false });

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold text-[#d66b37]">امنیت حساب</p>
        <h1 className="mt-2 text-2xl font-black text-[#202a32]">دستگاه‌های واردشده</h1>
        <p className="mt-2 text-sm leading-7 text-[#737d85]">هر حساب حداکثر پنج نشست فعال دارد. برای ورود دستگاه جدید، ابتدا یکی از نشست‌های دیگر را لغو کنید.</p>
      </div>

      {success && <p role="status" className="rounded-xl bg-[#edf7ef] p-4 text-sm text-[#376c45]">نشست انتخاب‌شده لغو شد.</p>}
      {error && <p role="alert" className="rounded-xl bg-[#fff5f0] p-4 text-sm text-[#a44726]">لغو نشست انجام نشد. صفحه را تازه‌سازی کنید.</p>}
      {devicesError && <p role="alert" className="rounded-xl bg-[#fff5f0] p-4 text-sm text-[#a44726]">دریافت فهرست دستگاه‌ها انجام نشد.</p>}

      <section className="space-y-3">
        {(devices ?? []).map((device) => {
          const isCurrent = device.session_id === sessionId;
          const isActive = !device.revoked_at;

          return (
            <article key={device.id} className="flex flex-col gap-4 rounded-2xl border border-[#e9e3da] bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-bold text-[#303a42]">{device.device_name}</h2>
                  {isCurrent && <span className="rounded-full bg-[#e8f5ec] px-2.5 py-1 text-[11px] font-semibold text-[#347b4d]">این دستگاه</span>}
                  {!isActive && <span className="rounded-full bg-[#f2f2f2] px-2.5 py-1 text-[11px] text-[#777]">خارج‌شده</span>}
                </div>
                <p className="mt-2 text-xs text-[#858e94]">آخرین فعالیت: {new Date(device.last_activity_at).toLocaleString("fa-IR", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Tehran" })}</p>
                <p className="mt-1 text-xs text-[#a1a7ab]">ورود: {new Date(device.created_at).toLocaleString("fa-IR", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Tehran" })}</p>
              </div>

              {isActive && (
                <form action={revokeDeviceSessionAction}>
                  <input type="hidden" name="device_id" value={device.id} />
                  <button type="submit" className="min-h-10 rounded-full border border-[#f0d7c8] px-4 text-xs font-bold text-[#b9562d] hover:bg-[#fff5ef]">
                    {isCurrent ? "خروج از این دستگاه" : "خروج از این دستگاه"}
                  </button>
                </form>
              )}
            </article>
          );
        })}

        {(!devices || devices.length === 0) && (
          <p className="rounded-2xl border border-dashed border-[#dcd5cb] p-7 text-center text-sm text-[#858e94]">نشستی برای نمایش وجود ندارد.</p>
        )}
      </section>
    </div>
  );
}
