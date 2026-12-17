import { NextResponse } from "next/server";
import { resolveToday, toDateKey } from "@/lib/date";
import { jsonError } from "@/lib/fitness/http";
import { saveUsageDay } from "@/lib/usage/days";
import { parseUsageDate, parseUsageDayBody, parseUsageDevice } from "@/lib/validation/usage";

export const dynamic = "force-dynamic";

// Upload one whole day of usage for one device (46a). The session may upload
// both devices; USAGE_PC_TOKEN only `pc` (enforced in the proxy gate).
export async function PUT(
  request: Request,
  ctx: RouteContext<"/api/usage/days/[date]/[device]">
) {
  const { date: rawDate, device: rawDevice } = await ctx.params;
  const now = new Date();
  const { date: today } = resolveToday(now);

  const date = parseUsageDate(rawDate, today);
  if (!date.ok) return NextResponse.json({ error: date.error, field: date.field }, { status: 400 });
  const device = parseUsageDevice(rawDevice);
  if (!device.ok) {
    return NextResponse.json({ error: device.error, field: device.field }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido", field: null }, { status: 400 });
  }
  const parsed = parseUsageDayBody(body, device.value, date.value, now.getTime());
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error, field: parsed.field }, { status: 400 });
  }

  try {
    const result = await saveUsageDay(device.value, date.value, parsed.data);
    return NextResponse.json({
      date: toDateKey(date.value),
      device: device.value,
      stored: result.stored,
      updatedAt: result.updatedAt.toISOString(),
    });
  } catch {
    return jsonError("Error al guardar el uso", 500);
  }
}
