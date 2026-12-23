"use client";

import { useState } from "react";
import {
  addSet,
  currentSetIndex,
  parseWeight,
  removeLastSet,
  setLastRir,
  showRirChips,
  stepReps,
  stepWeight,
  toggleComplete,
  type DraftSet,
} from "@/lib/fitness/draft";
import { formatSet } from "@/lib/fitness/format";
import { describePlates } from "@/lib/fitness/plates";
import type { Suggestion } from "@/lib/fitness/progression";
import { STATUS_CHIP } from "@/lib/fitness/status-chip";
import type { PreviousSet } from "@/lib/fitness/sessions";
import { NOTES_MAX } from "@/lib/validation/fitness";
import { CheckMark } from "@/components/layout/CheckMark";
import { SECONDARY_BUTTON } from "@/components/layout/sections";
import type { SaveFailure } from "./useSessionAutosave";

const GRID = "grid grid-cols-[1.75rem_1fr_4.5rem_4rem_2.75rem] items-center gap-2";
// Set-table fields (38g): 44 px, centered, 4 px corners (DESIGN Inputs).
const INPUT_CLASS =
  "h-11 w-full rounded border border-muted bg-background px-2 text-center text-base tabular-nums outline-none placeholder:text-foreground/30 focus:border-accent";
const STEP_INPUT_CLASS =
  "h-12 min-w-0 flex-1 rounded border border-muted bg-background px-1 text-center text-lg tabular-nums outline-none placeholder:text-foreground/30 focus:border-accent";
// Steppers: at least 48 × 48 px touch targets.
const STEP_BUTTON =
  "flex h-12 w-12 shrink-0 items-center justify-center rounded border border-muted text-xl font-semibold transition-colors hover:border-accent active:bg-accent/20";
const LINK_BUTTON =
  "min-h-11 px-1 text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground";

export type DraftExercise = {
  id: number;
  exerciseId: number;
  name: string;
  muscleLabel: string | null;
  target: string;
  note: string | null;
  // Rest timer inputs (31b): session order, superset group, resolved rest.
  order: number;
  supersetGroup: string | null;
  restSec: number;
  // Steppers and fixed notes (31c).
  loadStep: number | null;
  fixedNotes: string | null;
  previous: PreviousSet[];
  // Double-progression suggestion (32b), adjusted by the day state (33b).
  suggestion: Suggestion;
  // PROTECTED progression: finishing asks for elbow pain (33b).
  protected: boolean;
  // Busy machine (34a): original exercise when replaced, candidate ids.
  replacedFrom: { id: number; name: string } | null;
  substitutes: number[];
  // equipment BARBELL: show the plate calculator (34b).
  barbell: boolean;
  sets: DraftSet[];
  // Substitution not confirmed by the server. While it is sent or its result is
  // unknown, the card may be another exercise there: it cannot be edited.
  replacement: { exerciseId: number; sending: boolean; failure: SaveFailure | null } | null;
};

export const isLocked = ({ replacement }: DraftExercise) =>
  replacement !== null && (replacement.sending || replacement.failure === "unknown");

// 3 is stored for "3+".
const RIR_CHIPS = [
  { value: 0, label: "0" },
  { value: 1, label: "1" },
  { value: 2, label: "2" },
  { value: 3, label: "3+" },
];

function RirChips({
  exerciseName,
  value,
  onPick,
}: {
  exerciseName: string;
  value: number | null;
  onPick: (rir: number) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span aria-hidden="true" className="text-sm text-muted-foreground">
        RIR de la última serie
      </span>
      <div
        role="radiogroup"
        aria-label={`RIR de la última serie de ${exerciseName}`}
        className="flex gap-2"
      >
        {RIR_CHIPS.map((chip) => {
          const selected = value === chip.value;
          return (
            <button
              key={chip.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onPick(chip.value)}
              className={`flex h-11 min-w-11 items-center justify-center rounded-full border px-3 text-sm tabular-nums transition-colors ${
                selected
                  ? "border-accent bg-accent text-accent-foreground"
                  : "border-muted text-muted-foreground hover:border-accent"
              }`}
            >
              {chip.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function CheckButton({
  label,
  checked,
  onClick,
}: {
  label: string;
  checked: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={onClick}
      className="flex h-11 w-11 items-center justify-center"
    >
      <CheckMark checked={checked} />
    </button>
  );
}

function FixedNotes({
  inputId,
  exerciseName,
  notes,
  onChange,
}: {
  inputId: string;
  exerciseName: string;
  notes: string | null;
  onChange: (notes: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const text = notes?.trim() ?? "";

  if (editing) {
    const id = inputId;
    return (
      <div className="flex flex-col gap-2">
        <label htmlFor={id} className="text-[13px] font-bold text-muted-foreground">
          Notas fijas de {exerciseName}
        </label>
        <textarea
          id={id}
          autoFocus
          rows={2}
          maxLength={NOTES_MAX}
          value={notes ?? ""}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setEditing(false);
          }}
          placeholder="Asiento, agarre, placa…"
          className="w-full rounded-md border border-muted bg-background px-3 py-2 text-base outline-none focus:border-accent"
        />
        <button type="button" onClick={() => setEditing(false)} className={`${SECONDARY_BUTTON} self-start`}>
          Listo
        </button>
      </div>
    );
  }

  if (!text) {
    return (
      <button type="button" onClick={() => setEditing(true)} className={`${LINK_BUTTON} self-start`}>
        + Nota fija
      </button>
    );
  }

  return (
    <div className="flex items-start gap-2 text-sm">
      <p className="min-w-0 flex-1 whitespace-pre-line text-muted-foreground">
        <span className="mr-1 text-[13px] font-bold text-muted-foreground">Notas</span>
        {text}
      </p>
      <button
        type="button"
        onClick={() => setEditing(true)}
        aria-label={`Editar notas fijas de ${exerciseName}`}
        className={`${LINK_BUTTON} shrink-0`}
      >
        Editar
      </button>
    </div>
  );
}

export function ExerciseCard({
  exercise,
  onSetsChange,
  onSetDone,
  onNotesChange,
  onRemove,
  onBusyMachine,
  plates,
}: {
  exercise: DraftExercise;
  onSetsChange: (sets: DraftSet[]) => void;
  // A set went from not completed to completed (starts the rest timer).
  onSetDone: (setNumber: number) => void;
  onNotesChange: (notes: string) => void;
  // Resolves to whether it was removed.
  onRemove: () => Promise<boolean>;
  // Opens the substitute sheet (34a).
  onBusyMachine: () => void;
  // Bar and plate sizes from /ajustes (34b).
  plates: { barKg: number; platesKg: number[] };
}) {
  const [hint, setHint] = useState<{ index: number; text: string } | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [removeFailed, setRemoveFailed] = useState(false);
  // The set the user touched last; null = first set without ✓.
  const [picked, setPicked] = useState<number | null>(null);
  const { sets, previous, loadStep } = exercise;
  const done = sets.filter((s) => s.completed).length;
  const current = currentSetIndex(sets, picked);
  const locked = removing || isLocked(exercise);

  function update(index: number, patch: Partial<DraftSet>) {
    setHint(null);
    onSetsChange(sets.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  }

  function toggle(index: number) {
    const { set, error } = toggleComplete(sets[index], index + 1, previous);
    setHint(error ? { index, text: error } : null);
    onSetsChange(sets.map((s, i) => (i === index ? set : s)));
    if (!sets[index].completed && set.completed) {
      setPicked(null);
      onSetDone(index + 1);
    }
  }

  function removeLast() {
    if (picked !== null && picked >= sets.length - 1) setPicked(null);
    onSetsChange(removeLastSet(sets));
  }

  async function remove() {
    setRemoving(true);
    setRemoveFailed(false);
    if (await onRemove()) return;
    setRemoving(false);
    setRemoveFailed(true);
  }

  return (
    <section
      inert={locked}
      className={`flex flex-col gap-3 border-t border-muted pt-4 ${locked ? "opacity-50" : ""}`}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="text-[15px] font-semibold leading-snug">{exercise.name}</h2>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            {exercise.muscleLabel && (
              <span className="rounded-full border border-muted px-2 py-0.5 text-xs text-muted-foreground">
                {exercise.muscleLabel}
              </span>
            )}
            <span className="tabular-nums text-muted-foreground">
              {exercise.target}
            </span>
          </div>
          {exercise.replacedFrom && (
            <p className="text-sm text-muted-foreground">Sustituye a {exercise.replacedFrom.name}</p>
          )}
          {exercise.note && (
            <p className="text-sm text-muted-foreground">{exercise.note}</p>
          )}
          <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm">
            <span
              className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${STATUS_CHIP[exercise.suggestion.status].className}`}
            >
              {STATUS_CHIP[exercise.suggestion.status].label}
            </span>
            <span className="text-muted-foreground">{exercise.suggestion.reason}</span>
          </p>
        </div>
        <span className="shrink-0 text-sm tabular-nums text-muted-foreground">
          {done}/{sets.length}
        </span>
      </header>

      <FixedNotes
        inputId={`fixed-notes-${exercise.id}`}
        exerciseName={exercise.name}
        notes={exercise.fixedNotes}
        onChange={onNotesChange}
      />

      <div className="flex flex-col gap-2">
        <div
          className={`${GRID} text-[11px] font-bold text-muted-foreground`}
        >
          <span>Set</span>
          <span>Anterior</span>
          <span className="text-center">Kg</span>
          <span className="text-center">Reps</span>
          <span className="text-center">✓</span>
        </div>

        {sets.map((set, i) => {
          const prev = previous.find((p) => p.setNumber === i + 1);
          const label = `${exercise.name} serie ${i + 1}`;
          const kgInput = (className: string) => (
            <input
              type="text"
              inputMode="decimal"
              autoComplete="off"
              aria-label={`${label} kg`}
              placeholder={prev ? String(prev.weightKg) : ""}
              value={set.weight}
              onFocus={() => setPicked(i)}
              onChange={(e) => update(i, { weight: e.target.value })}
              className={className}
            />
          );
          const repsInput = (className: string) => (
            <input
              type="text"
              inputMode="numeric"
              autoComplete="off"
              aria-label={`${label} repeticiones`}
              placeholder={prev ? String(prev.reps) : ""}
              value={set.reps}
              onFocus={() => setPicked(i)}
              onChange={(e) => update(i, { reps: e.target.value })}
              className={className}
            />
          );
          const setNumber = (
            <button
              type="button"
              onClick={() => setPicked(i)}
              aria-label={`Editar ${label}`}
              className="h-11 text-center tabular-nums text-muted-foreground"
            >
              {i + 1}
            </button>
          );
          const check = (
            <CheckButton label={`${label} completada`} checked={set.completed} onClick={() => toggle(i)} />
          );

          return (
            <div key={i} className="flex flex-col gap-1">
              {i === current ? (
                <div
                  className={`flex flex-col gap-2 rounded p-1 ring-1 ring-accent/40 ${
                    set.completed ? "bg-accent/16" : "bg-accent/5"
                  }`}
                >
                  <div className="grid grid-cols-[1.75rem_1fr_2.75rem] items-center gap-2">
                    {setNumber}
                    <span className="truncate text-sm tabular-nums text-muted-foreground">
                      Anterior: {prev ? formatSet(prev.weightKg, prev.reps) : "—"}
                    </span>
                    {check}
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex min-w-0 flex-1 items-center gap-1">
                      {loadStep !== null && (
                        <button
                          type="button"
                          aria-label={`${label}: menos ${loadStep} kg`}
                          onClick={() =>
                            update(i, { weight: stepWeight(set.weight, prev?.weightKg ?? null, loadStep, -1) })
                          }
                          className={STEP_BUTTON}
                        >
                          −
                        </button>
                      )}
                      {kgInput(STEP_INPUT_CLASS)}
                      {loadStep !== null && (
                        <button
                          type="button"
                          aria-label={`${label}: más ${loadStep} kg`}
                          onClick={() =>
                            update(i, { weight: stepWeight(set.weight, prev?.weightKg ?? null, loadStep, 1) })
                          }
                          className={STEP_BUTTON}
                        >
                          +
                        </button>
                      )}
                    </div>
                    <div className="flex min-w-0 flex-1 items-center gap-1">
                      <button
                        type="button"
                        aria-label={`${label}: menos 1 repetición`}
                        onClick={() => update(i, { reps: stepReps(set.reps, prev?.reps ?? null, -1) })}
                        className={STEP_BUTTON}
                      >
                        −
                      </button>
                      {repsInput(STEP_INPUT_CLASS)}
                      <button
                        type="button"
                        aria-label={`${label}: más 1 repetición`}
                        onClick={() => update(i, { reps: stepReps(set.reps, prev?.reps ?? null, 1) })}
                        className={STEP_BUTTON}
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  className={`${GRID} rounded ${
                    set.completed ? "bg-accent/16" : ""
                  }`}
                >
                  {setNumber}
                  <span className="truncate text-sm tabular-nums text-muted-foreground">
                    {prev ? formatSet(prev.weightKg, prev.reps) : "—"}
                  </span>
                  {kgInput(INPUT_CLASS)}
                  {repsInput(INPUT_CLASS)}
                  {check}
                </div>
              )}
              {hint?.index === i && (
                <p role="alert" className="pl-9 text-xs text-status-red">
                  {hint.text}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {/* Plate calculator (34b): first set not completed with a valid weight. */}
      {exercise.barbell &&
        (() => {
          const next = sets.find((s) => !s.completed);
          const kg = next ? parseWeight(next.weight) : null;
          return kg === null ? null : (
            <p className="text-sm tabular-nums text-muted-foreground">
              {describePlates(kg, plates.barKg, plates.platesKg)}
            </p>
          );
        })()}

      {showRirChips(sets) && (
        <RirChips
          exerciseName={exercise.name}
          value={sets[sets.length - 1].rir}
          onPick={(rir) => onSetsChange(setLastRir(sets, rir))}
        />
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onSetsChange(addSet(sets))}
          className={SECONDARY_BUTTON}
        >
          Añadir serie
        </button>
        <button
          type="button"
          disabled={sets.length <= 1}
          onClick={removeLast}
          aria-label="Quitar la última serie"
          className={`${SECONDARY_BUTTON} disabled:opacity-40`}
        >
          −1
        </button>
        {/* Busy machine (34a): only before the first completed set. */}
        {done === 0 && (exercise.substitutes.length > 0 || exercise.replacedFrom) && (
          <button
            type="button"
            onClick={onBusyMachine}
            className="min-h-11 px-2 text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
          >
            Máquina ocupada
          </button>
        )}
        <div className="ml-auto">
          {confirmRemove ? (
            <span className="flex items-center gap-2 text-sm">
              <button
                type="button"
                onClick={remove}
                className="min-h-11 rounded-md bg-status-red px-4 text-sm font-semibold text-accent-foreground"
              >
                Quitar
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmRemove(false);
                  setRemoveFailed(false);
                }}
                className={SECONDARY_BUTTON}
              >
                Cancelar
              </button>
            </span>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmRemove(true)}
              className="min-h-11 px-2 text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
            >
              Quitar ejercicio
            </button>
          )}
        </div>
      </div>
      {removeFailed && (
        <p role="alert" className="text-sm text-status-red">
          No se pudo quitar el ejercicio. Reintenta.
        </p>
      )}
      {/* Only while "Máquina ocupada" is there to retry. */}
      {done === 0 && exercise.replacement?.failure === "not-done" && (
        <p role="alert" className="text-sm text-status-red">
          No se pudo sustituir el ejercicio. Reintenta.
        </p>
      )}
    </section>
  );
}
