import { NextResponse } from "next/server";
import { getCurrentUserContext } from "@/lib/auth/context";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const categories = new Set([
  "new_order",
  "station_assignment",
  "all_items_ready",
  "table_released",
  "low_stock",
  "new_review",
  "review_reported",
]);

function jsonError(status: number, error: string) {
  return NextResponse.json({ error }, {
    status,
    headers: { "Cache-Control": "no-store, private" },
  });
}

export async function GET() {
  try {
    const context = await getCurrentUserContext();

    // Table releases are derived from delivery time and restaurant settings.
    // The manager/cashier dashboard poll materializes the due event idempotently.
    if (context.membership.role !== "station") {
      const { error: syncError } = await context.supabase.rpc(
        "sync_due_table_release_notifications",
      );
      // A cashier with a restricted tables.manage override must still receive
      // their other notifications. A manager can perform the synchronization.
      if (syncError && syncError.code !== "42501") {
        return jsonError(503, "notification_sync_unavailable");
      }
    }

    const [{ data: notifications, error: notificationsError }, { data: preferences, error: preferencesError }] =
      await Promise.all([
        context.supabase.rpc("list_my_notifications", { p_limit: 50 }),
        context.supabase.rpc("list_my_notification_preferences"),
      ]);

    if (notificationsError || preferencesError || !notifications || !preferences) {
      return jsonError(503, "notifications_unavailable");
    }

    const notificationPayload = notifications as {
      items?: unknown[];
      unread_count?: number;
    };
    const preferencePayload = preferences as {
      muted_all?: boolean;
      categories?: Record<string, { enabled?: boolean; sound_enabled?: boolean }>;
    };

    return NextResponse.json({
      items: Array.isArray(notificationPayload.items) ? notificationPayload.items : [],
      unreadCount: Number(notificationPayload.unread_count ?? 0),
      mutedAll: preferencePayload.muted_all === true,
      preferences: preferencePayload.categories ?? {},
    }, {
      headers: { "Cache-Control": "no-store, private" },
    });
  } catch {
    return jsonError(401, "unauthorized");
  }
}

export async function POST(request: Request) {
  try {
    const context = await getCurrentUserContext();
    let payload: unknown;
    try {
      payload = await request.json();
    } catch {
      return jsonError(400, "invalid_request");
    }

    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return jsonError(400, "invalid_request");
    }

    const body = payload as Record<string, unknown>;
    let result: { error: { code?: string } | null; data: unknown };

    switch (body.action) {
      case "mark_read": {
        if (typeof body.notificationId !== "string"
          || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.notificationId)) {
          return jsonError(400, "invalid_notification_id");
        }
        result = await context.supabase.rpc("mark_foodly_notification_read", {
          p_notification_id: body.notificationId,
        });
        break;
      }
      case "mark_all_read": {
        result = await context.supabase.rpc("mark_all_foodly_notifications_read");
        break;
      }
      case "set_preference": {
        if (typeof body.category !== "string" || !categories.has(body.category)
          || typeof body.enabled !== "boolean"
          || typeof body.soundEnabled !== "boolean") {
          return jsonError(400, "invalid_notification_preference");
        }
        result = await context.supabase.rpc("set_my_notification_preference", {
          p_category: body.category,
          p_enabled: body.enabled,
          p_sound_enabled: body.soundEnabled,
        });
        break;
      }
      case "set_all_muted": {
        if (typeof body.muted !== "boolean") {
          return jsonError(400, "invalid_notification_mute_setting");
        }
        result = await context.supabase.rpc("set_my_all_notifications_muted", {
          p_muted: body.muted,
        });
        break;
      }
      default:
        return jsonError(400, "unknown_notification_action");
    }

    if (result.error) {
      const status = result.error.code === "42501" ? 403
        : result.error.code === "22023" ? 400 : 503;
      return jsonError(status, "notification_action_failed");
    }

    return NextResponse.json({ success: result.data ?? true }, {
      headers: { "Cache-Control": "no-store, private" },
    });
  } catch {
    return jsonError(401, "unauthorized");
  }
}
