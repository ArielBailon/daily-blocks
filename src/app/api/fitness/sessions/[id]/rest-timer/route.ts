import { NextResponse } from "next/server";
import { jsonError, parseBody, parseId } from "@/lib/fitness/http";
import { restOpDeps } from "@/lib/fitness/rest-push";
import { runRestOp } from "@/lib/fitness/rest-timer";
import { restTimerInput } from "@/lib/validation/fitness";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  ctx: RouteContext<"/api/fitness/sessions/[id]/rest-timer">
) {
  const id = parseId((await ctx.params).id);
  if (id === null) return jsonError("Sesión no encontrada", 404);

  const parsed = await parseBody(request, restTimerInput);
  if ("response" in parsed) return parsed.response;

  try {
    const result = await runRestOp(restOpDeps, id, parsed.data);
    if (result === "not-found") return jsonError("Sesión no encontrada", 404);
    if (result === "closed") return jsonError("Esta sesión ya no está en curso.", 409);
    if (result === "invalid") return jsonError("Ejercicio inválido para esta sesión", 400);
    return NextResponse.json(result);
  } catch {
    return jsonError("Error al actualizar el descanso", 500);
  }
}
