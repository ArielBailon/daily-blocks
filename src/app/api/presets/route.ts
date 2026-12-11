import { NextResponse } from "next/server";
import { createPreset, listPresets } from "@/lib/presets";
import { createPresetInput } from "@/lib/validation/preset";
import { presetErrorResponse } from "@/lib/preset-http";

export const dynamic = "force-dynamic";

// Presets in their list order (42): the Android client's "Generar día" picker.
export async function GET() {
  try {
    return NextResponse.json({ presets: await listPresets() });
  } catch {
    return NextResponse.json(
      { error: "Error al leer las plantillas" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }
  const parsed = createPresetInput.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0].message },
      { status: 400 }
    );
  }
  try {
    const result = await createPreset(parsed.data);
    if (result.kind !== "ok") return presetErrorResponse(result);
    return NextResponse.json(result.preset, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Error al crear la plantilla" },
      { status: 500 }
    );
  }
}
