import type { ArcSummary, RuleId } from "@/lib/arc/summary";
import { percent } from "@/lib/arc/view";
import { ROW, ROW_LIST, SECTION, SECTION_LABEL } from "@/components/layout/sections";

const RULES: { id: RuleId; label: string; scope: string }[] = [
  { id: "DEEP", label: "Deep", scope: "días" },
  { id: "SCREENS_OFF", label: "Pantallas", scope: "días" },
  { id: "GYM", label: "Gym", scope: "semanas" },
  { id: "WALK", label: "Caminata", scope: "semanas" },
  { id: "JOB_HUNTING", label: "Job Hunting", scope: "semanas" },
];

export function RulePercentages({ rules }: { rules: ArcSummary["rules"] }) {
  return (
    <section className={SECTION}>
      <h2 className={SECTION_LABEL}>Cumplimiento por regla</h2>
      <ul className={ROW_LIST}>
        {RULES.map(({ id, label, scope }) => {
          const { passed, total } = rules[id];
          const pct = percent(passed, total);
          return (
            <li key={id} className={ROW}>
              <span>{label}</span>
              <span className="tabular-nums text-muted-foreground">
                {pct === null ? (
                  "Sin datos"
                ) : (
                  <>
                    <span className="font-semibold text-foreground">{pct}%</span>{" "}
                    ({passed}/{total} {scope})
                  </>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
