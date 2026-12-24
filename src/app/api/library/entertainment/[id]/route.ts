import { NextResponse } from "next/server";
import { deleteEntertainment, updateEntertainment } from "@/lib/library/entertainment";
import { parseRowId, updateEntertainmentInput } from "@/lib/validation/library";

const NOT_FOUND = { error: "Título no encontrado" };

export async function PATCH(request: Request, ctx: RouteContext<"/api/library/entertainment/[id]">) {
  const id = parseRowId((await ctx.params).id);
  if (id === null) return NextResponse.json(NOT_FOUND, { status: 404 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }
  const parsed = updateEntertainmentInput.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }
  try {
    const row = await updateEntertainment(id, parsed.data);
    if (!row) return NextResponse.json(NOT_FOUND, { status: 404 });
    return NextResponse.json(row);
  } catch {
    return NextResponse.json({ error: "Error al guardar el título" }, { status: 500 });
  }
}

export async function DELETE(_request: Request, ctx: RouteContext<"/api/library/entertainment/[id]">) {
  const id = parseRowId((await ctx.params).id);
  if (id === null) return NextResponse.json(NOT_FOUND, { status: 404 });
  try {
    if (!(await deleteEntertainment(id))) return NextResponse.json(NOT_FOUND, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Error al eliminar el título" }, { status: 500 });
  }
}
