import { NextResponse } from "next/server";
import { createResource, listResources } from "@/lib/library/resources";
import { createResourceInput } from "@/lib/validation/library";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json({ resources: await listResources() });
  } catch {
    return NextResponse.json({ error: "Error al leer los links" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }
  const parsed = createResourceInput.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }
  try {
    return NextResponse.json(await createResource(parsed.data), { status: 201 });
  } catch {
    return NextResponse.json({ error: "Error al añadir el link" }, { status: 500 });
  }
}
