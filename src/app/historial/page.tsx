import { redirect } from "next/navigation";
import { closePastPlans, getDayPlan } from "@/lib/daily-plan";
import { parseDateKey, resolveToday, toDateKey } from "@/lib/date";
import { isOnTheHour } from "@/lib/blocks";
import { BLOCK_TAG_LABELS } from "@/lib/block-tags";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { HistoryDatePicker } from "@/components/historial/HistoryDatePicker";
import { FocusCard } from "@/components/historial/FocusCard";
import { UsagePanel } from "@/components/usage/UsagePanel";
import { loadFocusSessionsByDay } from "@/lib/focus/load";
import { summarizeFocus } from "@/lib/focus/metrics";
import { ScreenTransition } from "@/components/layout/ScreenTransition";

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

  // One round trip: closing past days only touches the `closed` flag, which
  // this page does not read.
  const [, plan, focusSessions] = await Promise.all([
    closePastPlans(today),
    date ? getDayPlan(date) : null,
    date ? loadFocusSessionsByDay(date, date) : null,
  ]);
  const focus =
    date && plan && focusSessions
      ? summarizeFocus(focusSessions[toDateKey(date)] ?? [])
      : null;

  return (
    <ScreenTransition>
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
                    <UsagePanel dateKey={toDateKey(date)} todayKey={toDateKey(today)} />
                    {focus && <FocusCard summary={focus} />}
                  </div>

                  <div className="min-w-0 flex-1">
                    {plan.blocks.length === 0 ? (
                      <p className="py-6 text-sm text-muted-foreground">
                        Este día no tiene bloques.
                      </p>
                    ) : (
                      <ol className="border-y border-muted">
                        {plan.blocks.map((block) => (
                          <li
                            key={block.id}
                            className="flex min-h-11 items-center border-b border-muted last:border-b-0"
                          >
                            <span
                              className={`w-[50px] shrink-0 pl-1 text-[13px] tabular-nums ${
                                isOnTheHour(block.startTime)
                                  ? "font-semibold text-foreground"
                                  : "text-muted-foreground"
                              }`}
                            >
                              {block.startTime}
                            </span>
                            {/* Wraps instead of truncating: this is the only place to read it. */}
                            <span
                              className={`min-w-0 flex-1 break-words px-2 py-2.5 text-[15px] ${
                                block.completed
                                  ? "text-muted-foreground line-through"
                                  : ""
                              }`}
                            >
                              {block.activity}
                            </span>
                            {block.tag && (
                              <span className="shrink-0 px-1 text-[11px] font-bold text-accent">
                                {BLOCK_TAG_LABELS[block.tag]}
                              </span>
                            )}
                            <span className="flex h-11 w-11 shrink-0 items-center justify-center">
                              <span
                                aria-hidden
                                className={`flex h-[22px] w-[22px] items-center justify-center rounded border-2 ${
                                  block.completed
                                    ? "border-accent bg-accent text-accent-foreground"
                                    : "border-muted-foreground"
                                }`}
                              >
                                {block.completed && (
                                  <svg
                                    viewBox="0 0 24 24"
                                    className="h-4 w-4"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="3"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  >
                                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                                  </svg>
                                )}
                              </span>
                              <span className="sr-only">
                                {block.completed ? "hecho" : "pendiente"}
                              </span>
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
    </ScreenTransition>
  );
}
