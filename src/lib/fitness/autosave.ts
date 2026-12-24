import type { Walk } from "./walk";

// Save queue for one workout session, without React or the DOM: the caller
// injects the request, so this runs in tests.

const SAVE_DELAY_MS = 600;
// A save without an answer fails after this, so it does not hold the ones behind
// it. Longer than the server's transaction can last (2 s to start plus 15 s, see
// TX_OPTIONS in sessions.ts): an abandoned save must not land after a newer one.
export const SAVE_TIMEOUT_MS = 20_000;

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

// A card on screen: its slot in the session and the exercise it shows.
export type Card = { id: number; exerciseId: number };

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
  let cards: Card[] = [];
  // Cards the server confirmed as removed: no save carries their sets again.
  const removedIds = new Set<number>();
  // Cards whose removal waits for the server: their changes wait in the queue.
  const removingIds = new Set<number>();
  let removalsStarted = 0;
  // Cards that may already have another exercise on the server: what only they show
  // waits in the queue.
  const replacingIds = new Set<number>();
  // Every note the server confirmed, in order: exerciseId and text.
  const confirmedNotes: [number, string | null][] = [];

  const request = (changes: Changes, keepalive: boolean) =>
    send(toBody(changes), keepalive, AbortSignal.timeout(SAVE_TIMEOUT_MS));

  async function run(keepalive: boolean): Promise<boolean> {
    while (true) {
      while (exitCopy) await exitCopy;
      const sent = sendable();
      if (isEmpty(sent)) {
        onStatus("idle");
        return true;
      }
      const removalsBefore = removalsStarted;
      copied = false;
      onStatus("saving");
      if (!(await request(sent, keepalive))) {
        // It may have been rejected for a card whose removal began meanwhile:
        // repeat it without that card.
        if (removalsStarted !== removalsBefore) continue;
        onStatus("error");
        return false;
      }
      for (const [id, notes] of Object.entries(sent.exerciseNotes ?? {})) {
        confirmedNotes.push([Number(id), notes]);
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

  // An attempt asked during a running save joins it, so it needs another one: that
  // save may fail, or end without what was just released by a failed removal.
  function attempt() {
    const joined = runner !== null;
    void flush().then(() => {
      if (joined) void flush();
    });
  }

  // `unsaved` without the sets of those cards, nor the notes of exercises that
  // only they show: the server rejects a whole save that has either.
  function withoutCards(ids: Set<number>): Changes {
    if (ids.size === 0) return unsaved;
    const kept = new Set(cards.filter((c) => !ids.has(c.id)).map((c) => c.exerciseId));
    return pruneEmpty({
      ...unsaved,
      exercises: Object.fromEntries(
        Object.entries(unsaved.exercises ?? {}).filter(([id]) => !ids.has(Number(id)))
      ),
      exerciseNotes: Object.fromEntries(
        Object.entries(unsaved.exerciseNotes ?? {}).filter(([id]) => kept.has(Number(id)))
      ),
    });
  }

  // What a save can carry now: a card may be gone before its removal answers.
  const sendable = () => withoutCards(new Set([...removedIds, ...removingIds, ...replacingIds]));

  return {
    flush: () => flush(),

    // For a request whose answer brings a card: gives the last note confirmed for each
    // exercise since this call. That answer may be older, and the card that showed the
    // note may be gone. Earlier ones do not count: the answer already has them.
    watchNotes() {
      const from = confirmedNotes.length;
      return () => new Map(confirmedNotes.slice(from));
    },

    // The cards on screen now, removed ones included until they leave it.
    setCards(next: Card[]) {
      cards = next;
    },

    queue(change: Changes) {
      unsaved = merge(unsaved, change);
      if (timer) clearTimeout(timer);
      timer = setTimeout(attempt, SAVE_DELAY_MS);
    },

    // `request` resolves to whether the server removed it, as this does. It must not
    // wait for the queue: a save with sets of a removed exercise is rejected whole.
    // Until the server confirms, its changes wait in the queue and no save carries
    // them, so a failure loses nothing.
    async removeExercise(id: number, request: () => Promise<boolean>): Promise<boolean> {
      removingIds.add(id);
      removalsStarted++;
      const removed = await request();
      removingIds.delete(id);
      exitSent = null; // An exit save may have left it out: the next one sends it.
      if (removed) {
        removedIds.add(id);
        // Now, not only in sendable(): the exercise may be added again.
        unsaved = withoutCards(removedIds);
      }
      // Not with an empty queue after a failure: it would clear the shown error.
      if (removed || !isEmpty(unsaved)) attempt();
      return removed;
    },

    // From the request of a substitution until the server state is known.
    startReplace(id: number) {
      replacingIds.add(id);
    },

    // `exerciseId`: the exercise the card has now, or null if it was not substituted.
    // The screen shows it later, so the card changes here before sending what is left.
    endReplace(id: number, exerciseId: number | null) {
      replacingIds.delete(id);
      exitSent = null; // An exit save may have left a note out: the next one sends it.
      if (exerciseId !== null) {
        cards = cards.map((c) => (c.id === id ? { ...c, exerciseId } : c));
        // A removed exercise may have been kept only for this card.
        unsaved = withoutCards(removedIds);
      }
      if (!isEmpty(unsaved)) attempt();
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
      const changes = sendable();
      if (isEmpty(changes)) return;
      copied = true;
      const copy = Promise.all([exitCopy, request(changes, true)]).then(() => {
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
