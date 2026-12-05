import { redirect } from "next/navigation";
import { closePastPlans, getDayPlan } from "@/lib/daily-plan";
import { parseDateKey, resolveToday, toDateKey } from "@/lib/date";
import { isOnTheHour } from "@/lib/blocks";
import { BLOCK_TAG_LABELS } from "@/lib/block-tags";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { HistoryDatePicker } from "@/components/historial/HistoryDatePicker";
import { FocusCard } from "@/components/historial/FocusCard";
import { PcTimePanel } from "@/components/activitywatch/PcTimePanel";
import { loadFocusSessionsByDay } from "@/lib/focus/load";
import { summarizeFocus } from "@/lib/focus/metrics";

export const dynamic = "force-dynamic";

const DAY_MS = 86_400_000;

// DailyPlan.date is stored as UTC midnight of the calendar day.
const dayFormat = new Intl.DateTimeFormat("es", {
  timeZone: "UTC",
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});

export default async function HistorialPage({
  searchParams,
}: {
  searchParams: Promise<{ fecha?: string | string[] }>;
}) {
  const { fecha } = await searchParams;
  const { date: today } = resolveToday();
  const maxKey = toDateKey(new Date(today.getTime() - DAY_MS));

  let date: Date | null = null;
  if (fecha !== undefined) {
    const parsed = typeof fecha === "string" ? parseDateKey(fecha) : null;
    // Only past days belong to history; today and later are planned in "Hoy".
    if (!parsed || parsed.getTime() >= today.getTime()) {
      redirect("/historial");
    }
    date = parsed;
  }

  await closePastPlans(today);
  const plan = date ? await getDayPlan(date) : null;
  const focus =
    date && plan
      ? summarizeFocus(
          (await loadFocusSessionsByDay(date, date))[toDateKey(date)] ?? []
        )
      : null;

  return (
    <main className="flex flex-1 flex-col px-4 py-10 sm:px-6">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        <ScreenHeader
          title="Historial"
          status={
            !date
              ? "Elige una fecha"
              : plan && plan.blocks.length > 0
                ? `${dayFormat.format(date)} · ${plan.blocks.filter((b) => b.completed).length} de ${plan.blocks.length} hechos`
                : dayFormat.format(date)
          }
        />

        <HistoryDatePicker
          dateKey={date ? toDateKey(date) : null}
          maxKey={maxKey}
        />

        {!date ? (
          <p className="text-muted-foreground">
            Elige una fecha para ver ese día.
          </p>
        ) : (
          <>
            {!plan ? (
              <p className="text-muted-foreground">
                No hay nada registrado para este día.
              </p>
            ) : (
              <div className="flex flex-col gap-6 md:flex-row-reverse md:items-start">
                <div className="flex flex-col gap-6 md:w-72 md:shrink-0 md:empty:hidden">
                  <PcTimePanel dateKey={toDateKey(date)} />
                  {focus && <FocusCard summary={focus} />}
                </div>

                <div className="min-w-0 flex-1 overflow-hidden rounded-xl border border-muted bg-surface">
                  {plan.blocks.length === 0 ? (
                    <p className="px-4 py-6 text-sm text-muted-foreground">
                      Este día no tiene bloques.
                    </p>
                  ) : (
                    <ol>
                      {plan.blocks.map((block) => (
                        <li
                          key={block.id}
                          className={`flex border-b border-muted last:border-b-0 ${
                            isOnTheHour(block.startTime)
                              ? "bg-foreground/[0.025]"
                              : ""
                          }`}
                        >
                          <div className="flex w-20 shrink-0 flex-col items-end justify-center border-r border-muted px-3 py-2">
                            <span
                              className={`text-sm tabular-nums ${
                                isOnTheHour(block.startTime)
                                  ? "font-semibold text-foreground"
                                  : "text-muted-foreground"
                              }`}
                            >
                              {block.startTime}
                            </span>
                            {block.tag && (
                              <span className="text-xs text-accent">
                                {BLOCK_TAG_LABELS[block.tag]}
                              </span>
                            )}
                          </div>
                          <span
                            className={`min-h-12 min-w-0 flex-1 break-words px-3 py-3 ${
                              block.completed
                                ? "text-muted-foreground line-through"
                                : ""
                            }`}
                          >
                            {block.activity}
                          </span>
                          <span className="flex h-12 w-12 shrink-0 items-center justify-center">
                            <input
                              type="checkbox"
                              checked={block.completed}
                              readOnly
                              disabled
                              aria-label={`Completado ${block.startTime}`}
                              className="h-4 w-4 accent-accent"
                            />
                          </span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
