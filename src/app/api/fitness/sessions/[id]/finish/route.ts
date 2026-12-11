import { NextResponse } from "next/server";
import { jsonError, parseId } from "@/lib/fitness/http";
import { cancelRestPush } from "@/lib/fitness/rest-push";
import { finishSession, loadSessionDto } from "@/lib/fitness/sessions";
import { finishSessionInput } from "@/lib/validation/fitness";

export async function POST(
  request: Request,
  ctx: RouteContext<"/api/fitness/sessions/[id]/finish">
) {
  const id = parseId((await ctx.params).id);
  if (id === null) return jsonError("Sesión no encontrada", 404);

  // Optional body (33b, 43): { elbowPain, finishedAt }. A request without a body still works.
  let body: unknown = {};
  try {
    const text = await request.text();
    if (text.trim() !== "") body = JSON.parse(text);
  } catch {
    return jsonError("JSON inválido", 400);
  }
  const parsed = finishSessionInput.safeParse(body);
  if (!parsed.success) return jsonError(parsed.error.issues[0].message, 400);

  try {
    const result = await finishSession(id, parsed.data);
    if (!result.ok) {
      if (result.reason === "not-found") {
        return jsonError("Sesión no encontrada", 404);
      }
      if (result.reason === "closed") {
        return jsonError("Esta sesión ya no está en curso.", 409);
      }
      return jsonError("Completa al menos una serie para terminar", 400);
    }
    // The timer was cleared with the session; its push must not ring. A
    // repeated finish (43) changed nothing, so there is nothing to cancel.
    if (!result.already) await cancelRestPush(id);
    return NextResponse.json(await loadSessionDto(id));
  } catch {
    return jsonError("Error al terminar la sesión", 500);
  }
}
