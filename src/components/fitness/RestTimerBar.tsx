"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

// Floating rest timer (38g): the one shadowed layer in DESIGN.md, docked 12 px
// above the tab bar and 12 px from the sides, with inverted colors.
// floating-bar + anchored name (40): slides in and out, stays still during a
// tab change.
const BAR_CLASS =
  "floating-bar [view-transition-class:anchored] [view-transition-name:rest-bar] fixed inset-x-3 bottom-[calc(var(--nav-h)+12px)] z-40 mx-auto max-w-3xl rounded-md bg-foreground px-4 py-3 text-background shadow-[0_10px_28px_rgba(0,0,0,0.28)]";
const BUTTON =
  "min-h-11 min-w-14 rounded-md border border-background/30 px-3 text-sm font-semibold tabular-nums transition-colors hover:border-background";

export function formatRest(ms: number): string {
  const total = Math.ceil(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

// The bar owns the countdown tick, so only it repaints while resting.
function useRemaining(endsAtMs: number, offsetMs: number): number {
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 250);
    return () => clearInterval(id);
  }, []);
  return Math.max(0, endsAtMs - (nowMs + offsetMs));
}

export function RestTimerBar({
  endsAtMs,
  offsetMs,
  pushOff,
  syncError,
  onAdjust,
  onSkip,
  leaving = false,
}: {
  endsAtMs: number;
  // Server clock minus device clock.
  offsetMs: number;
  pushOff: boolean;
  syncError: string | null;
  onAdjust: (deltaSec: 30 | -30) => void;
  onSkip: () => void;
  // Sliding out after the rest ended or was skipped: no longer interactive.
  leaving?: boolean;
}) {
  const time = formatRest(useRemaining(endsAtMs, offsetMs));
  return (
    <div className={BAR_CLASS} data-leaving={leaving || undefined} inert={leaving}>
      <div className="flex w-full flex-col gap-2">
        <div className="flex items-center gap-2">
          <div
            role="timer"
            aria-label={`Descanso: quedan ${time}`}
            className="mr-auto flex flex-col"
          >
            <span className="text-[13px] font-bold opacity-70">Descanso</span>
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
            className="min-h-11 rounded-md bg-accent px-4 text-sm font-bold text-accent-foreground transition-colors hover:bg-accent/85"
          >
            Saltar
          </button>
        </div>
        {syncError && (
          <p role="alert" className="text-xs font-bold text-background">
            {syncError}
          </p>
        )}
        {pushOff && (
          <p className="text-xs text-background opacity-80">
            Sin notificaciones: el aviso solo suena con la app abierta.{" "}
            <Link href="/ajustes" className="font-semibold underline underline-offset-2">
              Actívalas en Ajustes.
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
