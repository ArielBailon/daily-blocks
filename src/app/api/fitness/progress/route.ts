import { NextResponse } from "next/server";
import { jsonError } from "@/lib/fitness/http";
import { loadProgressView } from "@/lib/fitness/views";

export const dynamic = "force-dynamic";

// Progreso (42). `semana` is any day of the week; missing, invalid or future
// input falls back to the current week, like the web page.
export async function GET(request: Request) {
  const semana = new URL(request.url).searchParams.get("semana");
  try {
    return NextResponse.json(await loadProgressView(semana));
  } catch {
    return jsonError("Error al leer el progreso", 500);
  }
}
