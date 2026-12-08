import { DeloadCard } from "@/components/fitness/DeloadCard";
import { QuickStart } from "@/components/fitness/QuickStart";
import { WeightCard } from "@/components/fitness/WeightCard";
import { loadDashboard } from "@/lib/fitness/dashboard";
import { loadDeloadState } from "@/lib/fitness/deload-state";
import { formatDateShort, formatSet } from "@/lib/fitness/format";
import { ROW, ROW_LIST, SECTION, SECTION_LABEL } from "@/components/layout/sections";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { ScreenTransition } from "@/components/layout/ScreenTransition";

export const dynamic = "force-dynamic";

const CARD = SECTION;
const CARD_TITLE = SECTION_LABEL;

export default async function FitnessDashboardPage() {
  const [data, deload] = await Promise.all([loadDashboard(), loadDeloadState()]);
  const { stats } = data;

  return (
    <ScreenTransition>
      <main className="flex flex-1 flex-col px-4 py-8 sm:px-6">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
          <ScreenHeader title="Resumen" />

          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
            <div className="flex flex-col gap-6">
              <WeightCard
                initialEntries={data.weights}
                initialGoal={data.goal}
                todayKey={data.todayKey}
              />

              <section className={SECTION}>
                <h2 className={SECTION_LABEL}>Esta semana</h2>
                <dl className={ROW_LIST}>
                  <Stat value={stats.streak} label="Racha (días)" />
                  <Stat value={`${stats.thisWeek} / 5`} label="Esta semana" />
                  <Stat value={stats.total} label="Sesiones" />
                </dl>
              </section>
            </div>

            <div className="flex flex-col gap-6">
              <QuickStart
                days={data.days}
                todayWeekday={data.todayWeekday}
                active={data.active}
              />

              <DeloadCard state={deload} />

              <section className={CARD}>
                <h2 className={CARD_TITLE}>Mejores marcas (1RM estimado)</h2>
                {data.topPRs.length === 0 ? (
                  <p className="text-muted-foreground">
                    Aún no hay marcas. Termina tu primera sesión para empezar.
                  </p>
                ) : (
                  <ol className={ROW_LIST}>
                    {data.topPRs.map((pr, i) => (
                      <li key={pr.exerciseId} className={ROW}>
                        <span>
                          <span className="mr-2 text-pr-gold tabular-nums">
                            {i + 1}
                          </span>
                          {pr.name}
                        </span>
                        <span className="shrink-0 text-right tabular-nums">
                          <span className="font-semibold">
                            {formatSet(pr.weightKg, pr.reps)}
                          </span>
                          <span className="block text-xs text-muted-foreground">
                            {formatDateShort(pr.date)}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </section>

              <section className={CARD}>
                <h2 className={CARD_TITLE}>Cardio semanal</h2>
                <ul className={`${ROW_LIST} text-muted-foreground`}>
                  <li className={ROW}>5 × 20 min post-sesión en zona 2 (8–12 % de inclinación)</li>
                  <li className={ROW}>2 × 60 min de paseo, jueves y domingo</li>
                </ul>
                <p className="text-[13px] text-muted-foreground">Total: ~220 min</p>
              </section>
            </div>
          </div>
        </div>
      </main>
    </ScreenTransition>
  );
}

function Stat({ value, label }: { value: string | number; label: string }) {
  return (
    <div className={ROW}>
      <dt>{label}</dt>
      <dd className="font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
