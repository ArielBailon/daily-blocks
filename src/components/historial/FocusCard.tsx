import { ROW, ROW_LIST, SECTION, SECTION_LABEL } from "@/components/layout/sections";
import { formatFocusMinutes, type FocusDaySummary } from "@/lib/focus/metrics";

export function FocusCard({ summary }: { summary: FocusDaySummary }) {
  const sessions = summary.completed + summary.abandoned;
  const rows = [
    { label: "Minutos de foco", value: formatFocusMinutes(summary.minutes) },
    { label: "Sesiones completadas", value: String(summary.completed) },
    { label: "Sesiones abandonadas", value: String(summary.abandoned) },
    { label: "Descansos saltados", value: String(summary.breaksSkipped) },
  ];

  return (
    <section className={SECTION}>
      <h3 className={SECTION_LABEL}>Foco</h3>
      {sessions === 0 ? (
        <p className="text-sm text-muted-foreground">Sin sesiones de foco.</p>
      ) : (
        <dl className={ROW_LIST}>
          {rows.map(({ label, value }) => (
            <div key={label} className={ROW}>
              <dt>{label}</dt>
              <dd className="tabular-nums font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
