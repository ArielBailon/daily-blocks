"use client";

import { useState } from "react";
import type { Readiness } from "@/lib/fitness/modifiers";
import {
  PRIMARY_BUTTON,
  ROW,
  SECONDARY_BUTTON,
  SECTION,
  SECTION_LABEL,
} from "@/components/layout/sections";

type Key = keyof Readiness;

const ROWS: { key: Key; label: string; hint: string }[] = [
  { key: "sleep", label: "Sueño", hint: "1 = mal · 5 = bien" },
  { key: "energy", label: "Energía", hint: "1 = mal · 5 = bien" },
  { key: "pain", label: "Dolor", hint: "1 = nada · 5 = mucho" },
];

const SECONDARY = SECONDARY_BUTTON;

// "Estado de hoy" (33b): optional readiness check and return mode. Each save
// returns new suggestions; the parent applies them and reports success.
export function TodayState({
  readiness,
  returnSession,
  canAskReadiness,
  disabled,
  onSaveReadiness,
  onReturn,
}: {
  readiness: Readiness | null;
  returnSession: 1 | 2 | 3 | null;
  // False once a set is completed: the check belongs to the start of the session.
  canAskReadiness: boolean;
  // Nothing can be saved for now; the form can still be filled in.
  disabled: boolean;
  onSaveReadiness: (value: Readiness) => Promise<boolean>;
  onReturn: (value: 1 | null) => Promise<boolean>;
}) {
  const [editing, setEditing] = useState(false);
  const [skipped, setSkipped] = useState(false);
  const [choice, setChoice] = useState<Partial<Readiness>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const showForm = editing || (readiness === null && !skipped && canAskReadiness);
  const complete = choice.sleep !== undefined && choice.energy !== undefined && choice.pain !== undefined;

  async function run(action: () => Promise<boolean>) {
    setBusy(true);
    setError(null);
    const ok = await action();
    setBusy(false);
    if (!ok) setError("No se pudo guardar. Reintenta.");
    return ok;
  }

  async function save() {
    if (!complete) return;
    if (await run(() => onSaveReadiness(choice as Readiness))) setEditing(false);
  }

  function startEdit() {
    setChoice(readiness ?? {});
    setEditing(true);
  }

  return (
    <section className={SECTION}>
      <h2 className={SECTION_LABEL}>Estado de hoy</h2>

      {showForm ? (
        <div className="flex flex-col gap-3">
          {ROWS.map(({ key, label, hint }) => (
            <fieldset key={key} className="flex flex-col gap-1">
              <legend className="text-sm">
                {label} <span className="text-muted-foreground">({hint})</span>
              </legend>
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={choice[key] === n}
                    aria-label={`${label} ${n}`}
                    onClick={() => setChoice((c) => ({ ...c, [key]: n }))}
                    className={`min-h-11 min-w-11 flex-1 rounded-md border tabular-nums transition-colors ${
                      choice[key] === n
                        ? "border-accent bg-accent text-accent-foreground"
                        : "border-muted hover:border-accent"
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </fieldset>
          ))}
          <div className="flex gap-2">
            <button
              type="button"
              disabled={!complete || busy || disabled}
              onClick={save}
              className={PRIMARY_BUTTON}
            >
              Guardar
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setEditing(false);
                setSkipped(true);
                setError(null);
              }}
              className={SECONDARY}
            >
              {editing ? "Cancelar" : "Omitir"}
            </button>
          </div>
        </div>
      ) : (
        readiness && (
          <p className={`${ROW} border-y border-muted`}>
            <span className="tabular-nums">
              Sueño {readiness.sleep} · Energía {readiness.energy} · Dolor {readiness.pain}
            </span>
            <button type="button" disabled={busy} onClick={startEdit} className={SECONDARY}>
              Cambiar
            </button>
          </p>
        )
      )}

      <p className={`${ROW} border-b border-muted`}>
        {returnSession !== null ? (
          <>
            <span className="font-semibold">Retorno {returnSession}/3</span>
            <button type="button" disabled={busy || disabled} onClick={() => run(() => onReturn(null))} className={SECONDARY}>
              Quitar
            </button>
          </>
        ) : (
          <>
            <span className="text-muted-foreground">¿Vuelves de un parón?</span>
            <button type="button" disabled={busy || disabled} onClick={() => run(() => onReturn(1))} className={SECONDARY}>
              Activar retorno
            </button>
          </>
        )}
      </p>

      {error && (
        <p role="alert" className="text-sm text-status-red">
          {error}
        </p>
      )}
    </section>
  );
}
