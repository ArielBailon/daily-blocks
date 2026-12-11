import { describe, expect, it, vi } from "vitest";
import {
  planRestOp,
  REST_PUSH_TTL_SEC,
  runRestOp,
  type RestOp,
  type RestOpDeps,
  type RestState,
} from "./rest-timer";

const NOW = new Date("2026-11-30T10:00:00.000Z");
const at = (sec: number) => new Date(NOW.getTime() + sec * 1000);

const exercises = [
  { id: 1, order: 1, supersetGroup: null, restSec: 180 },
  { id: 2, order: 2, supersetGroup: "A", restSec: 90 },
  { id: 3, order: 3, supersetGroup: "A", restSec: 60 },
];

function state(overrides: Partial<RestState> = {}): RestState {
  return { status: "IN_PROGRESS", startedAt: null, endsAt: null, exercises, ...overrides };
}

const done = (sessionExerciseId: number, setNumber = 1): RestOp => ({ op: "done", sessionExerciseId, setNumber });

describe("planRestOp", () => {
  it("starts the exercise's rest on a ✓", () => {
    expect(planRestOp(state(), done(1), NOW)).toEqual({
      startedAt: NOW,
      endsAt: at(180),
      actual: null,
      push: { kind: "schedule", at: at(180) },
    });
  });

  it("records the rest taken when a rest had started", () => {
    const plan = planRestOp(state({ startedAt: at(-95), endsAt: at(-5) }), done(1, 2), NOW);
    expect(plan).toMatchObject({ actual: { sessionExerciseId: 1, setNumber: 2, restSec: 95 } });
  });

  it("clears the timer after A1 and cancels the push", () => {
    expect(planRestOp(state({ startedAt: at(-30), endsAt: at(60) }), done(2), NOW)).toEqual({
      startedAt: null,
      endsAt: null,
      actual: { sessionExerciseId: 2, setNumber: 1, restSec: 30 },
      push: { kind: "cancel" },
    });
  });

  it("starts A2's rest after A2, without an actual rest when A1 cleared it", () => {
    expect(planRestOp(state(), done(3), NOW)).toMatchObject({ endsAt: at(60), actual: null });
  });

  it("rejects an exercise outside the session and a closed session", () => {
    expect(planRestOp(state(), done(99), NOW)).toBe("invalid");
    expect(planRestOp(state({ status: "COMPLETED" }), done(1), NOW)).toBe("closed");
  });

  it("moves an active rest and reschedules", () => {
    const s = state({ startedAt: at(-10), endsAt: at(50) });
    expect(planRestOp(s, { op: "adjust", deltaSec: 30 }, NOW)).toMatchObject({
      endsAt: at(80),
      push: { kind: "schedule", at: at(80) },
    });
    expect(planRestOp(s, { op: "adjust", deltaSec: -30 }, NOW)).toMatchObject({ endsAt: at(20) });
  });

  it("ends the rest when −30 s passes now", () => {
    const s = state({ startedAt: at(-60), endsAt: at(10) });
    expect(planRestOp(s, { op: "adjust", deltaSec: -30 }, NOW)).toMatchObject({
      endsAt: null,
      push: { kind: "cancel" },
    });
  });

  it("does not revive a rest that already ended", () => {
    const s = state({ startedAt: at(-200), endsAt: at(-20) });
    expect(planRestOp(s, { op: "adjust", deltaSec: 30 }, NOW)).toMatchObject({
      endsAt: null,
      push: { kind: "none" },
    });
  });

  it("skips but keeps the start for the next ✓", () => {
    const s = state({ startedAt: at(-10), endsAt: at(80) });
    expect(planRestOp(s, { op: "skip" }, NOW)).toEqual({
      startedAt: at(-10),
      endsAt: null,
      actual: null,
      push: { kind: "cancel" },
    });
  });
});

function fakeDeps(current: RestState, push: Partial<RestOpDeps["push"]> = {}) {
  const schedule = vi.fn(async () => ({ status: "scheduled" }));
  const cancel = vi.fn(async () => {});
  const deps: RestOpDeps = {
    now: () => NOW,
    apply: async (_id, plan) => {
      const result = plan(current);
      return typeof result === "string" ? result : { plan: result, version: 7 };
    },
    push: { configured: () => true, schedule, cancel, ...push },
  };
  return { deps, schedule, cancel };
}

describe("runRestOp", () => {
  it("schedules the push at the committed end", async () => {
    const { deps, schedule } = fakeDeps(state());
    const result = await runRestOp(deps, 31, done(1));
    expect(result).toEqual({
      restTimer: { endsAt: at(180).toISOString(), version: 7 },
      version: 7,
      serverNow: NOW.toISOString(),
      push: true,
    });
    expect(schedule).toHaveBeenCalledWith(
      "rest-timer:31",
      at(180),
      expect.not.objectContaining({ renotify: true }),
      { ttlSec: REST_PUSH_TTL_SEC }
    );
    expect(schedule).toHaveBeenCalledWith(
      "rest-timer:31",
      at(180),
      expect.objectContaining({ tag: "rest-timer:31", url: "/fitness/workout" }),
      { ttlSec: REST_PUSH_TTL_SEC }
    );
  });

  it("cancels after A1", async () => {
    const { deps, cancel, schedule } = fakeDeps(state());
    expect(await runRestOp(deps, 31, done(2))).toMatchObject({ restTimer: null, version: 7, push: true });
    expect(cancel).toHaveBeenCalledWith("rest-timer:31");
    expect(schedule).not.toHaveBeenCalled();
  });

  it("reschedules on adjust and cancels on skip", async () => {
    const active = state({ startedAt: at(-10), endsAt: at(50) });
    const a = fakeDeps(active);
    await runRestOp(a.deps, 31, { op: "adjust", deltaSec: 30 });
    expect(a.schedule).toHaveBeenCalledWith("rest-timer:31", at(80), expect.anything(), expect.anything());
    const b = fakeDeps(active);
    await runRestOp(b.deps, 31, { op: "skip" });
    expect(b.cancel).toHaveBeenCalledWith("rest-timer:31");
  });

  it("keeps the timer and reports push: false when scheduling fails", async () => {
    const { deps } = fakeDeps(state(), {
      schedule: async () => {
        throw new Error("QStash down");
      },
    });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await runRestOp(deps, 31, done(1))).toMatchObject({
      restTimer: { endsAt: at(180).toISOString() },
      push: false,
    });
  });

  it("reports push: false when push is not configured", async () => {
    const { deps, schedule } = fakeDeps(state(), { configured: () => false });
    expect(await runRestOp(deps, 31, done(1))).toMatchObject({ push: false });
    expect(schedule).not.toHaveBeenCalled();
  });

  it("reports push: false when the scheduler has no transport", async () => {
    const { deps } = fakeDeps(state(), { schedule: async () => ({ status: "not_configured" }) });
    expect(await runRestOp(deps, 31, done(1))).toMatchObject({ push: false });
  });

  it("saves the rest without scheduling a push when notify is false", async () => {
    const { deps, schedule, cancel } = fakeDeps(state({ startedAt: at(-95), endsAt: at(-5) }));
    expect(await runRestOp(deps, 31, { ...done(1, 2), notify: false })).toEqual({
      restTimer: { endsAt: at(180).toISOString(), version: 7 },
      version: 7,
      serverNow: NOW.toISOString(),
      push: false,
    });
    expect(schedule).not.toHaveBeenCalled();
    expect(cancel).toHaveBeenCalledWith("rest-timer:31");
  });

  it("keeps the saved actual rest when notify is false", async () => {
    let saved: unknown = null;
    const { deps } = fakeDeps(state({ startedAt: at(-95), endsAt: at(-5) }));
    const apply = deps.apply;
    deps.apply = async (id, plan) => {
      const result = await apply(id, plan);
      saved = typeof result === "string" ? null : result.plan.actual;
      return result;
    };
    await runRestOp(deps, 31, { ...done(1, 2), notify: false });
    expect(saved).toEqual({ sessionExerciseId: 1, setNumber: 2, restSec: 95 });
  });

  it("reports push: false on skip with notify false, still cancelling", async () => {
    const { deps, cancel } = fakeDeps(state({ startedAt: at(-10), endsAt: at(50) }));
    expect(await runRestOp(deps, 31, { op: "skip", notify: false })).toMatchObject({ push: false });
    expect(cancel).toHaveBeenCalledWith("rest-timer:31");
  });

  it("still schedules with notify true", async () => {
    const { deps, schedule } = fakeDeps(state());
    expect(await runRestOp(deps, 31, { ...done(1), notify: true })).toMatchObject({ push: true });
    expect(schedule).toHaveBeenCalled();
  });

  it("passes errors through without touching the push", async () => {
    const { deps, schedule, cancel } = fakeDeps(state({ status: "DISCARDED" }));
    expect(await runRestOp(deps, 31, done(1))).toBe("closed");
    expect(schedule).not.toHaveBeenCalled();
    expect(cancel).not.toHaveBeenCalled();
  });
});
