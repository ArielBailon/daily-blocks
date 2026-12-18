import { NextResponse } from "next/server";
import { jsonError, parseBody, parseId } from "@/lib/fitness/http";
import { loadChecklist, setChecklistItem } from "@/lib/fitness/sessions";
import { checklistItemInput } from "@/lib/validation/fitness";

export const dynamic = "force-dynamic";

// Gym checklist of a session (47b): the Entrada and Salida items of its type
// with what is checked, in any status.
export async function GET(
  _request: Request,
  ctx: RouteContext<"/api/fitness/sessions/[id]/checklist">
) {
  const id = parseId((await ctx.params).id);
  if (id === null) return jsonError("Sesión no encontrada", 404);

  try {
    const checklist = await loadChecklist(id);
    return checklist
      ? NextResponse.json(checklist)
      : jsonError("Sesión no encontrada", 404);
  } catch {
    return jsonError("Error al leer la checklist", 500);
  }
}

// Marks or unmarks one item by id; only while the session is in progress.
export async function PUT(
  request: Request,
  ctx: RouteContext<"/api/fitness/sessions/[id]/checklist">
) {
  const id = parseId((await ctx.params).id);
  if (id === null) return jsonError("Sesión no encontrada", 404);

  const parsed = await parseBody(request, checklistItemInput);
  if ("response" in parsed) return parsed.response;

  try {
    const result = await setChecklistItem(id, parsed.data);
    if (result.ok) return NextResponse.json(result.checklist);
    if (result.reason === "not-found") return jsonError("Sesión no encontrada", 404);
    if (result.reason === "closed") {
      return jsonError("Esta sesión ya no está en curso.", 409);
    }
    return jsonError("Ítem inválido para esta sesión", 400);
  } catch {
    return jsonError("Error al guardar la checklist", 500);
  }
}
