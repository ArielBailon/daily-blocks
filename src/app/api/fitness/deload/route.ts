import { NextResponse } from "next/server";
import { scheduleDeload } from "@/lib/fitness/deload-state";
import { jsonError } from "@/lib/fitness/http";

export const dynamic = "force-dynamic";

// Schedules a deload for next week (34d). No body: the server picks the Monday.
export async function POST() {
  try {
    const result = await scheduleDeload();
    if (!result.ok) return jsonError("Ya hay una descarga programada", 409);
    return NextResponse.json(
      { id: result.id, startDate: result.startDate },
      { status: result.created ? 201 : 200 }
    );
  } catch {
    return jsonError("Error al programar la descarga", 500);
  }
}
