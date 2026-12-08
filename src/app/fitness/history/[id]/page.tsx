import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { parseId } from "@/lib/fitness/http";
import { formatDateLong } from "@/lib/fitness/format";
import { loadSessionSummary } from "@/lib/fitness/session-summary";
import { STATUS_CHIP } from "@/lib/fitness/status-chip";
import { formatWalk } from "@/lib/fitness/walk";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { ROW, ROW_LIST, SECTION, SECTION_LABEL } from "@/components/layout/sections";
import { ScreenTransition } from "@/components/layout/ScreenTransition";

export const dynamic = "force-dynamic";

const kgText = (kg: number) => `${kg.toLocaleString("es-ES")} kg`;
const signed = (n: number, unit: string) => `${n > 0 ? "+" : n < 0 ? "−" : "±"}${Math.abs(n).toLocaleString("es-ES")}${unit}`;
const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;

const CARD = SECTION;
const LABEL = SECTION_LABEL;

// Post-session summary (34c).
export default async function SessionSummaryPage(props: PageProps<"/fitness/history/[id]">) {
  const id = parseId((await props.params).id);
  if (id === null) notFound();
  const result = await loadSessionSummary(id);
  if (!result) notFound();
  if (result.kind === "in-progress") redirect("/fitness/workout");
  const s = result.summary;

  return (
    <ScreenTransition>
      <main className="flex flex-1 flex-col px-4 py-8 sm:px-6">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
          <div className="flex flex-col gap-1">
            <Link href="/fitness/history" className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground">
              ← Historial
            </Link>
            <ScreenHeader title={s.name} status={formatDateLong(s.date)} />
          </div>

          <dl className={ROW_LIST}>
            <div className={ROW}>
              <dt>Duración</dt>
              <dd className="font-semibold tabular-nums">{s.durationMin ?? "—"} min</dd>
            </div>
            <div className={ROW}>
              <dt>Series</dt>
              <dd className="tabular-nums">
                <span className="font-semibold">{s.sets}</span>
                <span className="text-muted-foreground"> · {s.reps} reps</span>
              </dd>
            </div>
          </dl>

          {s.walk && (
            <section className={CARD}>
              <h2 className={LABEL}>Caminata</h2>
              <p className={`${ROW} border-y tabular-nums`}>{formatWalk(s.walk) || "Hecha"}</p>
            </section>
          )}

          <section className={CARD}>
            <h2 className={LABEL}>PRs</h2>
            {s.prs.length === 0 ? (
              <p className="text-muted-foreground">Sin PRs hoy</p>
            ) : (
              <ul className={ROW_LIST}>
                {s.prs.map((pr) => (
                  <li key={pr.name} className={ROW}>
                    <span>{pr.name}</span>
                    <span className="tabular-nums font-semibold">{pr.best}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={CARD}>
            <h2 className={LABEL}>Volumen</h2>
            <p className="text-[19px] font-semibold tabular-nums">{kgText(s.tonnage.kg)}</p>
            {s.tonnage.previous === null ? (
              <p className="text-muted-foreground">Primera vez de este día</p>
            ) : (
              <p className="tabular-nums text-muted-foreground">
                {signed(s.tonnage.diffKg, " kg")}
                {s.tonnage.diffPct !== null && ` (${signed(s.tonnage.diffPct, " %")})`} frente a la última vez (
                {kgText(s.tonnage.previous)})
              </p>
            )}
          </section>

          <section className={CARD}>
            <h2 className={LABEL}>Descanso</h2>
            {s.rest === null ? (
              <p className="text-muted-foreground">Sin datos de descanso</p>
            ) : (
              <p className="tabular-nums">
                <span className="font-semibold">{clock(s.rest.avgSec)}</span> de media{" "}
                <span className="text-muted-foreground">(objetivo {clock(s.rest.targetSec)})</span>
              </p>
            )}
          </section>

          <section className={CARD}>
            <h2 className={LABEL}>Próxima sesión</h2>
            <ul className={ROW_LIST}>
              {s.next.map((n, i) => (
                <li
                  key={`${n.name}-${i}`}
                  className="flex min-h-11 flex-col justify-center gap-1 border-b border-muted py-2 last:border-b-0"
                >
                  <p className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-semibold">{n.name}</span>
                    <span className="tabular-nums">{n.sets}</span>
                  </p>
                  <p className="flex flex-wrap items-baseline gap-2 text-sm">
                    <span className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${STATUS_CHIP[n.status].className}`}>
                      {STATUS_CHIP[n.status].label}
                    </span>
                    <span className="text-muted-foreground">{n.reason}</span>
                  </p>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </main>
    </ScreenTransition>
  );
}
