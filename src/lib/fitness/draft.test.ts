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
  fromServer,
  toggleComplete,
  prefillSets,
  reprefillSets,
  setLastRir,
  showRirChips,
  withShownNote,
  type DraftSet,
} from "./draft";

const empty: DraftSet = { weight: "", reps: "", completed: false, rir: null };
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
    expect(toPayload({ weight: "60,5", reps: "8", completed: true, rir: null })).toEqual({
      weightKg: 60.5,
      reps: 8,
      completed: true,
      rir: null,
    });
    expect(toPayload(empty)).toEqual({ weightKg: null, reps: null, completed: false, rir: null });
  });
});

describe("toggleComplete", () => {
  it("autocompletes empty inputs from the same set last time", () => {
    const { set, error } = toggleComplete(empty, 2, previous);
    expect(error).toBeNull();
    expect(set).toEqual({ weight: "62.5", reps: "6", completed: true, rir: null });
  });

  it("keeps what was typed", () => {
    const { set } = toggleComplete({ weight: "65", reps: "", completed: false, rir: null }, 1, previous);
    expect(set).toEqual({ weight: "65", reps: "8", completed: true, rir: null });
  });

  it("asks for reps when there is no history", () => {
    const { set, error } = toggleComplete(empty, 1, []);
    expect(error).toBe("Escribe las repeticiones");
    expect(set.completed).toBe(false);
  });

  it("asks for the weight when only reps are known", () => {
    const { error } = toggleComplete({ weight: "", reps: "8", completed: false, rir: null }, 1, []);
    expect(error).toBe("Escribe el peso (0 = peso corporal)");
  });

  it("accepts 0 kg as bodyweight", () => {
    const { set, error } = toggleComplete({ weight: "0", reps: "6", completed: false, rir: null }, 1, []);
    expect(error).toBeNull();
    expect(set.completed).toBe(true);
  });

  it("un-completes without validating", () => {
    const { set, error } = toggleComplete({ weight: "", reps: "", completed: true, rir: null }, 1, []);
    expect(error).toBeNull();
    expect(set.completed).toBe(false);
  });
});

describe("set list edits", () => {
  it("adds a set copying the last weight but not the reps", () => {
    const sets = addSet([{ weight: "60", reps: "8", completed: true, rir: null }]);
    expect(sets).toHaveLength(2);
    expect(sets[1]).toEqual({ weight: "60", reps: "", completed: false, rir: null });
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
    const done = { weight: "50", reps: "10", completed: true, rir: null };
    const todo = { weight: "", reps: "", completed: false, rir: null };
    expect(currentSetIndex([done, todo, todo], null)).toBe(1);
    expect(currentSetIndex([done, todo, todo], 2)).toBe(2);
    expect(currentSetIndex([done, todo], 0)).toBe(0);
    expect(currentSetIndex([done, done], null)).toBeNull();
    expect(currentSetIndex([done, todo], 7)).toBe(1);
  });
});

describe("rir (32b)", () => {
  const done = (rir: number | null = null): DraftSet => ({ weight: "60", reps: "8", completed: true, rir });

  it("travels in the payload only while completed", () => {
    expect(toPayload(done(2)).rir).toBe(2);
    expect(toPayload({ ...done(2), completed: false }).rir).toBeNull();
  });

  it("reads rir from the server", () => {
    expect(fromServer({ weightKg: 60, reps: 8, completed: true, rir: 3 })).toEqual(done(3));
    expect(fromServer({ weightKg: null, reps: null, completed: false, rir: null }).rir).toBeNull();
  });

  it("is cleared on uncheck and null on a new set", () => {
    expect(toggleComplete(done(1), 1, []).set.rir).toBeNull();
    expect(addSet([done(2)])[1].rir).toBeNull();
  });

  it("shows the chips only when the last set is completed", () => {
    expect(showRirChips([done(), done()])).toBe(true);
    expect(showRirChips([done(), empty])).toBe(false);
    expect(showRirChips(addSet([done(), done()]))).toBe(false);
    const sets = [done(), done(1)];
    const unchecked = [sets[0], toggleComplete(sets[1], 2, []).set];
    expect(showRirChips(unchecked)).toBe(false);
    expect(showRirChips([])).toBe(false);
  });

  it("selects a chip on the last set and clears it on a second tap", () => {
    const sets = [done(), done()];
    const picked = setLastRir(sets, 2);
    expect(picked.map((s) => s.rir)).toEqual([null, 2]);
    expect(setLastRir(picked, 3)[1].rir).toBe(3);
    expect(setLastRir(picked, 2)[1].rir).toBeNull();
    expect(setLastRir([done(), empty], 1)).toEqual([done(), empty]);
  });
});

describe("prefillSets", () => {
  const sug = [
    { weightKg: 62.5, reps: 8 },
    { weightKg: 62.5, reps: 8 },
  ];

  it("fills sets with both inputs empty", () => {
    expect(prefillSets([empty, empty], sug).map((s) => [s.weight, s.reps])).toEqual([
      ["62.5", "8"],
      ["62.5", "8"],
    ]);
  });

  it("leaves typed, partly typed and completed sets alone", () => {
    const typed = { ...empty, weight: "70" };
    const repsOnly = { ...empty, reps: "5" };
    const completed = { weight: "", reps: "", completed: true, rir: null };
    expect(prefillSets([typed, repsOnly], sug)).toEqual([typed, repsOnly]);
    expect(prefillSets([completed], sug)).toEqual([completed]);
  });

  it("leaves the weight empty when the suggestion has none", () => {
    const [s] = prefillSets([empty], [{ weightKg: null, reps: 8 }]);
    expect([s.weight, s.reps]).toEqual(["", "8"]);
  });

  it("keeps extra draft sets empty when fewer sets are suggested", () => {
    const out = prefillSets([empty, empty, empty], sug);
    expect(out[2]).toEqual(empty);
  });
});

describe("withShownNote", () => {
  const card = { id: 2, exerciseId: 7, fixedNotes: "vieja" as string | null };

  it("takes the note of another card with the same exercise, also an empty one", () => {
    expect(withShownNote(card, [{ id: 1, exerciseId: 7, fixedNotes: "nueva" }]).fixedNotes).toBe("nueva");
    expect(withShownNote(card, [{ id: 1, exerciseId: 7, fixedNotes: null }]).fixedNotes).toBeNull();
  });

  it("keeps its own when no other card has the exercise", () => {
    const shown = [
      { id: 1, exerciseId: 8, fixedNotes: "otra" },
      { id: 2, exerciseId: 7, fixedNotes: "de esta tarjeta" },
    ];
    expect(withShownNote(card, shown)).toBe(card);
  });

  it("without another card, takes the note confirmed while it was awaited, also an empty one", () => {
    expect(withShownNote(card, [], new Map([[7, "nueva"]])).fixedNotes).toBe("nueva");
    expect(withShownNote(card, [], new Map([[7, null]])).fixedNotes).toBeNull();
    expect(withShownNote(card, [], new Map([[8, "otra"]]))).toBe(card);
  });

  it("takes the note on screen before the confirmed one", () => {
    const shown = [{ id: 1, exerciseId: 7, fixedNotes: "sin guardar" }];
    expect(withShownNote(card, shown, new Map([[7, "nueva"]])).fixedNotes).toBe("sin guardar");
  });
});

describe("reprefillSets", () => {
  const oldSug = [
    { weightKg: 62.5, reps: 8 },
    { weightKg: 62.5, reps: 8 },
    { weightKg: 62.5, reps: 8 },
  ];
  const newSug = [
    { weightKg: 52.5, reps: 8 },
    { weightKg: 52.5, reps: 8 },
    { weightKg: 52.5, reps: 8 },
  ];
  const pre = { weight: "62.5", reps: "8", completed: false, rir: null };

  it("untouched prefilled and empty sets take the new suggestion", () => {
    const out = reprefillSets([pre, empty, pre], oldSug, newSug);
    expect(out.map((s) => [s.weight, s.reps])).toEqual([
      ["52.5", "8"],
      ["52.5", "8"],
      ["52.5", "8"],
    ]);
  });

  it("edited and completed sets stay", () => {
    const edited = { ...pre, reps: "9" };
    const done = { ...pre, completed: true };
    expect(reprefillSets([edited, done, pre], oldSug, newSug).slice(0, 2)).toEqual([edited, done]);
  });

  it("sets beyond the new suggestion stay", () => {
    const out = reprefillSets([pre, pre, pre, pre], oldSug, newSug);
    expect(out[3]).toEqual(pre);
  });

  it("a null suggested weight leaves the weight empty", () => {
    const out = reprefillSets([pre], oldSug, [{ weightKg: null, reps: 10 }]);
    expect(out[0]).toEqual({ ...pre, weight: "", reps: "10" });
  });
});
