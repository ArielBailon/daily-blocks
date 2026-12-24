import { NextResponse } from "next/server";
import { createEntertainment, listEntertainment } from "@/lib/library/entertainment";
import { createEntertainmentInput } from "@/lib/validation/library";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json({ entertainment: await listEntertainment() });
  } catch {
    return NextResponse.json({ error: "Error al leer la lista" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }
  const parsed = createEntertainmentInput.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }
  try {
    return NextResponse.json(await createEntertainment(parsed.data), { status: 201 });
  } catch {
    return NextResponse.json({ error: "Error al añadir el título" }, { status: 500 });
  }
}
