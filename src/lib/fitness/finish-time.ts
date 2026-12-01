// Estimated finish time (34b). Pure: the caller passes the clock.

export type FinishEstimate = { endMs: number; totalMin: number; warn: boolean };

// Seconds per completed set from past sessions: total duration ÷ total sets.
// Sessions without completed sets are skipped; null when nothing is left.
export function historyPace(sessions: { durationMin: number | null; sets: number }[]): number | null {
  let seconds = 0;
  let sets = 0;
  for (const s of sessions) {
    if (s.durationMin === null || s.sets <= 0) continue;
    seconds += s.durationMin * 60;
    sets += s.sets;
  }
  return sets > 0 ? seconds / sets : null;
}

// End = now + remaining sets × pace. Pace is the history pace, else today's
// (elapsed ÷ sets done) once a set is done. Only sets count.
export function estimateFinish(input: {
  startedAtMs: number;
  nowMs: number;
  doneSets: number;
  remainingSets: number;
  historyPaceSec: number | null;
  warnMin: number;
}): FinishEstimate | null {
  const { startedAtMs, nowMs, doneSets, remainingSets, historyPaceSec, warnMin } = input;
  if (remainingSets <= 0) return null;
  const pace =
    historyPaceSec ?? (doneSets > 0 ? Math.max(0, nowMs - startedAtMs) / 1000 / doneSets : null);
  if (pace === null) return null;
  const endMs = nowMs + remainingSets * pace * 1000;
  const totalMin = Math.round((endMs - startedAtMs) / 60_000);
  return { endMs, totalMin, warn: endMs - startedAtMs > warnMin * 60_000 };
}
