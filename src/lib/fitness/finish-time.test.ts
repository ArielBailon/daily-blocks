import { describe, expect, it } from "vitest";
import { estimateFinish, historyPace } from "./finish-time";

const MIN = 60_000;
const base = { startedAtMs: 0, warnMin: 75 };

describe("historyPace", () => {
  it("total seconds ÷ total sets, skipping sessions without sets", () => {
    expect(historyPace([{ durationMin: 60, sets: 20 }, { durationMin: 30, sets: 10 }, { durationMin: 50, sets: 0 }])).toBe(180);
  });
  it("null without usable sessions", () => {
    expect(historyPace([])).toBeNull();
    expect(historyPace([{ durationMin: null, sets: 5 }])).toBeNull();
  });
});

describe("estimateFinish", () => {
  it("uses the history pace for the remaining sets", () => {
    const e = estimateFinish({ ...base, nowMs: 20 * MIN, doneSets: 5, remainingSets: 10, historyPaceSec: 180 });
    expect(e).toEqual({ endMs: 50 * MIN, totalMin: 50, warn: false });
  });

  it("falls back to today's pace once a set is done", () => {
    const e = estimateFinish({ ...base, nowMs: 10 * MIN, doneSets: 5, remainingSets: 5, historyPaceSec: null });
    expect(e?.endMs).toBe(20 * MIN);
  });

  it("no estimate with no history and no set done, or nothing left", () => {
    expect(estimateFinish({ ...base, nowMs: MIN, doneSets: 0, remainingSets: 10, historyPaceSec: null })).toBeNull();
    expect(estimateFinish({ ...base, nowMs: MIN, doneSets: 10, remainingSets: 0, historyPaceSec: 180 })).toBeNull();
  });

  it("warns only above the limit", () => {
    const at = estimateFinish({ ...base, nowMs: 45 * MIN, doneSets: 10, remainingSets: 10, historyPaceSec: 180 });
    expect(at).toEqual({ endMs: 75 * MIN, totalMin: 75, warn: false });
    const above = estimateFinish({ ...base, nowMs: 45 * MIN + 1000, doneSets: 10, remainingSets: 10, historyPaceSec: 180 });
    expect(above?.warn).toBe(true);
  });
});
