import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { parseId } from "@/lib/fitness/http";
import { formatDateLong } from "@/lib/fitness/format";
import { loadSessionSummary } from "@/lib/fitness/session-summary";
import { STATUS_CHIP } from "@/lib/fitness/status-chip";
import { formatWalk } from "@/lib/fitness/walk";

export const dynamic = "force-dynamic";

const kgText = (kg: number) => `${kg.toLocaleString("es-ES")} kg`;
const signed = (n: number, unit: string) => `${n > 0 ? "+" : n < 0 ? "−" : "±"}${Math.abs(n).toLocaleString("es-ES")}${unit}`;
const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;

const CARD = "flex flex-col gap-2 rounded-xl border border-muted bg-surface p-4";
const LABEL = "text-sm font-semibold uppercase tracking-wide text-muted-foreground";

// Post-session summary (34c).
export default async function SessionSummaryPage(props: PageProps<"/fitness/history/[id]">) {
  const id = parseId((await props.params).id);
  if (id === null) notFound();
  const result = await loadSessionSummary(id);
  if (!result) notFound();
  if (result.kind === "in-progress") redirect("/fitness/workout");
  const s = result.summary;

  return (
    <main className="flex flex-1 flex-col px-4 py-8 sm:px-6">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
        <header className="flex flex-col gap-1">
          <Link href="/fitness/history" className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground">
            ← Historial
          </Link>
          <p className="text-sm text-muted-foreground first-letter:uppercase">{formatDateLong(s.date)}</p>
          <h1 className="text-3xl font-bold">{s.name}</h1>
        </header>

        <section className={`${CARD} sm:flex-row sm:justify-between`}>
          <p>
            <span className="text-2xl font-semibold tabular-nums">{s.durationMin ?? "—"}</span>{" "}
            <span className="text-muted-foreground">min</span>
          </p>
          <p>
            <span className="text-2xl font-semibold tabular-nums">{s.sets}</span>{" "}
            <span className="text-muted-foreground">series · {s.reps} reps</span>
          </p>
        </section>

        {s.walk && (
          <section className={CARD}>
            <h2 className={LABEL}>Caminata</h2>
            <p className="tabular-nums">{formatWalk(s.walk) || "Hecha"}</p>
          </section>
        )}

        <section className={CARD}>
          <h2 className={LABEL}>PRs</h2>
          {s.prs.length === 0 ? (
            <p className="text-muted-foreground">Sin PRs hoy</p>
          ) : (
            <ul className="flex flex-col gap-1">
              {s.prs.map((pr) => (
                <li key={pr.name} className="flex justify-between gap-3">
                  <span>{pr.name}</span>
                  <span className="tabular-nums font-semibold">{pr.best}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={CARD}>
          <h2 className={LABEL}>Volumen</h2>
          <p className="text-xl font-semibold tabular-nums">{kgText(s.tonnage.kg)}</p>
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
          <ul className="flex flex-col gap-3">
            {s.next.map((n, i) => (
              <li key={`${n.name}-${i}`} className="flex flex-col gap-1">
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
  );
}
