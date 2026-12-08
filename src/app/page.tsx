import { closePastPlans, getDayPlan } from "@/lib/daily-plan";
import { redirect } from "next/navigation";
import { localMinutesOfDay, parseDateKey, resolveToday, toDateKey } from "@/lib/date";
import { foldCount } from "@/lib/blocks";
import { BlockList } from "@/components/hoy/BlockList";
import { PlanPanel } from "@/components/hoy/PlanPanel";
import { DEFAULT_END, DEFAULT_START } from "@/lib/default-blocks";
import { listPresets } from "@/lib/presets";
import { getActiveSession } from "@/lib/focus/service";
import { FocusProvider } from "@/components/focus/FocusProvider";
import { FocusBar } from "@/components/focus/FocusBar";
import { PcTimePanel } from "@/components/activitywatch/PcTimePanel";
import { DistractionAlert } from "@/components/activitywatch/DistractionAlert";
import { formatDateLong } from "@/lib/fitness/format";
import { ScreenTransition } from "@/components/layout/ScreenTransition";

export const dynamic = "force-dynamic";


export default async function HoyPage({
  searchParams,
}: {
  searchParams: Promise<{ fecha?: string | string[] }>;
}) {
  const { fecha } = await searchParams;
  const { date: today } = resolveToday();
  let date = today;
  if (fecha !== undefined) {
    const parsed = typeof fecha === "string" ? parseDateKey(fecha) : null;
    // "/" is the only URL for today; past days belong to history.
    if (!parsed || parsed.getTime() <= today.getTime()) {
      redirect("/");
    }
    date = parsed;
  }

  // One round trip: closing past days never touches today or a future day.
  const [, plan, presets, focusSession] = await Promise.all([
    closePastPlans(today),
    getDayPlan(date),
    listPresets(),
    // Undefined on failure: FocusProvider then loads the session itself.
    getActiveSession().catch(() => undefined),
  ]);
  const blocks = plan?.blocks ?? [];
  const dateKey = toDateKey(date);
  const isFuture = date.getTime() > today.getTime();
  // Start-at-Now (38c): fold earlier blocks on today's list only, computed once.
  const nowMinutes = localMinutesOfDay();
  const folded = isFuture ? 0 : foldCount(blocks, nowMinutes);
  const doneCount = blocks.filter((b) => b.completed).length;
  const longDate = formatDateLong(dateKey);
  const title = isFuture ? longDate : "Hoy";
  const status = isFuture
    ? `Día futuro · ${blocks.length > 0 ? `${blocks.length} bloques` : "sin generar"}`
    : `${longDate} · ${blocks.length > 0 ? `${doneCount} de ${blocks.length} hechos` : "sin generar"}`;

  return (
    <FocusProvider
      dateKey={dateKey}
      initialSession={focusSession}
      blocks={blocks.map(({ id, startTime, activity, tag }) => ({
        id,
        startTime,
        activity,
        tag,
      }))}
    >
    <ScreenTransition>
      <main className="flex flex-1 flex-col px-4 py-10 sm:px-6">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
          <PlanPanel
            key={dateKey}
            title={title}
            status={status}
            form={{
              dateKey,
              todayKey: toDateKey(today),
              hasBlocks: blocks.length > 0,
              initialStart: plan?.startTime ?? DEFAULT_START,
              initialEnd: plan?.endTime ?? DEFAULT_END,
              presets: presets.map(({ id, name, isDefault }) => ({ id, name, isDefault })),
            }}
          />

          <DistractionAlert dateKey={dateKey} />

          <div className="flex flex-col gap-6 md:flex-row-reverse md:items-start">
            <div className="flex flex-col gap-6 md:w-72 md:shrink-0 md:empty:hidden">
              <PcTimePanel dateKey={dateKey} />
            </div>
            <div className="min-w-0 flex-1">
              {blocks.length === 0 ? (
                <p className="py-6 text-sm text-muted-foreground">
                  Todavía no generaste este día. Elige el horario y pulsa Generar
                  día.
                </p>
              ) : (
                <BlockList
                  dateKey={dateKey}
                  blocks={blocks.map(({ id, startTime, activity, completed, tag }) => ({
                    id,
                    startTime,
                    activity,
                    completed,
                    tag,
                  }))}
                  folded={folded}
                  isToday={!isFuture}
                  initialMinutes={nowMinutes}
                  canComplete={!isFuture}
                  canFocus={!isFuture}
                />
              )}
            </div>
          </div>

          {blocks.length > 0 && (
            <p className="text-center text-sm text-muted-foreground">
              Se guarda automáticamente.
            </p>
          )}
        </div>
      </main>
    </ScreenTransition>
    <FocusBar />
    </FocusProvider>
  );
}
