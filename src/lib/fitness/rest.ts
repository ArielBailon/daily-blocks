// Rest timer rules (31b). Pure: shared by the server (authoritative) and the
// Workout screen (which starts the bar before the server answers).

export type RestExercise = {
  id: number;
  order: number;
  supersetGroup: string | null;
  // Already resolved with restSecFor (exercise override, else category default).
  restSec: number;
};

// What a ✓ on this session exercise does to the timer: start a rest of
// `restSec`, or none (A1 of a superset: go straight to A2). In a superset the
// rest comes after the last exercise of the group and lasts that exercise's rest.
export function restAfterDone(
  exercises: RestExercise[],
  sessionExerciseId: number
): { restSec: number } | null {
  const done = exercises.find((e) => e.id === sessionExerciseId);
  if (!done) return null;
  if (done.supersetGroup !== null) {
    const last = exercises
      .filter((e) => e.supersetGroup === done.supersetGroup)
      .reduce((a, b) => (b.order > a.order ? b : a));
    if (last.id !== done.id) return null;
  }
  return { restSec: done.restSec };
}

// +30 / −30 s. An end at or before now means the rest is over (like Saltar).
export function adjustEndsAt(endsAt: Date, deltaSec: number, now: Date): Date | null {
  const next = new Date(endsAt.getTime() + deltaSec * 1000);
  return next.getTime() <= now.getTime() ? null : next;
}

// Whole seconds from the ✓ that started the rest to this ✓.
export function restSecActual(startedAt: Date, now: Date): number {
  return Math.max(0, Math.round((now.getTime() - startedAt.getTime()) / 1000));
}

export function restTimerKey(sessionId: number): string {
  return `rest-timer:${sessionId}`;
}
