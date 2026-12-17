import { NextResponse } from "next/server";
import { resolveToday } from "@/lib/date";
import { jsonError } from "@/lib/fitness/http";
import { loadUsageDay } from "@/lib/usage/days";
import { parseUsageDate } from "@/lib/validation/usage";

export const dynamic = "force-dynamic";

// One day of usage for both devices (46a): `today` or a date from today - 7
// to today. Session only.
export async function GET(_request: Request, ctx: RouteContext<"/api/usage/days/[date]">) {
  const { date: raw } = await ctx.params;
  const now = new Date();
  const { date: today } = resolveToday(now);

  const date = parseUsageDate(raw, today, true);
  if (!date.ok) return jsonError(date.error, 400);

  try {
    return NextResponse.json(await loadUsageDay(date.value, today, now));
  } catch {
    return jsonError("Error al leer el uso", 500);
  }
}
