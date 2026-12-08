import { closePastPlans } from "@/lib/daily-plan";
import { parseDateKey, resolveToday, toDateKey } from "@/lib/date";
import { ARC_DAYS, ARC_START } from "@/lib/arc/config";
import { loadArcPlans } from "@/lib/arc/load";
import { addDays } from "@/lib/arc/rules";
import { loadFocusSessionsByDay } from "@/lib/focus/load";
import {
  emptyFocusSummary,
  focusTotalForDays,
  summarizeByDay,
} from "@/lib/focus/metrics";
import { computeArc } from "@/lib/arc/summary";
import { arcFocusRange, arcProgress, currentWeek, parseDayParam } from "@/lib/arc/view";
import { ROW, ROW_LIST, SECTION, SECTION_LABEL } from "@/components/layout/sections";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { ArcGrid } from "@/components/winter-arc/ArcGrid";
import { DayDetail } from "@/components/winter-arc/DayDetail";
import { RulePercentages } from "@/components/winter-arc/RulePercentages";
import { WeekPace } from "@/components/winter-arc/WeekPace";
import { ScreenTransition } from "@/components/layout/ScreenTransition";

export const dynamic = "force-dynamic";

export default async function WinterArcPage({
  searchParams,
}: {
  searchParams: Promise<{ dia?: string | string[] }>;
}) {
  const { dia } = await searchParams;
  const { date: today } = resolveToday();
  const todayKey = toDateKey(today);

  const range = arcFocusRange();
  const focusFrom = parseDateKey(range.from);
  const focusTo = parseDateKey(range.to);
  // One round trip: closing past days only touches the `closed` flag, which
  // this page does not read.
  const [, plans, focusSessions] = await Promise.all([
    closePastPlans(today),
    loadArcPlans(),
    focusFrom && focusTo ? loadFocusSessionsByDay(focusFrom, focusTo) : null,
  ]);
  const summary = computeArc(plans, todayKey);
  const progress = arcProgress(todayKey);
  const week = currentWeek(summary, todayKey);
  const focusByDay = focusSessions ? summarizeByDay(focusSessions) : {};
  const weekFocusMinutes = week
    ? focusTotalForDays(
        focusByDay,
        Array.from({ length: 7 }, (_, i) => addDays(week.weekStart, i))
      )
    : 0;

  const requested = parseDayParam(dia);
  const selected =
    requested ?? (progress.kind === "during" ? progress.day : null);
  const detail = selected ? summary.days[selected - 1] : null;

  return (
    <ScreenTransition>
      <main className="flex flex-1 flex-col px-4 py-10 sm:px-6">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
          <ScreenHeader
            title="Winter Arc"
            status={
              progress.kind === "before"
                ? `El reto empieza el ${ARC_START}.`
                : progress.kind === "during"
                  ? `Día ${progress.day} de ${ARC_DAYS}`
                  : `El reto de ${ARC_DAYS} días terminó.`
            }
          />

          <section className={SECTION}>
            <h2 className={SECTION_LABEL}>Rachas</h2>
            <dl className={ROW_LIST}>
              <div className={ROW}>
                <dt>Racha actual</dt>
                <dd className="font-semibold tabular-nums">{summary.streak.current}</dd>
              </div>
              <div className={ROW}>
                <dt>Mejor racha</dt>
                <dd className="font-semibold tabular-nums">{summary.streak.best}</dd>
              </div>
            </dl>
          </section>

          <div className="grid gap-6 md:grid-cols-2">
            {week && <WeekPace week={week} focusMinutes={weekFocusMinutes} />}
            <RulePercentages rules={summary.rules} />
          </div>

          <ArcGrid days={summary.days} todayKey={todayKey} selected={selected} />
          {detail && (
            <DayDetail
              day={detail}
              focus={focusByDay[detail.date] ?? emptyFocusSummary()}
            />
          )}
        </div>
      </main>
    </ScreenTransition>
  );
}
