"use client";

import { useRouter } from "next/navigation";
import { Fragment, useEffect, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import {
  fromServer,
  prefillSets,
  reprefillSets,
  toPayload,
  withShownNote,
  type DraftSet,
} from "@/lib/fitness/draft";
import type { Readiness } from "@/lib/fitness/modifiers";
import { estimateFinish } from "@/lib/fitness/finish-time";
import { formatDateLong } from "@/lib/fitness/format";
import { MUSCLE_GROUPS } from "@/lib/fitness/seed-data";
import { createChecklistSaver, type ChecklistList, type MarkResult } from "@/lib/fitness/checklist-saver";
import type { ChecklistDto, SessionDto } from "@/lib/fitness/sessions";
import { WALK_FIELD_KEYS, parseWalkInput, type WalkField } from "@/lib/fitness/walk";
import { AddExerciseSheet, type CatalogExercise } from "./AddExerciseSheet";
import { Checklist } from "./Checklist";
import { ExerciseCard, isLocked, type DraftExercise } from "./ExerciseCard";
import { RestTimerBar } from "./RestTimerBar";
import { SubstituteSheet } from "./SubstituteSheet";
import { TodayState } from "./TodayState";
import { useRestTimer } from "./useRestTimer";
import { usePresence } from "@/components/layout/usePresence";
import { useSessionAutosave } from "./useSessionAutosave";
import { useWakeLock } from "./useWakeLock";
import { CheckMark } from "@/components/layout/CheckMark";
import {
  FIELD,
  PRIMARY_BUTTON,
  SECONDARY_BUTTON as SHARED_SECONDARY,
  SECTION,
  SECTION_LABEL,
} from "@/components/layout/sections";
import { ScreenTransition } from "@/components/layout/ScreenTransition";

// Post-session walk inputs (37).
const WALK_INPUTS: Record<WalkField, { label: string; inputMode: "decimal" | "numeric" }> = {
  inclinePct: { label: "Inclinación (%)", inputMode: "decimal" },
  speedKmh: { label: "Velocidad (km/h)", inputMode: "decimal" },
  distanceKm: { label: "Distancia (km)", inputMode: "decimal" },
  durationMin: { label: "Duración (min)", inputMode: "numeric" },
};

const MUSCLE_LABELS = Object.fromEntries(
  MUSCLE_GROUPS.map((m) => [m.key, m.label])
);

function toDraft(e: SessionDto["exercises"][number]): DraftExercise {
  return {
    id: e.id,
    exerciseId: e.exerciseId,
    name: e.name,
    muscleLabel: e.primaryMuscle ? MUSCLE_LABELS[e.primaryMuscle] : null,
    target: e.target,
    note: e.note,
    order: e.order,
    supersetGroup: e.supersetGroup,
    restSec: e.restSec,
    loadStep: e.loadStep,
    fixedNotes: e.fixedNotes,
    previous: e.previous,
    suggestion: e.suggestion,
    protected: e.protected,
    replacedFrom: e.replacedFrom,
    barbell: e.barbell,
    substitutes: e.substitutes,
    // Empty sets start with the suggested weight and reps (32b).
    sets: prefillSets(e.sets.map(fromServer), e.suggestion.sets),
    replacement: null,
  };
}

function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = String(Math.floor((total % 3600) / 60)).padStart(2, "0");
  const s = String(total % 60).padStart(2, "0");
  return h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`;
}

// Computed from startedAt, so it survives reloads and a session started on another device.
// Also returns the tick's clock (null before mount) for the finish estimate (34b).
function useElapsed(startedAt: string): { text: string; now: number | null } {
  const start = new Date(startedAt).getTime();
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return { text: now === null ? "00:00" : formatElapsed(now - start), now };
}

const formatClock = (ms: number) =>
  new Date(ms).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });

// Elapsed time, set count and estimated finish (34b). The clock ticks here, so
// each second repaints only this block, not the whole workout.
function SessionClock({
  startedAt,
  doneSets,
  totalSets,
  paceSecPerSet,
  sessionWarnMin,
}: {
  startedAt: string;
  doneSets: number;
  totalSets: number;
  paceSecPerSet: SessionDto["paceSecPerSet"];
  sessionWarnMin: SessionDto["sessionWarnMin"];
}) {
  const { text: elapsed, now } = useElapsed(startedAt);
  // Only remaining sets count; rendered after mount.
  const finishEstimate =
    now === null
      ? null
      : estimateFinish({
          startedAtMs: new Date(startedAt).getTime(),
          nowMs: now,
          doneSets,
          remainingSets: totalSets - doneSets,
          historyPaceSec: paceSecPerSet,
          warnMin: sessionWarnMin,
        });

  return (
    <div className="shrink-0 text-right">
      <p className="text-[19px] font-semibold tabular-nums">{elapsed}</p>
      <p className="text-[13px] tabular-nums text-muted-foreground">
        {doneSets}/{totalSets} series
      </p>
      {finishEstimate && (
        <p
          className={`text-[13px] tabular-nums ${finishEstimate.warn ? "font-semibold text-status-yellow" : "text-muted-foreground"}`}
        >
          Salida ~{formatClock(finishEstimate.endMs)}
          {finishEstimate.warn && ` · ${finishEstimate.totalMin} min`}
        </p>
      )}
    </div>
  );
}

// Shared Esencial controls (38g).
const SECONDARY_BUTTON = SHARED_SECONDARY;

// The answer to a substitution was lost: the card stays locked until a repeat of the
// same request says which exercise the server has.
function UnknownReplacement({
  name,
  busy,
  onRetry,
}: {
  name: string;
  busy: boolean;
  onRetry: () => void;
}) {
  return (
    <div className="flex flex-col items-start gap-2">
      <p role="alert" className="text-sm text-status-red">
        No se sabe si se sustituyó por {name}. Reintenta.
      </p>
      <button type="button" disabled={busy} onClick={onRetry} className={SECONDARY_BUTTON}>
        Reintentar
      </button>
    </div>
  );
}

// Sends one checklist mark (47c, 47b API); never rejects.
async function sendMark(sessionId: number, body: object): Promise<MarkResult> {
  try {
    const res = await fetch(`/api/fitness/sessions/${sessionId}/checklist`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.ok) return { ok: true };
    const data = await res.json().catch(() => null);
    const message: string = data?.error ?? "Error al guardar la checklist";
    return {
      ok: false,
      error: res.status === 404 || res.status === 409 ? `${message} Recarga la página.` : message,
    };
  } catch {
    return { ok: false, error: "Sin conexión. No se guardó la marca." };
  }
}

export function ActiveWorkout({
  initial,
  checklist,
  catalog,
}: {
  initial: SessionDto;
  checklist: Pick<ChecklistDto, "entrada" | "salida">;
  catalog: CatalogExercise[];
}) {
  const router = useRouter();
  const [exercises, setExercises] = useState(() => initial.exercises.map(toDraft));
  const autosave = useSessionAutosave(initial.id, exercises);
  const { queue, flush, watchNotes, structural } = autosave;
  // This screen only exists while the session is IN_PROGRESS: keep it lit.
  useWakeLock();

  // Gym checklist (47c): marked at once, saved by id one after another.
  const [checks, setChecks] = useState(checklist);
  const [checkErrors, setCheckErrors] = useState<Record<ChecklistList, string | null>>({
    entrada: null,
    salida: null,
  });
  const [saver] = useState(() => createChecklistSaver((body) => sendMark(initial.id, body)));
  const [cardioDone, setCardioDone] = useState(initial.cardioDone);
  const [walkText, setWalkText] = useState(() =>
    Object.fromEntries(
      WALK_FIELD_KEYS.map((f) => [f, initial.walk[f] === null ? "" : String(initial.walk[f])])
    ) as Record<WalkField, string>
  );
  const [walkErrors, setWalkErrors] = useState<Partial<Record<WalkField, string>>>({});
  const [sheetOpen, setSheetOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [working, setWorking] = useState(false);
  // Removals and substitutions waiting for the server: the session must not close
  // before them.
  const [removals, setRemovals] = useState(0);
  const substituting = exercises.some((e) => e.replacement?.sending);
  const closeDisabled = working || removals > 0 || substituting;
  // The day state changes every suggestion, so it never overlaps a substitution or an
  // addition: the last answer to arrive could bring the older suggestions.
  const [savingDay, setSavingDay] = useState(false);
  // Day state (33b) and the elbow question shown before finishing.
  const [returnSession, setReturnSession] = useState(initial.returnSession);
  const [readiness, setReadiness] = useState(initial.readiness);
  const [askingElbow, setAskingElbow] = useState(false);
  // Busy machine (34a): the slot whose substitute sheet is open.
  const [replacing, setReplacing] = useState<number | null>(null);
  const names = useMemo(() => new Map(catalog.map((c) => [c.id, c.name])), [catalog]);
  const exerciseName = (id: number) => names.get(id) ?? `Ejercicio ${id}`;

  const restExercises = useMemo(
    () =>
      exercises.map(({ id, order, supersetGroup, restSec }) => ({ id, order, supersetGroup, restSec })),
    [exercises]
  );
  const rest = useRestTimer({
    sessionId: initial.id,
    initial: initial.restTimer,
    exercises: restExercises,
  });

  // Keeps the bar for its slide-out after the rest ends or is skipped (40).
  const restBar = usePresence(rest.active ? rest.endsAtMs : null);

  const allSets = exercises.flatMap((e) => e.sets);
  const doneSets = allSets.filter((s) => s.completed).length;

  function changeSets(exerciseId: number, sets: DraftSet[]) {
    setExercises((prev) =>
      prev.map((e) => (e.id === exerciseId ? { ...e, sets } : e))
    );
    queue({ exercises: { [exerciseId]: sets.map(toPayload) } });
  }

  // Fixed notes belong to the exercise: every card of it shows the same text.
  function changeNotes(exerciseId: number, notes: string) {
    setExercises((prev) =>
      prev.map((e) => (e.exerciseId === exerciseId ? { ...e, fixedNotes: notes } : e))
    );
    queue({ exerciseNotes: { [exerciseId]: notes } });
  }

  // A failed mark puts the item back as it was and shows why.
  async function toggleCheck(list: ChecklistList, itemId: string, checked: boolean) {
    const setItem = (value: boolean) =>
      setChecks((prev) => ({
        ...prev,
        [list]: prev[list].map((item) => (item.id === itemId ? { ...item, checked: value } : item)),
      }));
    setItem(checked);
    const result = await saver.mark(list, itemId, checked);
    if (!result.ok) setItem(!checked);
    setCheckErrors((prev) => ({ ...prev, [list]: result.ok ? null : result.error }));
  }

  function changeCardio(next: boolean) {
    setCardioDone(next);
    queue({ cardioDone: next });
  }

  // Only valid values are saved; an invalid one stays local with its message.
  function changeWalk(field: WalkField, raw: string) {
    setWalkText((prev) => ({ ...prev, [field]: raw }));
    const parsed = parseWalkInput(field, raw);
    setWalkErrors((prev) => ({ ...prev, [field]: parsed.ok ? undefined : parsed.error }));
    if (parsed.ok) queue({ walk: { [field]: parsed.value } });
  }

  // The card leaves the screen only when the server confirms it.
  async function removeExercise(exerciseId: number): Promise<boolean> {
    setRemovals((n) => n + 1);
    const removed = await autosave.removeExercise(exerciseId);
    setRemovals((n) => n - 1);
    if (removed) setExercises((prev) => prev.filter((e) => e.id !== exerciseId));
    return removed;
  }

  async function addExercise(exerciseId: number) {
    setAdding(true);
    const known = new Set(exercises.map((e) => e.id));
    const watched = watchNotes();
    const session = await structural({ addExercise: { exerciseId } });
    setAdding(false);
    if (!session) return;
    const confirmed = watched();
    // Only the new exercise is taken from the response, so in-flight edits are not overwritten.
    const created = (session.exercises ?? []).filter((e) => !known.has(e.id));
    // Substitute candidates (34a) exclude exercises in the session: refresh them.
    const subs = new Map((session.exercises ?? []).map((e) => [e.id, e.substitutes]));
    setExercises((prev) => [
      ...prev.map((e) => ({ ...e, substitutes: subs.get(e.id) ?? e.substitutes })),
      ...created.map((e) => withShownNote(toDraft(e), prev, confirmed)),
    ]);
    setSheetOpen(false);
  }

  // Readiness or return changed: the server recomputes every suggestion. Sets
  // still holding the old prefill take the new one and are saved.
  async function applyDayState(body: {
    readiness?: Readiness;
    returnSession?: 1 | null;
  }): Promise<boolean> {
    setSavingDay(true);
    const session = await structural(body, true);
    setSavingDay(false);
    if (!session) return false;
    if (session.returnSession !== undefined) setReturnSession(session.returnSession);
    if (session.readiness !== undefined) setReadiness(session.readiness);
    const fresh = new Map((session.exercises ?? []).map((e) => [e.id, e]));
    const changed: Record<number, ReturnType<typeof toPayload>[]> = {};
    // Functional update: edits typed while the request was in flight are kept.
    // Rendered now, so that no edit fits between it and queue(): the older sets
    // would replace that edit in the pending save.
    flushSync(() =>
      setExercises((prev) =>
        prev.map((e) => {
          const f = fresh.get(e.id);
          // The server may already have the substitute of a locked card.
          if (!f || f.exerciseId !== e.exerciseId) return e;
          const sets = reprefillSets(e.sets, e.suggestion.sets, f.suggestion.sets);
          const differs = sets.some((s, i) => s.weight !== e.sets[i].weight || s.reps !== e.sets[i].reps);
          // A locked card only shows them: the server may have another exercise there.
          if (!isLocked(e) && differs) {
            changed[e.id] = sets.map(toPayload);
          }
          return { ...e, suggestion: f.suggestion, sets };
        })
      )
    );
    if (Object.keys(changed).length > 0) queue({ exercises: changed });
    return true;
  }

  const asksElbow = exercises.some((e) => e.protected);

  const replacingSlot = exercises.find((e) => e.id === replacing) ?? null;
  const substituteOptions = replacingSlot
    ? [
        ...(replacingSlot.replacedFrom
          ? [{ id: replacingSlot.replacedFrom.id, label: `${replacingSlot.replacedFrom.name} (original)` }]
          : []),
        ...replacingSlot.substitutes.map((id) => ({ id, label: exerciseName(id) })),
      ]
    : [];

  function setReplacement(slotId: number, replacement: DraftExercise["replacement"]) {
    setExercises((prev) => prev.map((e) => (e.id === slotId ? { ...e, replacement } : e)));
  }

  function openReplace(slotId: number) {
    setReplacement(slotId, null);
    setReplacing(slotId);
  }

  // Closing it does not unlock a card whose substitution is still unconfirmed.
  function closeReplace() {
    if (replacingSlot && !isLocked(replacingSlot)) setReplacement(replacingSlot.id, null);
    setReplacing(null);
  }

  // The slot comes back with its new exercise and empty sets; every slot's
  // candidates change because the session's exercises changed. `repeat`: an earlier
  // attempt may have reached the server, so only its answer unlocks the card.
  async function replaceExercise(slotId: number, exerciseId: number, repeat: boolean) {
    setReplacement(slotId, { exerciseId, sending: true, failure: repeat ? "unknown" : null });
    const watched = watchNotes();
    const result = await autosave.replaceExercise(slotId, exerciseId, repeat);
    const confirmed = watched();
    const fresh = new Map(
      (typeof result === "string" ? [] : (result?.exercises ?? [])).map((e) => [e.id, e])
    );
    const failure = result === "not-done" ? "not-done" : fresh.has(slotId) ? null : "unknown";
    if (failure) setReplacement(slotId, { exerciseId, sending: false, failure });
    else {
      setExercises((prev) =>
        prev.map((e) => {
          const f = fresh.get(e.id);
          if (!f) return e;
          return e.id === slotId
            ? withShownNote(toDraft(f), prev, confirmed)
            : { ...e, substitutes: f.substitutes };
        })
      );
    }
    // Another card's sheet may be open by now.
    if (failure !== "not-done") setReplacing((open) => (open === slotId ? null : open));
  }

  async function finish(elbowPain?: number | null) {
    setActionError(null);
    if (doneSets === 0) {
      setActionError("Completa al menos una serie para terminar.");
      return;
    }
    // PROTECTED exercises (33b): ask for elbow pain first.
    if (asksElbow && elbowPain === undefined) {
      setAskingElbow(true);
      return;
    }
    setWorking(true);
    try {
      if (!(await flush())) {
        setActionError("No se pudo guardar la sesión. Reintenta.");
        return;
      }
      const res = await fetch(`/api/fitness/sessions/${initial.id}/finish`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ elbowPain: elbowPain ?? null }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setActionError(body?.error ?? "Error al terminar la sesión");
        return;
      }
      // Post-session summary (34c).
      router.push(`/fitness/history/${initial.id}`);
      router.refresh();
    } catch {
      setActionError("Error al terminar la sesión");
    } finally {
      setWorking(false);
    }
  }

  async function discard() {
    setActionError(null);
    setWorking(true);
    try {
      const res = await fetch(`/api/fitness/sessions/${initial.id}/discard`, {
        method: "POST",
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setActionError(body?.error ?? "Error al descartar la sesión");
        return;
      }
      router.refresh();
    } catch {
      setActionError("Error al descartar la sesión");
    } finally {
      setWorking(false);
    }
  }

  return (
    <>
      <header className="sticky top-0 z-10 border-b border-muted bg-background/95 px-4 py-3 backdrop-blur sm:px-6">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-[13px] text-muted-foreground first-letter:uppercase">
              {formatDateLong(initial.date)}
            </p>
            <div className="flex min-w-0 items-center gap-2">
              <h1 className="truncate text-[19px] leading-tight font-semibold">{initial.name}</h1>
              {initial.deload && (
                <span className="shrink-0 rounded-full border border-status-yellow px-2 py-0.5 text-xs font-semibold text-status-yellow">
                  Descarga
                </span>
              )}
              {returnSession !== null && (
                <span className="shrink-0 rounded-full border border-accent px-2 py-0.5 text-xs font-semibold text-accent">
                  Retorno {returnSession}/3
                </span>
              )}
            </div>
          </div>
          <SessionClock
            startedAt={initial.startedAt}
            doneSets={doneSets}
            totalSets={allSets.length}
            paceSecPerSet={initial.paceSecPerSet}
            sessionWarnMin={initial.sessionWarnMin}
          />
        </div>
        <div className="mx-auto w-full max-w-3xl">
          {autosave.error ? (
            <p role="alert" className="mt-1 text-xs text-status-red">
              {autosave.error}
            </p>
          ) : rest.syncError && !rest.active ? (
            <p role="alert" className="mt-1 text-xs text-status-red">
              {rest.syncError}
            </p>
          ) : (
            <p aria-live="polite" className="mt-1 h-4 text-xs text-foreground/40">
              {autosave.status === "saving" ? "Guardando…" : ""}
            </p>
          )}
        </div>
      </header>

      <ScreenTransition>
        <main className={`flex flex-1 flex-col px-4 py-6 sm:px-6 ${rest.active ? "pb-44" : ""}`}>
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
            <TodayState
              readiness={readiness}
              returnSession={returnSession}
              canAskReadiness={doneSets === 0}
              disabled={adding || substituting}
              onSaveReadiness={(value) => applyDayState({ readiness: value })}
              onReturn={(value) => applyDayState({ returnSession: value })}
            />

            <Checklist
              title="Entrada"
              items={checks.entrada}
              onToggle={(itemId, checked) => toggleCheck("entrada", itemId, checked)}
              error={checkErrors.entrada}
            />

            {exercises.map((exercise) => (
              <Fragment key={exercise.id}>
                <ExerciseCard
                  exercise={exercise}
                  onSetsChange={(sets) => changeSets(exercise.id, sets)}
                  onSetDone={(setNumber) => rest.done(exercise.id, setNumber)}
                  onNotesChange={(notes) => changeNotes(exercise.exerciseId, notes)}
                  onRemove={() => removeExercise(exercise.id)}
                  onBusyMachine={() => openReplace(exercise.id)}
                  plates={initial.plates}
                />
                {/* Outside the card, which is inert. */}
                {exercise.replacement?.failure === "unknown" && (
                  <UnknownReplacement
                    name={exerciseName(exercise.replacement.exerciseId)}
                    busy={exercise.replacement.sending || savingDay}
                    onRetry={() => replaceExercise(exercise.id, exercise.replacement!.exerciseId, true)}
                  />
                )}
              </Fragment>
            ))}

            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              className={SECONDARY_BUTTON}
            >
              + Añadir ejercicio
            </button>

            <section className={SECTION}>
              <h2 className={SECTION_LABEL}>Cardio post-sesión</h2>
              <button
                type="button"
                role="checkbox"
                aria-checked={cardioDone}
                onClick={() => changeCardio(!cardioDone)}
                className="flex min-h-11 w-full items-center gap-3 border-y border-muted px-1 py-1 text-left text-[15px]"
              >
                <CheckMark checked={cardioDone} />
                <span className={cardioDone ? "text-muted-foreground line-through" : ""}>
                  Caminata inclinada en zona 2
                </span>
              </button>
              <div className="mt-1 grid grid-cols-2 gap-3">
                {WALK_FIELD_KEYS.map((field) => {
                  const id = `walk-${field}`;
                  const error = walkErrors[field];
                  return (
                    <div key={field} className="flex flex-col gap-1">
                      <label
                        htmlFor={id}
                        className="text-[13px] font-bold text-muted-foreground"
                      >
                        {WALK_INPUTS[field].label}
                      </label>
                      <input
                        id={id}
                        type="text"
                        inputMode={WALK_INPUTS[field].inputMode}
                        autoComplete="off"
                        value={walkText[field]}
                        onChange={(e) => changeWalk(field, e.target.value)}
                        aria-invalid={error ? true : undefined}
                        aria-describedby={error ? `${id}-error` : undefined}
                        className={`${FIELD} ${error ? "border-status-red" : ""}`}
                      />
                      {error && (
                        <p id={`${id}-error`} role="alert" className="text-xs text-status-red">
                          {error}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            <Checklist
              title="Salida"
              items={checks.salida}
              onToggle={(itemId, checked) => toggleCheck("salida", itemId, checked)}
              error={checkErrors.salida}
            />

            <section className={`${SECTION} border-t border-muted pt-4`}>
              {actionError && (
                <p role="alert" className="text-sm text-status-red">
                  {actionError}
                </p>
              )}
              {confirmDiscard ? (
                <div className="flex flex-col gap-3">
                  <p>¿Descartar esta sesión? Se perderán todas las series.</p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={closeDisabled}
                      onClick={discard}
                      className="min-h-11 rounded-md bg-status-red px-4 text-sm font-semibold text-accent-foreground disabled:opacity-50"
                    >
                      Sí, descartar
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDiscard(false)}
                      className={SECONDARY_BUTTON}
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              ) : askingElbow ? (
                <div className="flex flex-col gap-3">
                  <p id="elbow-question" className="font-semibold">
                    Dolor de codo hoy <span className="font-normal text-muted-foreground">(0 = nada · 10 = máximo)</span>
                  </p>
                  <div role="group" aria-labelledby="elbow-question" className="grid grid-cols-6 gap-2 sm:grid-cols-11">
                    {Array.from({ length: 11 }, (_, n) => (
                      <button
                        key={n}
                        type="button"
                        disabled={closeDisabled}
                        onClick={() => finish(n)}
                        className="min-h-11 rounded-md border border-muted tabular-nums transition-colors hover:border-accent disabled:opacity-50"
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={closeDisabled}
                      onClick={() => finish(null)}
                      className={SECONDARY_BUTTON}
                    >
                      Omitir
                    </button>
                    <button
                      type="button"
                      disabled={working}
                      onClick={() => setAskingElbow(false)}
                      className={SECONDARY_BUTTON}
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    disabled={closeDisabled}
                    onClick={() => finish()}
                    className={`${PRIMARY_BUTTON} flex-1`}
                  >
                    Terminar sesión
                  </button>
                  <button
                    type="button"
                    disabled={closeDisabled}
                    onClick={() => setConfirmDiscard(true)}
                    className={`${SECONDARY_BUTTON} min-h-12`}
                  >
                    Descartar
                  </button>
                </div>
              )}
            </section>
          </div>
        </main>
      </ScreenTransition>

      {restBar.shown !== null && (
        <RestTimerBar
          endsAtMs={restBar.shown}
          leaving={restBar.leaving}
          offsetMs={rest.offsetMs}
          pushOff={rest.pushOff}
          syncError={rest.syncError}
          onAdjust={rest.adjust}
          onSkip={rest.skip}
        />
      )}

      <AddExerciseSheet
        open={sheetOpen}
        catalog={catalog}
        busy={adding || savingDay}
        onPick={addExercise}
        onClose={() => setSheetOpen(false)}
      />
      <SubstituteSheet
        title={replacingSlot ? `Sustituir ${replacingSlot.name}` : null}
        options={substituteOptions}
        busy={savingDay || (replacingSlot?.replacement?.sending ?? false)}
        error={
          replacingSlot?.replacement?.failure === "not-done"
            ? "No se pudo sustituir el ejercicio. Reintenta."
            : null
        }
        onPick={(exerciseId) => {
          if (replacing !== null) replaceExercise(replacing, exerciseId, false);
        }}
        onClose={closeReplace}
      />
    </>
  );
}
