import { NextResponse } from "next/server";
import { resolveToday } from "@/lib/date";
import { jsonError } from "@/lib/fitness/http";
import { getNotificationSettings, updateNotificationSettings } from "@/lib/notifications/block-settings";
import { syncUpcomingBlockPushes } from "@/lib/notifications/block-sync-deps";
import { notificationSettingsInput } from "@/lib/validation/push";

export const dynamic = "force-dynamic";

// Block-notification settings (35b). Session only: not part of the read API.
export async function GET() {
  try {
    return NextResponse.json(await getNotificationSettings());
  } catch {
    return jsonError("Error al leer los ajustes de avisos", 500);
  }
}

export async function PUT(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("JSON inválido", 400);
  }
  const parsed = notificationSettingsInput.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return NextResponse.json({ error: issue.message, field: issue.path[0] ?? null }, { status: 400 });
  }

  try {
    const saved = await updateNotificationSettings(parsed.data);
    // Lead time, muted tags and zone change every pending block notification.
    await syncUpcomingBlockPushes(resolveToday().date);
    return NextResponse.json(saved);
  } catch {
    return jsonError("Error al guardar los ajustes de avisos", 500);
  }
}
