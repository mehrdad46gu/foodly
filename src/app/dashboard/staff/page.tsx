import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUserContext } from "@/lib/auth/context";
import {
  cancelStaffInvitationAction,
  createPreparationStationAction,
  createStaffInvitationAction,
  resendStaffInvitationAction,
  setMemberPermissionAction,
  setMemberStatusAction,
  setPreparationStationStatusAction,
} from "./actions";

type StaffPageProps = {
  searchParams: Promise<{ error?: string; success?: string }>;
};

const permissionOptions: Record<string, { key: string; label: string }[]> = {
  cashier: [
    { key: "dashboard.view", label: "نمای کلی پنل" },
    { key: "orders.view", label: "مشاهده سفارش‌ها" },
    { key: "orders.approve", label: "تأیید سفارش" },
    { key: "orders.reject", label: "رد سفارش ثبت‌نشده" },
    { key: "orders.deliver", label: "ثبت تحویل سفارش" },
    { key: "orders.customer_info", label: "مشاهده اطلاعات مشتری" },
    { key: "orders.chat.general", label: "گفت‌وگوی عمومی سفارش" },
    { key: "menu.view", label: "مشاهده منو" },
    { key: "menu.manage", label: "مدیریت منو" },
    { key: "tables.view", label: "مشاهده میزها" },
    { key: "tables.manage", label: "مدیریت میزها" },
    { key: "reservations.manage", label: "مدیریت رزروها" },
    { key: "inventory.view", label: "مشاهده موجودی" },
    { key: "inventory.manage", label: "مدیریت موجودی" },
    { key: "reports.operational", label: "گزارش‌های عملیاتی" },
    { key: "printing.manage", label: "تنظیمات چاپ" },
  ],
  station: [
    { key: "station.orders.view", label: "مشاهده سفارش‌های ایستگاه" },
    { key: "station.orders.update", label: "به‌روزرسانی آماده‌سازی" },
    { key: "station.history.view", label: "مشاهده تاریخچه ایستگاه" },
    { key: "station.chat.reply", label: "گفت‌وگوی مربوط به غذای خود" },
  ],
};

const errorText: Record<string, string> = {
  "invalid-invite": "نام، شماره تلفن یا نقش انتخاب‌شده معتبر نیست.",
  "invite-create": "دعوت ساخته نشد. ظرفیت حساب‌ها و وضعیت رستوران را بررسی کنید.",
  "phone-exists": "این شماره قبلاً حساب تأییدشده دارد یا به حساب دیگری متصل است.",
  "sms-failed": "ارسال پیامک انجام نشد. تنظیمات پیامک را بررسی کنید.",
  "invite-expired": "دعوت منقضی یا لغو شده است.",
  "invite-cancel": "لغو دعوت انجام نشد.",
  "station-invalid": "نام ایستگاه باید بین ۲ تا ۶۰ نویسه باشد.",
  "station-create": "ساخت ایستگاه انجام نشد. ممکن است نام یا ظرفیت نامعتبر باشد.",
  "station-update": "تغییر وضعیت ایستگاه انجام نشد.",
  "member-update": "تغییر وضعیت حساب انجام نشد.",
  "permission-update": "تغییر مجوز انجام نشد؛ ممکن است این مجوز خارج از محدوده نقش باشد.",
};

const successText: Record<string, string> = {
  "invite-sent": "دعوت ثبت شد و کد تأیید به شماره واردشده ارسال شد.",
  "invite-resent": "کد تأیید دوباره درخواست شد.",
  "invite-cancelled": "دعوت لغو شد.",
  "station-created": "ایستگاه آماده‌سازی ساخته شد.",
  "station-updated": "وضعیت ایستگاه تغییر کرد.",
  "member-updated": "وضعیت حساب کارمند تغییر کرد.",
  "permission-updated": "مجوز کارمند ذخیره شد.",
};

const roleNames: Record<string, string> = {
  manager: "مدیر",
  cashier: "صندوق‌دار",
  station: "کارمند ایستگاه",
};

const statusNames: Record<string, string> = {
  active: "فعال",
  suspended: "معلق",
  removed: "حذف‌شده",
};

export default async function StaffPage({ searchParams }: StaffPageProps) {
  const context = await getCurrentUserContext();
  if (context.membership.role !== "manager") redirect("/dashboard");

  const { error, success } = await searchParams;
  const { supabase, restaurant } = context;

  const [
    membersResult,
    stationsResult,
    invitationsResult,
  ] = await Promise.all([
    supabase
      .from("restaurant_members")
      .select("id, user_id, role, status, station_id, created_at, joined_at")
      .eq("restaurant_id", restaurant.id)
      .order("created_at", { ascending: true }),
    supabase
      .from("preparation_stations")
      .select("id, name, slug, is_active, created_at")
      .eq("restaurant_id", restaurant.id)
      .order("created_at", { ascending: true }),
    supabase
      .from("staff_invitations")
      .select("id, phone_e164, full_name, role, station_id, status, expires_at, created_at")
      .eq("restaurant_id", restaurant.id)
      .order("created_at", { ascending: false }),
  ]);

  const members = membersResult.data ?? [];
  const stations = stationsResult.data ?? [];
  const invitations = invitationsResult.data ?? [];
  const memberIds = members.map((member) => member.user_id);

  const [profilesResult, overridesResult] = await Promise.all([
    memberIds.length
      ? supabase.from("profiles").select("id, full_name, phone_e164, email").in("id", memberIds)
      : Promise.resolve({ data: [], error: null }),
    supabase
      .from("member_permission_overrides")
      .select("user_id, permission_key, allowed")
      .eq("restaurant_id", restaurant.id),
  ]);

  const profiles = profilesResult.data ?? [];
  const overrides = overridesResult.data ?? [];
  const activeMembersCount = members.filter((member) => member.status !== "removed").length;
  const pendingInvitationsCount = invitations.filter(
    (invitation) =>
      invitation.status === "pending" &&
      new Date(invitation.expires_at).getTime() > Date.now(),
  ).length;
  const reservedSeats = activeMembersCount + pendingInvitationsCount;
  const restaurantActive = restaurant.status === "active";

  return (
    <div className="space-y-8">
      <section>
        <p className="text-xs font-bold text-[#d66b37]">مدیریت دسترسی</p>
        <h1 className="mt-2 text-2xl font-black text-[#202a32]">کارکنان و ایستگاه‌ها</h1>
        <p className="mt-2 text-sm leading-7 text-[#737d85]">
          حساب‌ها فقط با دعوت مدیر ساخته می‌شوند. هر رستوران حداکثر پنج حساب فعال یا دعوت در انتظار دارد.
        </p>
      </section>

      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#e9e3da] bg-white p-5">
        <div>
          <p className="text-sm font-bold text-[#303a42]">ظرفیت حساب‌ها</p>
          <p className="mt-1 text-xs text-[#818a91]">حساب مدیر، کارکنان و دعوت‌های در انتظار</p>
        </div>
        <p className="text-2xl font-black tabular-nums text-[#d66b37]">{reservedSeats} / ۵</p>
      </section>

      {error && (
        <p role="alert" className="rounded-xl border border-[#f1c8b7] bg-[#fff5f0] p-4 text-sm leading-7 text-[#a44726]">
          {errorText[error] ?? "عملیات انجام نشد. اطلاعات را بررسی کنید."}
        </p>
      )}
      {success && (
        <p role="status" className="rounded-xl border border-[#cfe6d4] bg-[#f0f8f1] p-4 text-sm leading-7 text-[#376c45]">
          {successText[success] ?? "تغییرات ذخیره شد."}
        </p>
      )}

      {!restaurantActive ? (
        <section className="rounded-2xl border border-[#f0d7c8] bg-[#fff7f1] p-5">
          <h2 className="font-bold text-[#9c4a27]">اشتراک رستوران فعال نیست</h2>
          <p className="mt-2 text-sm leading-7 text-[#8b604b]">دعوت کارکنان پس از فعال‌شدن اشتراک امکان‌پذیر خواهد بود.</p>
          <Link href="/dashboard" className="mt-3 inline-block text-xs font-bold text-[#a44d28]">بازگشت به پنل</Link>
        </section>
      ) : (
        <>
          <section className="grid gap-5 lg:grid-cols-2">
            <article className="rounded-2xl border border-[#e9e3da] bg-white p-5 sm:p-6">
              <h2 className="text-lg font-bold text-[#26323a]">دعوت کارمند جدید</h2>
              <p className="mt-2 text-xs leading-6 text-[#818a91]">کد تأیید از طریق سامانه پیامکی Supabase ارسال می‌شود. کارمند در صفحه فعال‌سازی، کد را تأیید و رمز عبور خود را تعیین می‌کند.</p>
              <form action={createStaffInvitationAction} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="full_name" className="mb-2 block text-sm font-semibold text-[#37424b]">نام کارمند</label>
                  <input id="full_name" name="full_name" required minLength={2} maxLength={80} className="min-h-11 w-full rounded-xl border border-[#e7e0d7] px-3 text-sm outline-none focus:border-[#ef783d]" />
                </div>
                <div>
                  <label htmlFor="phone" className="mb-2 block text-sm font-semibold text-[#37424b]">شماره تلفن</label>
                  <input id="phone" name="phone" type="tel" inputMode="tel" required placeholder="0912..." dir="ltr" className="min-h-11 w-full rounded-xl border border-[#e7e0d7] px-3 text-left text-sm outline-none focus:border-[#ef783d]" />
                </div>
                <div>
                  <label htmlFor="role" className="mb-2 block text-sm font-semibold text-[#37424b]">نقش</label>
                  <select id="role" name="role" defaultValue="cashier" className="min-h-11 w-full rounded-xl border border-[#e7e0d7] bg-white px-3 text-sm outline-none focus:border-[#ef783d]">
                    <option value="cashier">صندوق‌دار</option>
                    <option value="station">کارمند ایستگاه آماده‌سازی</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="station_id" className="mb-2 block text-sm font-semibold text-[#37424b]">ایستگاه (فقط برای کارمند ایستگاه)</label>
                  <select id="station_id" name="station_id" defaultValue="" className="min-h-11 w-full rounded-xl border border-[#e7e0d7] bg-white px-3 text-sm outline-none focus:border-[#ef783d]">
                    <option value="">بدون ایستگاه</option>
                    {stations.filter((station) => station.is_active).map((station) => (
                      <option key={station.id} value={station.id}>{station.name}</option>
                    ))}
                  </select>
                </div>
                <button type="submit" disabled={reservedSeats >= 5} className="min-h-11 w-full rounded-xl bg-[#ef783d] px-5 text-sm font-bold text-white transition hover:bg-[#dc672e] disabled:cursor-not-allowed disabled:opacity-40">
                  ارسال دعوت پیامکی
                </button>
              </form>
              <p className="mt-4 text-[11px] leading-6 text-[#9aa1a7]">مسیر فعال‌سازی کارمند: /invite/accept</p>
            </article>

            <article className="rounded-2xl border border-[#e9e3da] bg-white p-5 sm:p-6">
              <h2 className="text-lg font-bold text-[#26323a]">ساخت ایستگاه</h2>
              <p className="mt-2 text-xs leading-6 text-[#818a91]">نمونه: آشپزخانه، نوشیدنی، کباب یا دسر. هر کارمند ایستگاه فقط به ایستگاه تخصیص‌یافته دسترسی خواهد داشت.</p>
              <form action={createPreparationStationAction} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="station_name" className="mb-2 block text-sm font-semibold text-[#37424b]">نام ایستگاه</label>
                  <input id="station_name" name="name" required minLength={2} maxLength={60} placeholder="مثلاً آشپزخانه" className="min-h-11 w-full rounded-xl border border-[#e7e0d7] px-3 text-sm outline-none focus:border-[#ef783d]" />
                </div>
                <button type="submit" className="min-h-11 w-full rounded-xl border border-[#e8d2c4] px-5 text-sm font-bold text-[#ad552e] hover:bg-[#fff7f2]">
                  افزودن ایستگاه
                </button>
              </form>

              <div className="mt-6 border-t border-[#f0ebe4] pt-5">
                <h3 className="text-sm font-bold text-[#303a42]">ایستگاه‌های ثبت‌شده</h3>
                <div className="mt-3 space-y-2">
                  {stations.map((station) => (
                    <div key={station.id} className="flex items-center justify-between gap-3 rounded-xl bg-[#faf8f4] px-3 py-3">
                      <div>
                        <p className="text-sm font-semibold text-[#303a42]">{station.name}</p>
                        <p className="mt-1 text-[11px] text-[#92999e]">{station.is_active ? "فعال" : "غیرفعال"}</p>
                      </div>
                      <form action={setPreparationStationStatusAction}>
                        <input type="hidden" name="station_id" value={station.id} />
                        <input type="hidden" name="is_active" value={String(!station.is_active)} />
                        <button type="submit" className="text-xs font-bold text-[#b9562d]">
                          {station.is_active ? "غیرفعال‌سازی" : "فعال‌سازی"}
                        </button>
                      </form>
                    </div>
                  ))}
                  {stations.length === 0 && <p className="text-xs text-[#92999e]">هنوز ایستگاهی ساخته نشده است.</p>}
                </div>
              </div>
            </article>
          </section>

          <section className="space-y-4">
            <div>
              <h2 className="text-lg font-bold text-[#26323a]">اعضای رستوران</h2>
              <p className="mt-1 text-xs text-[#818a91]">مجوزهای صندوق‌دار و کارکنان ایستگاه قابل محدودکردن‌اند؛ دسترسی مدیر کامل و غیرقابل‌کاهش است.</p>
            </div>

            {members.map((member) => {
              const profile = profiles.find((item) => item.id === member.user_id);
              const assignedStation = stations.find((station) => station.id === member.station_id);
              const permissions = permissionOptions[member.role] ?? [];
              const isManager = member.role === "manager";

              return (
                <article key={member.id} className="rounded-2xl border border-[#e9e3da] bg-white p-5 sm:p-6">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-bold text-[#303a42]">{profile?.full_name || "نام ثبت‌نشده"}</h3>
                        <span className="rounded-full bg-[#f4f1eb] px-2.5 py-1 text-[11px] text-[#747d84]">{roleNames[member.role] ?? member.role}</span>
                        <span className="rounded-full bg-[#eef4f7] px-2.5 py-1 text-[11px] text-[#567080]">{statusNames[member.status] ?? member.status}</span>
                      </div>
                      <p className="mt-2 text-xs text-[#818a91]" dir="ltr">{profile?.phone_e164 ?? "شماره ثبت نشده"}</p>
                      {assignedStation && <p className="mt-1 text-xs text-[#818a91]">ایستگاه: {assignedStation.name}</p>}
                    </div>

                    {!isManager && (
                      <div className="flex flex-wrap gap-2">
                        {member.status !== "active" && (
                          <form action={setMemberStatusAction}>
                            <input type="hidden" name="user_id" value={member.user_id} />
                            <input type="hidden" name="status" value="active" />
                            <button type="submit" className="rounded-full border border-[#cfe6d4] px-3 py-2 text-xs font-bold text-[#376c45]">فعال‌سازی / بازگردانی</button>
                          </form>
                        )}
                        {member.status === "active" && (
                          <form action={setMemberStatusAction}>
                            <input type="hidden" name="user_id" value={member.user_id} />
                            <input type="hidden" name="status" value="suspended" />
                            <button type="submit" className="rounded-full border border-[#f0d7c8] px-3 py-2 text-xs font-bold text-[#a44d28]">تعلیق</button>
                          </form>
                        )}
                        {member.status !== "removed" && (
                          <form action={setMemberStatusAction}>
                            <input type="hidden" name="user_id" value={member.user_id} />
                            <input type="hidden" name="status" value="removed" />
                            <button type="submit" className="rounded-full border border-[#e5dede] px-3 py-2 text-xs font-bold text-[#8b4d4d]">حذف نرم</button>
                          </form>
                        )}
                      </div>
                    )}
                  </div>

                  {permissions.length > 0 && member.status !== "removed" && (
                    <details className="mt-5 border-t border-[#f0ebe4] pt-4">
                      <summary className="cursor-pointer text-sm font-semibold text-[#9e542e]">تنظیم مجوزهای این حساب</summary>
                      <div className="mt-4 grid gap-2 sm:grid-cols-2">
                        {permissions.map((permission) => {
                          const override = overrides.find(
                            (item) => item.user_id === member.user_id && item.permission_key === permission.key,
                          );
                          const allowed = override ? override.allowed : true;

                          return (
                            <form key={permission.key} action={setMemberPermissionAction} className="flex items-center justify-between gap-3 rounded-xl bg-[#faf8f4] px-3 py-2.5">
                              <span className="text-xs text-[#53606a]">{permission.label}</span>
                              <input type="hidden" name="user_id" value={member.user_id} />
                              <input type="hidden" name="permission_key" value={permission.key} />
                              <select name="allowed" defaultValue={String(allowed)} className="min-h-8 rounded-lg border border-[#e7e0d7] bg-white px-2 text-xs">
                                <option value="true">مجاز</option>
                                <option value="false">غیرفعال</option>
                              </select>
                              <button type="submit" className="text-xs font-bold text-[#b9562d]">ذخیره</button>
                            </form>
                          );
                        })}
                      </div>
                    </details>
                  )}
                </article>
              );
            })}
          </section>

          <section className="space-y-4">
            <div>
              <h2 className="text-lg font-bold text-[#26323a]">دعوت‌های در انتظار</h2>
              <p className="mt-1 text-xs text-[#818a91]">هر دعوت تا ۲۴ ساعت معتبر است و یک ظرفیت حساب را رزرو می‌کند.</p>
            </div>
            {invitations.filter((invitation) => invitation.status === "pending").map((invitation) => (
              <article key={invitation.id} className="flex flex-col gap-3 rounded-2xl border border-[#e9e3da] bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-bold text-[#303a42]">{invitation.full_name}</p>
                  <p className="mt-1 text-xs text-[#818a91]" dir="ltr">{invitation.phone_e164}</p>
                  <p className="mt-1 text-xs text-[#9aa1a7]">{roleNames[invitation.role]} · پایان اعتبار: {new Date(invitation.expires_at).toLocaleString("fa-IR", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Tehran" })}</p>
                </div>
                <div className="flex flex-wrap gap-3">
                  <form action={resendStaffInvitationAction}>
                    <input type="hidden" name="invitation_id" value={invitation.id} />
                    <button type="submit" className="text-xs font-bold text-[#a6532b]">ارسال دوباره کد</button>
                  </form>
                  <form action={cancelStaffInvitationAction}>
                    <input type="hidden" name="invitation_id" value={invitation.id} />
                    <button type="submit" className="text-xs font-bold text-[#8b4d4d]">لغو دعوت</button>
                  </form>
                </div>
              </article>
            ))}
            {pendingInvitationsCount === 0 && <p className="rounded-2xl border border-dashed border-[#dcd5cb] p-6 text-center text-sm text-[#858e94]">دعوت فعالی وجود ندارد.</p>}
          </section>
        </>
      )}
    </div>
  );
}
