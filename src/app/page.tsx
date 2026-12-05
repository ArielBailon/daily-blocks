import { closePastPlans, getDayPlan } from "@/lib/daily-plan";
import { redirect } from "next/navigation";
import { parseDateKey, resolveToday, toDateKey } from "@/lib/date";
import { GenerateDayForm } from "@/components/hoy/GenerateDayForm";
import { BlockRow } from "@/components/hoy/BlockRow";
import { DEFAULT_END, DEFAULT_START } from "@/lib/default-blocks";
import { listPresets } from "@/lib/presets";
import { FocusProvider } from "@/components/focus/FocusProvider";
import { FocusBar } from "@/components/focus/FocusBar";
import { PcTimePanel } from "@/components/activitywatch/PcTimePanel";
import { DistractionAlert } from "@/components/activitywatch/DistractionAlert";
import { formatDateLong } from "@/lib/fitness/format";
import { ScreenHeader } from "@/components/layout/ScreenHeader";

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

  await closePastPlans(today);
  const [plan, presets] = await Promise.all([getDayPlan(date), listPresets()]);
  const blocks = plan?.blocks ?? [];
  const dateKey = toDateKey(date);
  const isFuture = date.getTime() > today.getTime();
  const doneCount = blocks.filter((b) => b.completed).length;
  const longDate = formatDateLong(dateKey);
  const title = isFuture ? longDate : "Hoy";
  const status = isFuture
    ? `Día futuro · ${blocks.length > 0 ? `${blocks.length} bloques` : "sin generar"}`
    : `${longDate} · ${blocks.length > 0 ? `${doneCount} de ${blocks.length} hechos` : "sin generar"}`;

  return (
    <FocusProvider
      dateKey={dateKey}
      blocks={blocks.map(({ id, startTime, activity, tag }) => ({
        id,
        startTime,
        activity,
        tag,
      }))}
    >
    <main className="flex flex-1 flex-col px-4 py-10 sm:px-6">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        <ScreenHeader title={title} status={status} />

        <DistractionAlert dateKey={dateKey} />

        <GenerateDayForm
          key={dateKey}
          dateKey={dateKey}
          todayKey={toDateKey(today)}
          hasBlocks={blocks.length > 0}
          initialStart={plan?.startTime ?? DEFAULT_START}
          initialEnd={plan?.endTime ?? DEFAULT_END}
          presets={presets.map(({ id, name, isDefault }) => ({ id, name, isDefault }))}
        />

        <div className="flex flex-col gap-6 md:flex-row-reverse md:items-start">
          <div className="flex flex-col gap-6 md:w-72 md:shrink-0 md:empty:hidden">
            <PcTimePanel dateKey={dateKey} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="overflow-hidden rounded-xl border border-muted bg-surface">
              {blocks.length === 0 ? (
                <p className="px-4 py-6 text-sm text-muted-foreground">
                  Todavía no generaste este día. Elige el horario y pulsa Generar
                  día.
                </p>
              ) : (
                <ol>
                  {blocks.map((block) => (
                    <BlockRow
                      key={block.id}
                      dateKey={dateKey}
                      id={block.id}
                      startTime={block.startTime}
                      initialActivity={block.activity}
                      initialCompleted={block.completed}
                      initialTag={block.tag}
                      canComplete={!isFuture}
                      canFocus={!isFuture}
                    />
                  ))}
                </ol>
              )}
            </div>
          </div>
        </div>

        {blocks.length > 0 && (
          <p className="text-center text-sm text-muted-foreground">
            Se guarda automáticamente.
          </p>
        )}
      </div>
    </main>
    <FocusBar />
    </FocusProvider>
  );
}
