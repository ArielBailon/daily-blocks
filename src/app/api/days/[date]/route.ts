import { NextResponse } from "next/server";
import { resolveToday } from "@/lib/date";
import { loadDay } from "@/lib/daily-plan";
import { parseDayParam } from "@/lib/day-view";
import { getActiveSession } from "@/lib/focus/service";

export const dynamic = "force-dynamic";

// The Hoy screen's day (42): `today` or a date on or after today.
export async function GET(
  _request: Request,
  ctx: RouteContext<"/api/days/[date]">
) {
  const { date: raw } = await ctx.params;
  const { date: today } = resolveToday();
  const parsed = parseDayParam(raw, today);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  try {
    const [day, focusSession] = await Promise.all([
      loadDay(parsed.date, today),
      getActiveSession(),
    ]);
    return NextResponse.json({ ...day, focusSession });
  } catch {
    return NextResponse.json(
      { error: "Error al leer el día" },
      { status: 500 }
    );
  }
}
