import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/marketing/auth-shell";
import { setNewPasswordAction } from "@/app/login/actions";

type NewPasswordPageProps = {
  searchParams: Promise<{ error?: string }>;
};

export default async function NewPasswordPage({ searchParams }: NewPasswordPageProps) {
  const store = await cookies();
  const resetVerified = store.get("foodly_password_reset_verified")?.value === "1";
  const { error } = await searchParams;

  if (!resetVerified) redirect("/auth/recover?error=otp-expired");

  return (
    <AuthShell
      eyebrow="بازیابی حساب"
      title="رمز عبور جدید"
      description="رمز تازه باید دست‌کم ۱۲ نویسه و شامل حروف کوچک و بزرگ، عدد و نماد باشد."
    >
      {error && (
        <p role="alert" className="mt-6 rounded-xl border border-[#f1c8b7] bg-[#fff5f0] p-3 text-sm leading-7 text-[#a44726]">
          رمزها را بررسی کنید؛ رمز عبور باید شرایط امنیتی را داشته باشد.
        </p>
      )}
      <form action={setNewPasswordAction} className="mt-7 space-y-5">
        <div>
          <label htmlFor="password" className="mb-2 block text-sm font-bold text-[#37424b]">رمز عبور جدید</label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={128}
            required
            dir="ltr"
            className="min-h-12 w-full rounded-xl border border-[#e7e0d7] bg-[#fffdfa] px-4 text-left text-sm outline-none transition focus:border-[#ef783d] focus:ring-4 focus:ring-[#ef783d]/10"
          />
        </div>
        <div>
          <label htmlFor="password_confirmation" className="mb-2 block text-sm font-bold text-[#37424b]">تکرار رمز عبور</label>
          <input
            id="password_confirmation"
            name="password_confirmation"
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={128}
            required
            dir="ltr"
            className="min-h-12 w-full rounded-xl border border-[#e7e0d7] bg-[#fffdfa] px-4 text-left text-sm outline-none transition focus:border-[#ef783d] focus:ring-4 focus:ring-[#ef783d]/10"
          />
        </div>
        <button type="submit" className="min-h-12 w-full rounded-xl bg-[#ef783d] px-5 text-sm font-bold text-white transition hover:bg-[#dc672e]">
          ذخیره رمز جدید
        </button>
      </form>
    </AuthShell>
  );
}
