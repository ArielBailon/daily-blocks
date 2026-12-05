"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { DeloadState } from "@/lib/fitness/deload-state";
import { formatDateShort } from "@/lib/fitness/format";

const PRIMARY =
  "min-h-11 rounded-lg bg-accent px-5 font-semibold text-accent-foreground transition-colors enabled:hover:bg-accent/85 disabled:opacity-50";
const SECONDARY =
  "min-h-11 rounded-lg border border-muted px-5 transition-colors hover:border-accent disabled:opacity-50";

// Deload week (34d): the detector's suggestion, or the scheduled/running week.
export function DeloadCard({ state }: { state: DeloadState }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (state.kind === "none") return null;

  async function call(url: string, method: "POST" | "DELETE", fallback: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(url, { method });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setError(body?.error ?? fallback);
        return;
      }
      setConfirmCancel(false);
      router.refresh();
    } catch {
      setError(fallback);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-status-yellow bg-surface p-4">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Descarga</h2>

      {state.kind === "suggest" ? (
        <>
          <p className="font-semibold">Te conviene una semana de descarga</p>
          <ul className="list-disc pl-5 text-sm text-muted-foreground">
            {state.reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
          <p className="text-sm text-muted-foreground">
            Esa semana cada sesión tendrá la mitad de series y −10 % de peso.
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => call("/api/fitness/deload", "POST", "No se pudo programar la descarga")}
            className={`${PRIMARY} self-start`}
          >
            Aplicar la semana del {formatDateShort(state.startDate)}
          </button>
        </>
      ) : (
        <>
          <p className="font-semibold">
            Semana de descarga: {formatDateShort(state.startDate)} – {formatDateShort(state.endDate)}
            {state.kind === "running" && <span className="font-normal text-muted-foreground"> · en curso</span>}
          </p>
          {confirmCancel ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm">¿Cancelar la descarga?</span>
              <button
                type="button"
                disabled={busy}
                onClick={() => call(`/api/fitness/deload/${state.id}`, "DELETE", "No se pudo cancelar la descarga")}
                className="min-h-11 rounded-lg bg-status-red px-5 font-semibold text-accent-foreground disabled:opacity-50"
              >
                Sí, cancelar
              </button>
              <button type="button" disabled={busy} onClick={() => setConfirmCancel(false)} className={SECONDARY}>
                No
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmCancel(true)} className={`${SECONDARY} self-start`}>
              Cancelar
            </button>
          )}
        </>
      )}

      {error && (
        <p role="alert" className="text-sm text-status-red">
          {error}
        </p>
      )}
    </section>
  );
}
