import { NextResponse } from "next/server";
import { getAppearance, updateAppearance } from "@/lib/appearance/settings";
import { jsonError } from "@/lib/fitness/http";
import { appearanceInput } from "@/lib/validation/appearance";

export const dynamic = "force-dynamic";

// User palette (38a). Session only: not part of the read API.
export async function GET() {
  return NextResponse.json(await getAppearance());
}

export async function PUT(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido", field: null }, { status: 400 });
  }
  const parsed = appearanceInput.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return NextResponse.json({ error: issue.message, field: issue.path[0] ?? null }, { status: 400 });
  }

  try {
    return NextResponse.json(await updateAppearance(parsed.data));
  } catch {
    return jsonError("Error al guardar la paleta", 500);
  }
}
