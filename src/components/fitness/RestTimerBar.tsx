"use client";

import Link from "next/link";

const BAR_CLASS =
  "fixed inset-x-0 bottom-0 z-40 border-t border-muted bg-surface px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]";
const BUTTON =
  "min-h-11 min-w-14 rounded-lg border border-muted px-3 text-sm font-semibold tabular-nums transition-colors hover:border-accent";

export function formatRest(ms: number): string {
  const total = Math.ceil(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

export function RestTimerBar({
  remainingMs,
  pushOff,
  syncError,
  onAdjust,
  onSkip,
}: {
  remainingMs: number;
  pushOff: boolean;
  syncError: string | null;
  onAdjust: (deltaSec: 30 | -30) => void;
  onSkip: () => void;
}) {
  const time = formatRest(remainingMs);
  return (
    <div className={BAR_CLASS}>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-2">
        <div className="flex items-center gap-2">
          <div
            role="timer"
            aria-label={`Descanso: quedan ${time}`}
            className="mr-auto flex flex-col"
          >
            <span className="text-xs uppercase tracking-wide text-muted-foreground">Descanso</span>
            <span className="text-3xl font-bold tabular-nums">{time}</span>
          </div>
          <button type="button" onClick={() => onAdjust(-30)} aria-label="Quitar 30 segundos" className={BUTTON}>
            −30 s
          </button>
          <button type="button" onClick={() => onAdjust(30)} aria-label="Añadir 30 segundos" className={BUTTON}>
            +30 s
          </button>
          <button
            type="button"
            onClick={onSkip}
            className="min-h-11 rounded-lg bg-accent px-4 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent/85"
          >
            Saltar
          </button>
        </div>
        {syncError && (
          <p role="alert" className="text-xs text-status-red">
            {syncError}
          </p>
        )}
        {pushOff && (
          <p className="text-xs text-muted-foreground">
            Sin notificaciones: el aviso solo suena con la app abierta.{" "}
            <Link href="/ajustes" className="underline underline-offset-2 hover:text-foreground">
              Actívalas en Ajustes.
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
