import type { Walk } from "./walk";

// Save queue for one workout session, without React or the DOM: the caller
// injects the request, so this runs in tests.

const SAVE_DELAY_MS = 600;
// A save without an answer fails after this, so it does not hold the ones behind
// it. Longer than the server's transaction can last (2 s to start plus 15 s, see
// TX_OPTIONS in sessions.ts): an abandoned save must not land after a newer one.
const SAVE_TIMEOUT_MS = 20_000;

export type SetPayload = {
  weightKg: number | null;
  reps: number | null;
  completed: boolean;
};

export type Changes = {
  cardioDone?: boolean;
  // Walk metrics (37): only the changed keys; null clears one.
  walk?: Partial<Walk>;
  exercises?: Record<number, SetPayload[]>;
  // Fixed notes by exerciseId (31c); null clears them.
  exerciseNotes?: Record<number, string | null>;
};

export type SaveStatus = "idle" | "saving" | "error";

function toBody(changes: Changes) {
  return {
    ...(changes.cardioDone !== undefined && { cardioDone: changes.cardioDone }),
    ...(changes.walk && { walk: changes.walk }),
    ...(changes.exercises && {
      exercises: Object.entries(changes.exercises).map(([id, sets]) => ({
        id: Number(id),
        sets,
      })),
    }),
    ...(changes.exerciseNotes && {
      exerciseNotes: Object.entries(changes.exerciseNotes).map(([exerciseId, notes]) => ({
        exerciseId: Number(exerciseId),
        notes,
      })),
    }),
  };
}

const isEmpty = (c: Changes) =>
  c.cardioDone === undefined &&
  !c.walk &&
  !c.exercises &&
  !c.exerciseNotes;

function pruneEmpty(c: Changes): Changes {
  if (Object.keys(c.exercises ?? {}).length === 0) delete c.exercises;
  if (Object.keys(c.exerciseNotes ?? {}).length === 0) delete c.exerciseNotes;
  if (Object.keys(c.walk ?? {}).length === 0) delete c.walk;
  return c;
}

const merge = (a: Changes, b: Changes): Changes =>
  pruneEmpty({
    ...a,
    ...b,
    exercises: { ...a.exercises, ...b.exercises },
    exerciseNotes: { ...a.exerciseNotes, ...b.exerciseNotes },
    walk: { ...a.walk, ...b.walk },
  });

// The entries of `current` whose value is not the one in `saved`.
const changedEntries = <T extends object>(current: T | undefined, saved: T | undefined) =>
  Object.fromEntries(
    Object.entries(current ?? {}).filter(([key, value]) => saved?.[key as keyof T] !== value)
  ) as T;

// What is still unsaved once `saved` reached the server: values edited meanwhile stay.
function withoutSaved(current: Changes, saved: Changes): Changes {
  const left: Changes = {
    ...current,
    exercises: changedEntries(current.exercises, saved.exercises),
    exerciseNotes: changedEntries(current.exerciseNotes, saved.exerciseNotes),
    walk: changedEntries(current.walk, saved.walk),
  };
  if (left.cardioDone === saved.cardioDone) delete left.cardioDone;
  return pruneEmpty(left);
}

// Debounced, strictly serialized saves. A change leaves `unsaved` only when the
// server confirmed that same value, so a failed request loses nothing and the
// newest value is always the last one written. `unsaved` is never mutated.
export function createAutosave(
  // Resolves to whether the server accepted the body; must not reject, also when
  // `signal` aborts it.
  send: (body: object, keepalive: boolean, signal: AbortSignal) => Promise<boolean>,
  onStatus: (status: SaveStatus) => void
) {
  let unsaved: Changes = {};
  let timer: ReturnType<typeof setTimeout> | null = null;
  let runner: Promise<boolean> | null = null;
  // Copy sent on exit next to a running save; the next save waits for it.
  let exitCopy: Promise<void> | null = null;
  // Last changes sent with keepalive, so hidden + pagehide don't repeat them.
  let exitSent: Changes | null = null;
  // A copy went out during the current save, so its values may have landed last.
  let copied = false;

  const request = (changes: Changes, keepalive: boolean) =>
    send(toBody(changes), keepalive, AbortSignal.timeout(SAVE_TIMEOUT_MS));

  async function run(keepalive: boolean): Promise<boolean> {
    while (true) {
      while (exitCopy) await exitCopy;
      if (isEmpty(unsaved)) {
        onStatus("idle");
        return true;
      }
      const sent = unsaved;
      copied = false;
      onStatus("saving");
      if (!(await request(sent, keepalive))) {
        onStatus("error");
        return false;
      }
      if (!copied) unsaved = withoutSaved(unsaved, sent);
    }
  }

  function flush(keepalive = false): Promise<boolean> {
    if (timer) clearTimeout(timer);
    timer = null;
    // Cleared in a callback: with nothing to save, run() ends before the
    // assignment and would leave a finished runner that blocks later saves.
    runner ??= run(keepalive).finally(() => {
      runner = null;
      exitSent = null;
    });
    return runner;
  }

  // An attempt asked during a running save joins it, so if that save fails it
  // needs another one.
  function attempt() {
    const joined = runner !== null;
    void flush().then((ok) => {
      if (joined && !ok) void flush();
    });
  }

  return {
    flush: () => flush(),

    queue(change: Changes) {
      unsaved = merge(unsaved, change);
      if (timer) clearTimeout(timer);
      timer = setTimeout(attempt, SAVE_DELAY_MS);
    },

    dropExercise(id: number) {
      const exercises = { ...unsaved.exercises };
      delete exercises[id];
      unsaved = pruneEmpty({ ...unsaved, exercises });
    },

    // Last chance to save: the request leaves at once and may outlive the page.
    // Next to a running save it is only a copy that confirms nothing.
    saveOnExit() {
      if (isEmpty(unsaved) || unsaved === exitSent) return;
      exitSent = unsaved;
      if (!runner && !exitCopy) {
        void flush(true);
        return;
      }
      copied = true;
      const copy = Promise.all([exitCopy, request(unsaved, true)]).then(() => {
        if (exitCopy === copy) exitCopy = null;
      });
      exitCopy = copy;
    },

    // The app is visible again: send what is left without waiting for an edit.
    retry() {
      if (!isEmpty(unsaved)) attempt();
    },
  };
}
