import type { ArcDayResult } from "@/lib/arc/summary";
import { STATUS_LABELS } from "@/components/winter-arc/status";
import { ROW, ROW_LIST, SECTION } from "@/components/layout/sections";
import { parseDateKey } from "@/lib/date";
import { formatFocusMinutes, type FocusDaySummary } from "@/lib/focus/metrics";

const dayFormat = new Intl.DateTimeFormat("es", {
  timeZone: "UTC",
  weekday: "long",
  day: "numeric",
  month: "long",
});

const RULES = [
  { id: "DEEP", label: "Deep" },
  { id: "SCREENS_OFF", label: "Pantallas" },
] as const;

export function DayDetail({
  day,
  focus,
}: {
  day: ArcDayResult;
  focus: FocusDaySummary;
}) {
  const sessions = focus.completed + focus.abandoned;
  const date = parseDateKey(day.date);
  return (
    <section className={SECTION}>
      <h2 className="text-[19px] leading-tight font-semibold">
        Día {day.dayNumber}
        {date && (
          <span className="text-muted-foreground">
            {" · "}
            {dayFormat.format(date)}
          </span>
        )}
      </h2>
      <p className="text-sm text-muted-foreground">
        Estado: {STATUS_LABELS[day.status]}
        {!day.hasPlan && " · sin plan registrado"}
      </p>
      <ul className={ROW_LIST}>
        {RULES.map(({ id, label }) => {
          const rule = day.rules[id];
          return (
            <li key={id} className={ROW}>
              <span>{label}</span>
              <span className="tabular-nums">
                {rule.applicable ? (
                  <>
                    <span className="font-semibold">{rule.value}</span>
                    <span className="text-muted-foreground"> / {rule.target}</span>
                    <span className="text-muted-foreground">
                      {" · "}
                      {rule.passed ? "cumple" : "no cumple"}
                    </span>
                  </>
                ) : (
                  <span className="text-muted-foreground">No aplica</span>
                )}
              </span>
            </li>
          );
        })}
        <li className={ROW}>
          <span>Foco</span>
          <span className="tabular-nums">
            {sessions === 0 ? (
              <span className="text-muted-foreground">Sin sesiones</span>
            ) : (
              <>
                <span className="font-semibold">
                  {formatFocusMinutes(focus.minutes)}
                </span>
                <span className="text-muted-foreground">
                  {" · "}
                  {sessions} {sessions === 1 ? "sesión" : "sesiones"}
                </span>
              </>
            )}
          </span>
        </li>
      </ul>
    </section>
  );
}
