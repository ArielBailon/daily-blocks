import { NextResponse } from "next/server";
import { jsonError } from "@/lib/fitness/http";
import { getFitnessSettings, updateFitnessSettings } from "@/lib/fitness/settings";
import { fitnessSettingsInput } from "@/lib/validation/fitness";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json(await getFitnessSettings());
  } catch {
    return jsonError("Error al leer los ajustes", 500);
  }
}

export async function PUT(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("JSON inválido", 400);
  }
  const parsed = fitnessSettingsInput.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    // Name the field so the caller knows which value was rejected.
    return NextResponse.json(
      { error: issue.message, field: issue.path[0] ?? null },
      { status: 400 }
    );
  }

  try {
    return NextResponse.json(await updateFitnessSettings(parsed.data));
  } catch {
    return jsonError("Error al guardar los ajustes", 500);
  }
}
