import { NextResponse } from "next/server";
import { cancelDeload } from "@/lib/fitness/deload-state";
import { jsonError, parseId } from "@/lib/fitness/http";

export async function DELETE(
  _request: Request,
  ctx: RouteContext<"/api/fitness/deload/[id]">
) {
  const id = parseId((await ctx.params).id);
  if (id === null) return jsonError("Descarga no encontrada", 404);

  try {
    const result = await cancelDeload(id);
    if (!result.ok) {
      return result.reason === "not-found"
        ? jsonError("Descarga no encontrada", 404)
        : jsonError("Esa descarga ya terminó", 409);
    }
    return NextResponse.json({ ok: true });
  } catch {
    return jsonError("Error al cancelar la descarga", 500);
  }
}
