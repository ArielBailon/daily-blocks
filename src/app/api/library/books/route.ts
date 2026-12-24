import { NextResponse } from "next/server";
import { createBook, listBooks } from "@/lib/library/books";
import { createBookInput } from "@/lib/validation/library";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json({ books: await listBooks() });
  } catch {
    return NextResponse.json({ error: "Error al leer los libros" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }
  const parsed = createBookInput.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }
  try {
    return NextResponse.json(await createBook(parsed.data), { status: 201 });
  } catch {
    return NextResponse.json({ error: "Error al añadir el libro" }, { status: 500 });
  }
}
