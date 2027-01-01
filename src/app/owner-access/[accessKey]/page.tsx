import { notFound, redirect } from "next/navigation";
import { headers } from "next/headers";
import { timingSafeEqual } from "node:crypto";
import { createFoodlyOwnerSession, hasFoodlyOwnerSession, verifyFoodlyOwnerPassword } from "@/lib/subscriptions/owner-auth";
import { clearLoginFailures, hashRateLimitValue, recordLoginFailure } from "@/lib/auth/rate-limit";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "ورود مالک | Foodly",
  robots: { index: false, follow: false, noarchive: true },
};

type Props = { params: Promise<{ accessKey: string }>; searchParams: Promise<{ error?: string }> };

async function ownerLoginAction(formData: FormData): Promise<void> {
  "use server";

  const password = String(formData.get("password") ?? "");
  const requestHeaders = await headers();
  const forwardedIp = requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim();
  const sourceIp = forwardedIp || requestHeaders.get("x-real-ip") || "unknown";
  let identifierHash: string;
  let sourceHash: string;
  let loginRequiresOtp: (identifierHash: string, sourceHash: string) => Promise<boolean>;

  try {
    identifierHash = hashRateLimitValue("foodly-central-owner");
    sourceHash = hashRateLimitValue(sourceIp);
    ({ loginRequiresOtp } = await import("@/lib/auth/rate-limit"));
    if (await loginRequiresOtp(identifierHash, sourceHash)) redirectToError("locked");
  } catch (error) {
    if (error instanceof Error && error.message === "NEXT_REDIRECT") throw error;
    redirectToError("security");
  }

  let valid = false;
  try {
    valid = await verifyFoodlyOwnerPassword(password);
  } catch {
    redirectToError("security");
  }

  if (!valid) {
    try {
      const result = await recordLoginFailure(identifierHash!, sourceHash!);
      redirectToError(result.otpRequired || result.attemptCount >= 3 ? "locked" : "credentials");
    } catch (error) {
      if (error instanceof Error && error.message === "NEXT_REDIRECT") throw error;
      redirectToError("security");
    }
  }

  try {
    await clearLoginFailures(identifierHash!);
    await createFoodlyOwnerSession();
  } catch {
    redirectToError("security");
  }

  if (!process.env.FOODLY_OWNER_USER_ID?.trim()) redirectToError("security");
  redirect("/owner");
}

function redirectToError(error: string): never {
  redirect(`?error=${error}`);
}

export default async function OwnerAccessPage({ params, searchParams }: Props) {
  const { accessKey } = await params;
  const expectedKey = process.env.FOODLY_OWNER_LOGIN_SLUG?.trim();
  if (!expectedKey || accessKey.length !== expectedKey.length) notFound();

  const supplied = Buffer.from(accessKey, "utf8");
  const expected = Buffer.from(expectedKey, "utf8");
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) notFound();

  if (await hasFoodlyOwnerSession()) redirect("/owner");
  const { error } = await searchParams;
  const messages: Record<string, string> = {
    credentials: "رمز عبور صحیح نیست.",
    locked: "به‌دلیل تلاش‌های ناموفق، ورود موقتاً مسدود شده است.",
    security: "تنظیمات امنیتی ورود کامل نیست. با مدیر فنی تماس بگیرید.",
  };

  return (
    <main dir="rtl" className="flex min-h-screen items-center justify-center bg-[#f5f2ec] px-4 py-10 text-[#202a32]">
      <section className="w-full max-w-md rounded-[28px] border border-[#e9e3da] bg-white p-6 shadow-sm sm:p-9">
        <p className="text-xs font-black tracking-[0.2em] text-[#ef783d]">FOODLY / PRIVATE ACCESS</p>
        <h1 className="mt-5 text-2xl font-black">ورود مالک مرکزی</h1>
        <p className="mt-3 text-sm leading-7 text-[#7b858c]">برای ادامه، رمز عبور اختصاصی مالک را وارد کنید.</p>
        {error && messages[error] && <p role="alert" className="mt-5 rounded-xl border border-[#f1c8b7] bg-[#fff5f0] px-4 py-3 text-xs leading-6 text-[#a44726]">{messages[error]}</p>}
        <form action={ownerLoginAction} className="mt-7 space-y-4">
          <label htmlFor="password" className="block text-sm font-bold">رمز عبور</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required minLength={12} maxLength={256} className="min-h-12 w-full rounded-xl border border-[#e7e0d7] bg-[#fffdfa] px-4 text-left text-sm outline-none focus:border-[#ef783d] focus:ring-4 focus:ring-[#ef783d]/10" dir="ltr" />
          <button type="submit" className="min-h-12 w-full rounded-xl bg-[#ef783d] px-5 text-sm font-bold text-white transition hover:bg-[#dc672e]">ورود به پنل مرکزی</button>
        </form>
        <p className="mt-6 text-center text-[11px] leading-6 text-[#92999e]">این درگاه عمومی نیست. دسترسی به پنل پس از احراز هویت سمت سرور بررسی می‌شود.</p>
      </section>
    </main>
  );
}
