import type { PushPayloadInput } from "@/lib/notifications/payload";
import { adjustEndsAt, restAfterDone, restSecActual, restTimerKey, type RestExercise } from "./rest";

// Rest timer operations (31b). planRestOp is pure; runRestOp persists the plan
// (one transaction, injected) and only then schedules or cancels the push, so a
// push never points at an end that was not committed.

export type RestOp =
  | { op: "done"; sessionExerciseId: number; setNumber: number }
  | { op: "adjust"; deltaSec: 30 | -30 }
  | { op: "skip" };

export type RestState = {
  status: "IN_PROGRESS" | "COMPLETED" | "DISCARDED";
  startedAt: Date | null;
  endsAt: Date | null;
  exercises: RestExercise[];
};

export type PushAction = { kind: "schedule"; at: Date } | { kind: "cancel" } | { kind: "none" };

export type RestPlan = {
  startedAt: Date | null;
  endsAt: Date | null;
  // Set on the completed set when a rest had been started.
  actual: { sessionExerciseId: number; setNumber: number; restSec: number } | null;
  push: PushAction;
};

export type RestError = "not-found" | "closed" | "invalid";

export function planRestOp(state: RestState, input: RestOp, now: Date): RestPlan | RestError {
  if (state.status !== "IN_PROGRESS") return "closed";
  // A rest whose end has passed is over, even if nobody pressed Saltar.
  const active = state.endsAt !== null && state.endsAt.getTime() > now.getTime() ? state.endsAt : null;

  if (input.op === "done") {
    if (!state.exercises.some((e) => e.id === input.sessionExerciseId)) return "invalid";
    const actual = state.startedAt
      ? {
          sessionExerciseId: input.sessionExerciseId,
          setNumber: input.setNumber,
          restSec: restSecActual(state.startedAt, now),
        }
      : null;
    const rest = restAfterDone(state.exercises, input.sessionExerciseId);
    if (!rest) return { startedAt: null, endsAt: null, actual, push: { kind: "cancel" } };
    const endsAt = new Date(now.getTime() + rest.restSec * 1000);
    return { startedAt: now, endsAt, actual, push: { kind: "schedule", at: endsAt } };
  }

  if (input.op === "adjust") {
    if (!active) return { startedAt: state.startedAt, endsAt: null, actual: null, push: { kind: "none" } };
    const endsAt = adjustEndsAt(active, input.deltaSec, now);
    return {
      startedAt: state.startedAt,
      endsAt,
      actual: null,
      push: endsAt ? { kind: "schedule", at: endsAt } : { kind: "cancel" },
    };
  }

  // skip: keep startedAt so the next ✓ still records how long the rest was.
  return { startedAt: state.startedAt, endsAt: null, actual: null, push: { kind: "cancel" } };
}

// No renotify: with the app open the client shows this same notification at
// the end, and the push arriving a moment later must replace it silently. A
// new rest still alerts because the client closes the old one on every ✓.
export function restPushPayload(sessionId: number): PushPayloadInput {
  return {
    title: "Descanso terminado",
    body: "Vuelve a la siguiente serie.",
    url: "/fitness/workout",
    tag: restTimerKey(sessionId),
    vibrate: [300, 100, 300],
  };
}

// A push that cannot arrive within 2 minutes of the end is pointless.
export const REST_PUSH_TTL_SEC = 120;

export type RestTimerDto = { endsAt: string; version: number } | null;

// `version` is top-level too, so a "no timer" answer can still be ordered.
export type RestOpResponse = { restTimer: RestTimerDto; version: number; serverNow: string; push: boolean };

export type RestPushDeps = {
  configured: () => boolean;
  schedule: (key: string, at: Date, payload: PushPayloadInput, options: { ttlSec: number }) => Promise<{ status: string }>;
  cancel: (key: string) => Promise<void>;
};

// Schedules or cancels the rest push. Never throws: false means the phone may
// not ring with the screen locked (the timer itself is saved either way).
export async function syncRestPush(deps: RestPushDeps, sessionId: number, action: PushAction): Promise<boolean> {
  if (!deps.configured()) return false;
  const key = restTimerKey(sessionId);
  try {
    if (action.kind === "schedule") {
      const result = await deps.schedule(key, action.at, restPushPayload(sessionId), { ttlSec: REST_PUSH_TTL_SEC });
      return result.status === "scheduled";
    }
    if (action.kind === "cancel") await deps.cancel(key);
    return true;
  } catch {
    console.warn("Could not sync the rest timer push");
    return false;
  }
}

export type RestOpDeps = {
  // Reads the state, applies planRestOp and writes it in one transaction.
  apply: (
    sessionId: number,
    plan: (state: RestState) => RestPlan | RestError
  ) => Promise<{ plan: RestPlan; version: number } | RestError>;
  push: RestPushDeps;
  now: () => Date;
};

// `notify: false` (43): the client rings the end itself. The rest is saved the
// same way, but nothing is scheduled and a pending push (say, from the web) is
// cancelled so it cannot ring as well.
export async function runRestOp(
  deps: RestOpDeps,
  sessionId: number,
  input: RestOp & { notify?: boolean }
): Promise<RestOpResponse | RestError> {
  const now = deps.now();
  const result = await deps.apply(sessionId, (state) => planRestOp(state, input, now));
  if (typeof result === "string") return result;
  const silent = input.notify === false;
  const action: PushAction =
    silent && result.plan.push.kind === "schedule" ? { kind: "cancel" } : result.plan.push;
  const synced = await syncRestPush(deps.push, sessionId, action);
  const push = silent ? false : synced;
  return {
    restTimer: result.plan.endsAt ? { endsAt: result.plan.endsAt.toISOString(), version: result.version } : null,
    version: result.version,
    serverNow: now.toISOString(),
    push,
  };
}
