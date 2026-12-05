import type { WeekResult, WeeklyRuleId } from "@/lib/arc/rules";
import { formatFocusMinutes } from "@/lib/focus/metrics";
import { ROW, ROW_LIST, SECTION, SECTION_LABEL } from "@/components/layout/sections";

const RULES: { id: WeeklyRuleId; label: string }[] = [
  { id: "GYM", label: "Gym (días)" },
  { id: "WALK", label: "Caminatas (días)" },
  { id: "JOB_HUNTING", label: "Job Hunting (bloques)" },
];

export function WeekPace({
  week,
  focusMinutes,
}: {
  week: WeekResult;
  focusMinutes: number;
}) {
  return (
    <section className={SECTION}>
      <h2 className={SECTION_LABEL}>Semana actual</h2>
      <ul className={ROW_LIST}>
        {RULES.map(({ id, label }) => (
          <li key={id} className={ROW}>
            <span>{label}</span>
            <span className="tabular-nums">
              <span className="font-semibold">{week.rules[id].count}</span>
              <span className="text-muted-foreground"> / {week.rules[id].target}</span>
            </span>
          </li>
        ))}
        <li className={ROW}>
          <span>Foco</span>
          <span className="font-semibold tabular-nums">
            {formatFocusMinutes(focusMinutes)}
          </span>
        </li>
      </ul>
    </section>
  );
}
