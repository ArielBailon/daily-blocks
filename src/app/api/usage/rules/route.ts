import { NextResponse } from "next/server";
import { jsonError } from "@/lib/fitness/http";
import { getUsageRules, saveUsageRules } from "@/lib/usage/rules";
import { parseUsageRulesBody } from "@/lib/validation/usage";

export const dynamic = "force-dynamic";

// The PC's ActivityWatch category rules (46a). GET: session only. PUT: the
// session or USAGE_PC_TOKEN (enforced in the proxy gate).
export async function GET() {
  try {
    return NextResponse.json(await getUsageRules());
  } catch {
    return jsonError("Error al leer las reglas", 500);
  }
}

export async function PUT(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido", field: null }, { status: 400 });
  }
  const parsed = parseUsageRulesBody(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error, field: parsed.field }, { status: 400 });
  }

  try {
    return NextResponse.json(await saveUsageRules(parsed.data));
  } catch {
    return jsonError("Error al guardar las reglas", 500);
  }
}
