import Link from "next/link";
import type { ArcDayResult } from "@/lib/arc/summary";
import {
  STATUS_CLASSES,
  STATUS_LABELS,
  STATUS_ORDER,
} from "@/components/winter-arc/status";
import { SECTION, SECTION_LABEL } from "@/components/layout/sections";

export function ArcGrid({
  days,
  todayKey,
  selected,
}: {
  days: ArcDayResult[];
  todayKey: string;
  selected: number | null;
}) {
  return (
    <section className={SECTION}>
      <h2 className={SECTION_LABEL}>
        90 días
      </h2>
      <ol className="grid grid-cols-6 gap-1.5 sm:grid-cols-10">
        {days.map((day) => {
          const isToday = day.date === todayKey;
          const isSelected = selected === day.dayNumber;
          return (
            <li key={day.date}>
              <Link
                href={`/winter-arc?dia=${day.dayNumber}`}
                aria-label={`Día ${day.dayNumber}, ${STATUS_LABELS[day.status]}${
                  isToday ? ", hoy" : ""
                }`}
                aria-current={isSelected ? "true" : undefined}
                className={`flex h-10 items-center justify-center rounded-md text-sm tabular-nums ${
                  STATUS_CLASSES[day.status]
                } ${
                  // An accent ring would vanish on an accent cell: underline today instead.
                  isToday ? "font-bold underline decoration-2 underline-offset-2" : ""
                } ${
                  isSelected
                    ? "ring-2 ring-foreground ring-offset-2 ring-offset-background"
                    : ""
                }`}
              >
                {day.dayNumber}
              </Link>
            </li>
          );
        })}
      </ol>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
        {STATUS_ORDER.map((status) => (
          <li key={status} className="flex items-center gap-1.5">
            <span aria-hidden className={`h-3 w-3 rounded-sm ${STATUS_CLASSES[status]}`} />
            <span className="first-letter:uppercase">{STATUS_LABELS[status]}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
