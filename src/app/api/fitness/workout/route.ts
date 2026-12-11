import { NextResponse } from "next/server";
import { jsonError } from "@/lib/fitness/http";
import { loadWorkoutView } from "@/lib/fitness/views";

export const dynamic = "force-dynamic";

// Rutina (42): the active session, the exercise catalog and the routine days.
export async function GET() {
  try {
    return NextResponse.json(await loadWorkoutView());
  } catch {
    return jsonError("Error al leer la rutina", 500);
  }
}
