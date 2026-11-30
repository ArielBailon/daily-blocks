import { NextResponse } from "next/server";
import { jsonError } from "@/lib/fitness/http";
import { readVapidConfig } from "@/lib/notifications/config";
import { pushScheduler } from "@/lib/notifications/scheduler-config";

export const dynamic = "force-dynamic";

const DELAY_MS = 60_000;

// Schedules a test push 60 s ahead. The fixed key means a second tap replaces
// the first, so only the latest one rings.
export async function POST() {
  if (!readVapidConfig()) {
    return jsonError("Las notificaciones no están configuradas en el servidor", 503);
  }
  try {
    const result = await pushScheduler.schedule("test", new Date(Date.now() + DELAY_MS), {
      title: "daily-blocks",
      body: "Notificación programada: el scheduler funciona.",
      url: "/ajustes",
      tag: "test-scheduled",
      renotify: true,
    });
    if (result.status === "not_configured") {
      return jsonError("El envío programado no está configurado en el servidor", 503);
    }
    return NextResponse.json({ sendAt: result.sendAt.toISOString() });
  } catch {
    return jsonError("No se pudo programar la notificación", 500);
  }
}
