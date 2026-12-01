import { NextResponse } from "next/server";
import { loadProgressionStatus } from "@/lib/fitness/api-v1";
import { jsonError } from "@/lib/fitness/http";

export const dynamic = "force-dynamic";

// Engine status per routine exercise and the deload week state (34e).
export async function GET() {
  try {
    return NextResponse.json(await loadProgressionStatus());
  } catch {
    return jsonError("Error al leer el estado de progresión", 500);
  }
}
