import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const requiredRuntimeVariables = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "AUTH_RATE_LIMIT_SECRET",
  "DEVICE_TOKEN_SECRET",
] as const;

export async function GET() {
  const hasRequiredConfiguration = requiredRuntimeVariables.every((name) =>
    Boolean(process.env[name]?.trim()),
  );

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  let hasValidSupabaseUrl = false;

  if (supabaseUrl) {
    try {
      const parsed = new URL(supabaseUrl);
      hasValidSupabaseUrl =
        parsed.protocol === (process.env.NODE_ENV === "production" ? "https:" : parsed.protocol) &&
        parsed.hostname.length > 0 &&
        !parsed.username &&
        !parsed.password &&
        !parsed.search &&
        !parsed.hash;
    } catch {
      hasValidSupabaseUrl = false;
    }
  }

  const ready = hasRequiredConfiguration && hasValidSupabaseUrl;

  return NextResponse.json(
    { status: ready ? "ok" : "not_ready" },
    {
      status: ready ? 200 : 503,
      headers: { "Cache-Control": "no-store, max-age=0" },
    },
  );
}
