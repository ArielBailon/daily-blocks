import { describe, expect, it } from "vitest";
import { DEFAULT_FITNESS_SETTINGS, restSecFor } from "./params";
import { adjustEndsAt, restAfterDone, restSecActual, type RestExercise } from "./rest";

const ex = (id: number, restSec: number, supersetGroup: string | null = null): RestExercise => ({
  id,
  order: id,
  supersetGroup,
  restSec,
});

describe("restAfterDone", () => {
  const session = [ex(1, 180), ex(2, 90), ex(3, 90, "A"), ex(4, 60, "A"), ex(5, 60)];

  it("starts the exercise's own rest", () => {
    expect(restAfterDone(session, 1)).toEqual({ restSec: 180 });
    expect(restAfterDone(session, 2)).toEqual({ restSec: 90 });
  });

  it("starts nothing after A1 of a superset", () => {
    expect(restAfterDone(session, 3)).toBeNull();
  });

  it("starts A2's rest after A2", () => {
    expect(restAfterDone(session, 4)).toEqual({ restSec: 60 });
  });

  it("uses the session order, not the id, to find the last of the group", () => {
    const swapped = [{ ...ex(3, 90, "A"), order: 9 }, { ...ex(4, 60, "A"), order: 8 }];
    expect(restAfterDone(swapped, 4)).toBeNull();
    expect(restAfterDone(swapped, 3)).toEqual({ restSec: 90 });
  });

  it("treats a group left with one exercise as a normal exercise", () => {
    expect(restAfterDone([ex(1, 180), ex(3, 90, "A")], 3)).toEqual({ restSec: 90 });
  });

  it("also rests after the last exercise of the session", () => {
    expect(restAfterDone(session, 5)).toEqual({ restSec: 60 });
  });

  it("rests like ISOLATION for an exercise without category", () => {
    const restSec = restSecFor({ restSec: null, category: null }, DEFAULT_FITNESS_SETTINGS);
    expect(restAfterDone([ex(1, restSec)], 1)).toEqual({ restSec: 90 });
  });

  it("ignores an unknown session exercise", () => {
    expect(restAfterDone(session, 99)).toBeNull();
  });
});

describe("adjustEndsAt", () => {
  const now = new Date("2026-11-30T10:00:00Z");
  const endsAt = new Date("2026-11-30T10:00:20Z");

  it("adds or removes 30 s", () => {
    expect(adjustEndsAt(endsAt, 30, now)).toEqual(new Date("2026-11-30T10:00:50Z"));
    expect(adjustEndsAt(new Date("2026-11-30T10:01:00Z"), -30, now)).toEqual(
      new Date("2026-11-30T10:00:30Z")
    );
  });

  it("ends the rest when −30 s goes past now", () => {
    expect(adjustEndsAt(endsAt, -30, now)).toBeNull();
    expect(adjustEndsAt(new Date("2026-11-30T10:00:30Z"), -30, now)).toBeNull();
  });
});

describe("restSecActual", () => {
  const start = new Date("2026-11-30T10:00:00.000Z");

  it("rounds to whole seconds", () => {
    expect(restSecActual(start, new Date("2026-11-30T10:01:30.400Z"))).toBe(90);
    expect(restSecActual(start, new Date("2026-11-30T10:01:30.600Z"))).toBe(91);
  });

  it("never goes negative", () => {
    expect(restSecActual(start, new Date("2026-11-30T09:59:59Z"))).toBe(0);
  });
});
