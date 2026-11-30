import { NextResponse } from "next/server";
import { jsonError } from "@/lib/fitness/http";
import { sendPush } from "@/lib/notifications/push";

export const dynamic = "force-dynamic";

// Sends a test notification right away to every subscribed device.
export async function POST() {
  try {
    const result = await sendPush({
      title: "daily-blocks",
      body: "Notificación de prueba: las notificaciones funcionan.",
      url: "/ajustes",
    });
    if (result.status === "not_configured") {
      return jsonError("Las notificaciones no están configuradas en el servidor", 503);
    }
    const { sent, removed, failed } = result;
    return NextResponse.json({ sent, removed, failed });
  } catch {
    return jsonError("No se pudo enviar la notificación", 500);
  }
}
