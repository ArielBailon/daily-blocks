import { describe, expect, it } from "vitest";
import {
  DEFAULT_FITNESS_SETTINGS as S,
  loadStepFor,
  parseRepRange,
  restSecFor,
  sessionParamsFromExercise,
  sessionParamsFromRoutine,
} from "./params";

describe("parseRepRange", () => {
  it("turns a single number into N..N+2", () => {
    expect(parseRepRange("8")).toEqual({ repMin: 8, repMax: 10 });
    expect(parseRepRange(" 12 ")).toEqual({ repMin: 12, repMax: 14 });
  });

  it("keeps a range as is, with an en dash or a hyphen", () => {
    expect(parseRepRange("12–15")).toEqual({ repMin: 12, repMax: 15 });
    expect(parseRepRange("12-15")).toEqual({ repMin: 12, repMax: 15 });
    expect(parseRepRange("6–8")).toEqual({ repMin: 6, repMax: 8 });
  });

  it.each(["", "abc", "0", "10–8", "8 reps", "AMRAP"])("rejects %s", (text) => {
    expect(parseRepRange(text)).toBeNull();
  });
});

describe("restSecFor", () => {
  it("uses the exercise override first", () => {
    expect(restSecFor({ restSec: 120, category: "COMPOUND_MAIN" }, S)).toBe(120);
  });

  it("falls back to the category default", () => {
    expect(restSecFor({ restSec: null, category: "COMPOUND_MAIN" }, S)).toBe(180);
    expect(restSecFor({ restSec: null, category: "COMPOUND_SECONDARY" }, S)).toBe(150);
    expect(restSecFor({ restSec: null, category: "ISOLATION" }, S)).toBe(90);
    expect(restSecFor({ restSec: null, category: "SMALL" }, S)).toBe(60);
  });

  it("rests like ISOLATION without a category", () => {
    expect(restSecFor({ restSec: null, category: null }, { ...S, restIsolationSec: 75 })).toBe(75);
  });
});

describe("loadStepFor", () => {
  it("uses the exercise override first", () => {
    expect(loadStepFor({ loadStep: 1.25, equipment: "BARBELL" }, S)).toBe(1.25);
  });

  it("falls back to the equipment default", () => {
    expect(loadStepFor({ loadStep: null, equipment: "BARBELL" }, S)).toBe(2.5);
    expect(loadStepFor({ loadStep: null, equipment: "DUMBBELL" }, S)).toBe(2);
    expect(loadStepFor({ loadStep: null, equipment: "MACHINE" }, S)).toBe(5);
    expect(loadStepFor({ loadStep: null, equipment: "CABLE" }, S)).toBe(2.5);
  });

  it("has no step for bodyweight or unknown equipment", () => {
    expect(loadStepFor({ loadStep: null, equipment: "BODYWEIGHT" }, S)).toBeNull();
    expect(loadStepFor({ loadStep: null, equipment: null }, S)).toBeNull();
  });
});

describe("session snapshot", () => {
  it("copies the routine slot", () => {
    expect(sessionParamsFromRoutine({ reps: "10", rir: 2, supersetGroup: "A" })).toEqual({
      repMin: 10,
      repMax: 12,
      targetRir: 2,
      supersetGroup: "A",
    });
  });

  it("keeps the RIR even when the reps text cannot be parsed", () => {
    expect(sessionParamsFromRoutine({ reps: "AMRAP", rir: 1, supersetGroup: null })).toEqual({
      repMin: null,
      repMax: null,
      targetRir: 1,
      supersetGroup: null,
    });
  });

  it("copies the exercise defaults for an added exercise, without superset", () => {
    expect(sessionParamsFromExercise({ repMin: 8, repMax: 10, targetRir: 2 })).toEqual({
      repMin: 8,
      repMax: 10,
      targetRir: 2,
      supersetGroup: null,
    });
    expect(sessionParamsFromExercise({ repMin: null, repMax: null, targetRir: null })).toEqual({
      repMin: null,
      repMax: null,
      targetRir: null,
      supersetGroup: null,
    });
  });

  it("does not copy the id of the exercise, which would become the id of the slot", () => {
    const row = { id: 40, repMin: 8, repMax: 10, targetRir: 2 };
    expect(sessionParamsFromExercise(row)).not.toHaveProperty("id");
  });
});
