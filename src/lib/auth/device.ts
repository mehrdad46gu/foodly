import { headers } from "next/headers";
import type { createSupabaseServerClient } from "@/lib/supabase/server";

type ServerSupabaseClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;

export function describeDevice(userAgent: string): string {
  const browser = /Edg\//.test(userAgent)
    ? "Edge"
    : /Chrome\//.test(userAgent)
      ? "Chrome"
      : /Firefox\//.test(userAgent)
        ? "Firefox"
        : /Safari\//.test(userAgent)
          ? "Safari"
          : "مرورگر";

  const platform = /Android/.test(userAgent)
    ? "Android"
    : /iPhone|iPad|iPod/.test(userAgent)
      ? "iOS"
      : /Windows/.test(userAgent)
        ? "Windows"
        : /Macintosh|Mac OS/.test(userAgent)
          ? "macOS"
          : /Linux/.test(userAgent)
            ? "Linux"
            : "دستگاه";

  return (platform + " · " + browser).slice(0, 100);
}

export async function registerCurrentDevice(
  supabase: ServerSupabaseClient,
): Promise<boolean> {
  const requestHeaders = await headers();
  const userAgent = (requestHeaders.get("user-agent") ?? "").slice(0, 512);
  const { data, error } = await supabase.rpc("register_current_device", {
    p_device_name: describeDevice(userAgent),
    p_user_agent: userAgent,
  });

  if (error) return false;

  const result = Array.isArray(data) ? data[0] : data;
  return result?.registered === true;
}
