import { NextResponse } from "next/server";
import { deleteResource, updateResource } from "@/lib/library/resources";
import { parseRowId, updateResourceInput } from "@/lib/validation/library";

const NOT_FOUND = { error: "Link no encontrado" };

export async function PATCH(request: Request, ctx: RouteContext<"/api/library/resources/[id]">) {
  const id = parseRowId((await ctx.params).id);
  if (id === null) return NextResponse.json(NOT_FOUND, { status: 404 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }
  const parsed = updateResourceInput.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }
  try {
    const row = await updateResource(id, parsed.data);
    if (!row) return NextResponse.json(NOT_FOUND, { status: 404 });
    return NextResponse.json(row);
  } catch {
    return NextResponse.json({ error: "Error al guardar el link" }, { status: 500 });
  }
}

export async function DELETE(_request: Request, ctx: RouteContext<"/api/library/resources/[id]">) {
  const id = parseRowId((await ctx.params).id);
  if (id === null) return NextResponse.json(NOT_FOUND, { status: 404 });
  try {
    if (!(await deleteResource(id))) return NextResponse.json(NOT_FOUND, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Error al eliminar el link" }, { status: 500 });
  }
}
