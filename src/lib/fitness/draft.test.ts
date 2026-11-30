import { describe, expect, it } from "vitest";
import {
  addSet,
  currentSetIndex,
  stepReps,
  stepWeight,
  normalizeSearch,
  parseReps,
  parseWeight,
  removeLastSet,
  toPayload,
  toggleComplete,
  type DraftSet,
} from "./draft";

const empty: DraftSet = { weight: "", reps: "", completed: false };
const previous = [
  { setNumber: 1, weightKg: 60, reps: 8 },
  { setNumber: 2, weightKg: 62.5, reps: 6 },
];

describe("parsing", () => {
  it("reads decimal commas and rejects junk", () => {
    expect(parseWeight("62,5")).toBe(62.5);
    expect(parseWeight(" 0 ")).toBe(0);
    expect(parseWeight("")).toBeNull();
    expect(parseWeight("abc")).toBeNull();
    expect(parseWeight("-5")).toBeNull();
    expect(parseReps("8")).toBe(8);
    expect(parseReps("8.5")).toBeNull();
    expect(parseReps("")).toBeNull();
  });

  it("builds the API payload", () => {
    expect(toPayload({ weight: "60,5", reps: "8", completed: true })).toEqual({
      weightKg: 60.5,
      reps: 8,
      completed: true,
    });
    expect(toPayload(empty)).toEqual({ weightKg: null, reps: null, completed: false });
  });
});

describe("toggleComplete", () => {
  it("autocompletes empty inputs from the same set last time", () => {
    const { set, error } = toggleComplete(empty, 2, previous);
    expect(error).toBeNull();
    expect(set).toEqual({ weight: "62.5", reps: "6", completed: true });
  });

  it("keeps what was typed", () => {
    const { set } = toggleComplete({ weight: "65", reps: "", completed: false }, 1, previous);
    expect(set).toEqual({ weight: "65", reps: "8", completed: true });
  });

  it("asks for reps when there is no history", () => {
    const { set, error } = toggleComplete(empty, 1, []);
    expect(error).toBe("Escribe las repeticiones");
    expect(set.completed).toBe(false);
  });

  it("asks for the weight when only reps are known", () => {
    const { error } = toggleComplete({ weight: "", reps: "8", completed: false }, 1, []);
    expect(error).toBe("Escribe el peso (0 = peso corporal)");
  });

  it("accepts 0 kg as bodyweight", () => {
    const { set, error } = toggleComplete({ weight: "0", reps: "6", completed: false }, 1, []);
    expect(error).toBeNull();
    expect(set.completed).toBe(true);
  });

  it("un-completes without validating", () => {
    const { set, error } = toggleComplete({ weight: "", reps: "", completed: true }, 1, []);
    expect(error).toBeNull();
    expect(set.completed).toBe(false);
  });
});

describe("set list edits", () => {
  it("adds a set copying the last weight but not the reps", () => {
    const sets = addSet([{ weight: "60", reps: "8", completed: true }]);
    expect(sets).toHaveLength(2);
    expect(sets[1]).toEqual({ weight: "60", reps: "", completed: false });
  });

  it("never removes the last remaining set", () => {
    const one = [empty];
    expect(removeLastSet(one)).toHaveLength(1);
    expect(removeLastSet([empty, empty])).toHaveLength(1);
  });
});

describe("normalizeSearch", () => {
  it("ignores accents and case", () => {
    expect(normalizeSearch("  Extensión de TRÍCEPS ")).toBe("extension de triceps");
    expect(normalizeSearch("bíceps")).toBe("biceps");
  });
});

describe("steppers", () => {
  it("steps a typed weight by the load step, with two decimals", () => {
    expect(stepWeight("52.5", null, 2.5, 1)).toBe("55");
    expect(stepWeight("20", null, 1.25, 1)).toBe("21.25");
    expect(stepWeight("62,5", null, 2.5, -1)).toBe("60");
    expect(stepWeight("0.1", null, 0.2, 1)).toBe("0.3");
  });

  it("steps an empty weight from the placeholder, else from 0", () => {
    expect(stepWeight("", 60, 2.5, 1)).toBe("62.5");
    expect(stepWeight("  ", 60, 5, -1)).toBe("55");
    expect(stepWeight("", null, 5, 1)).toBe("5");
  });

  it("clamps the weight to 0..1000", () => {
    expect(stepWeight("1", null, 2.5, -1)).toBe("0");
    expect(stepWeight("999", null, 5, 1)).toBe("1000");
  });

  it("steps reps by one from the typed value or the placeholder", () => {
    expect(stepReps("8", null, 1)).toBe("9");
    expect(stepReps("", 10, -1)).toBe("9");
    expect(stepReps("", null, 1)).toBe("1");
    expect(stepReps("0", null, -1)).toBe("0");
    expect(stepReps("1000", null, 1)).toBe("1000");
  });

  it("picks the current set", () => {
    const done = { weight: "50", reps: "10", completed: true };
    const todo = { weight: "", reps: "", completed: false };
    expect(currentSetIndex([done, todo, todo], null)).toBe(1);
    expect(currentSetIndex([done, todo, todo], 2)).toBe(2);
    expect(currentSetIndex([done, todo], 0)).toBe(0);
    expect(currentSetIndex([done, done], null)).toBeNull();
    expect(currentSetIndex([done, todo], 7)).toBe(1);
  });
});
