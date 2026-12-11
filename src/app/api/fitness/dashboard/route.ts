import { NextResponse } from "next/server";
import { jsonError } from "@/lib/fitness/http";
import { loadDashboardView } from "@/lib/fitness/views";

export const dynamic = "force-dynamic";

// Resumen de Fitness (42): the dashboard plus the deload state.
export async function GET() {
  try {
    return NextResponse.json(await loadDashboardView());
  } catch {
    return jsonError("Error al leer el resumen", 500);
  }
}
