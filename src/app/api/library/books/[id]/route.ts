import { NextResponse } from "next/server";
import { deleteBook, updateBook } from "@/lib/library/books";
import { parseRowId, updateBookInput } from "@/lib/validation/library";

const NOT_FOUND = { error: "Libro no encontrado" };

export async function PATCH(request: Request, ctx: RouteContext<"/api/library/books/[id]">) {
  const id = parseRowId((await ctx.params).id);
  if (id === null) return NextResponse.json(NOT_FOUND, { status: 404 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }
  const parsed = updateBookInput.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }
  try {
    const book = await updateBook(id, parsed.data);
    if (!book) return NextResponse.json(NOT_FOUND, { status: 404 });
    return NextResponse.json(book);
  } catch {
    return NextResponse.json({ error: "Error al guardar el libro" }, { status: 500 });
  }
}

export async function DELETE(_request: Request, ctx: RouteContext<"/api/library/books/[id]">) {
  const id = parseRowId((await ctx.params).id);
  if (id === null) return NextResponse.json(NOT_FOUND, { status: 404 });
  try {
    if (!(await deleteBook(id))) return NextResponse.json(NOT_FOUND, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Error al eliminar el libro" }, { status: 500 });
  }
}
