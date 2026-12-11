import { NextResponse } from "next/server";
import { jsonError, parseId } from "@/lib/fitness/http";
import { loadSessionSummary } from "@/lib/fitness/session-summary";

export const dynamic = "force-dynamic";

// Post-session summary (42), the same data as /fitness/history/[id].
export async function GET(
  _request: Request,
  ctx: RouteContext<"/api/fitness/sessions/[id]/summary">
) {
  const id = parseId((await ctx.params).id);
  if (id === null) return jsonError("Sesión no encontrada", 404);

  try {
    const result = await loadSessionSummary(id);
    if (!result) return jsonError("Sesión no encontrada", 404);
    if (result.kind === "in-progress") {
      return jsonError("La sesión sigue en curso", 409);
    }
    return NextResponse.json(result.summary);
  } catch {
    return jsonError("Error al leer el resumen de la sesión", 500);
  }
}
