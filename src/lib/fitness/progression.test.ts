import { describe, expect, it } from "vitest";
import { progressionInputs, suggestProgression, type HistorySession, type ProgressionParams } from "./progression";

const P = (over: Partial<ProgressionParams> = {}): ProgressionParams => ({
  repMin: 8,
  repMax: 12,
  targetRir: 2,
  loadStep: 2.5,
  speed: "NORMAL",
  plannedSets: 3,
  ...over,
});

// sess(60, [10, 9, 8]) -> three sets at 60 kg; rir applies to every set.
const sess = (weightKg: number, reps: number[], rir: number | null = null): HistorySession => ({
  sets: reps.map((r) => ({ weightKg, reps: r, rir })),
});

// The engine needs two sessions before it progresses: `one(L)` puts an older,
// neutral session behind L (another weight, at the floor) so the rules under
// test only read L.
const one = (L: HistorySession): HistorySession[] => [L, sess(1, [8])];

const weights = (s: { sets: { weightKg: number | null }[] }) => s.sets.map((x) => x.weightKg);
const reps = (s: { sets: { reps: number }[] }) => s.sets.map((x) => x.reps);

describe("suggestProgression - core rules", () => {
  it("no history: HOLD with no weight and repMin reps", () => {
    const s = suggestProgression(P(), []);
    expect(s.status).toBe("HOLD");
    expect(s.sets).toEqual([
      { weightKg: null, reps: 8 },
      { weightKg: null, reps: 8 },
      { weightKg: null, reps: 8 },
    ]);
    expect(s.reason).toBe("Primera vez: elige un peso que te deje RIR 2.");
  });

  it("one session only: HOLD repeating it, whatever it shows", () => {
    for (const L of [sess(60, [12, 12, 12]), sess(60, [10, 9, 8]), sess(60, [7, 6, 6])]) {
      const s = suggestProgression(P({ speed: "FAST" }), [L]);
      expect(s.status).toBe("HOLD");
      expect(s.sets).toEqual(L.sets.map((x) => ({ weightKg: 60, reps: x.reps })));
      expect(s.reason).toBe("Primera sesión registrada: repite 60 kg; la progresión empieza con 2 sesiones.");
    }
    const bw = suggestProgression(P({ loadStep: null }), [sess(0, [12, 12, 12])]);
    expect(bw.status).toBe("HOLD");
    expect(bw.reason).toBe("Primera sesión registrada: repite PC; la progresión empieza con 2 sesiones.");
  });

  it("ignores sessions without working sets", () => {
    const s = suggestProgression(P(), [{ sets: [{ weightKg: 60, reps: 0, rir: null }] }]);
    expect(s.reason).toMatch(/^Primera vez/);
  });

  it("no range: HOLD repeating the last session", () => {
    const s = suggestProgression(P({ repMin: null }), one(sess(60, [10, 9, 8])));
    expect(s.status).toBe("HOLD");
    expect(weights(s)).toEqual([60, 60, 60]);
    expect(reps(s)).toEqual([10, 9, 8]);
    expect(s.reason).toBe("Sin rango de reps definido: repite la última sesión.");
  });

  it("ADD_REP: one more rep per set, capped at repMax", () => {
    const s = suggestProgression(P(), one(sess(60, [10, 9, 8])));
    expect(s.status).toBe("ADD_REP");
    expect(reps(s)).toEqual([11, 10, 9]);
    expect(weights(s)).toEqual([60, 60, 60]);

    const capped = suggestProgression(P(), one(sess(60, [12, 11, 10])));
    expect(reps(capped)).toEqual([12, 12, 11]);
  });

  it("UP_WEIGHT at the top with RIR unknown", () => {
    const s = suggestProgression(P(), one(sess(60, [12, 12, 12])));
    expect(s.status).toBe("UP_WEIGHT");
    expect(weights(s)).toEqual([62.5, 62.5, 62.5]);
    expect(reps(s)).toEqual([8, 8, 8]);
  });

  it("UP_WEIGHT at the top with RIR at or above target", () => {
    expect(suggestProgression(P(), one(sess(60, [12, 12, 12], 2))).status).toBe("UP_WEIGHT");
    expect(suggestProgression(P(), one(sess(60, [12, 12, 12], 3))).status).toBe("UP_WEIGHT");
  });

  it("targetRir null makes RIR unknown, never a failure", () => {
    expect(suggestProgression(P({ targetRir: null }), one(sess(60, [12, 12, 12], 0))).status).toBe("UP_WEIGHT");
  });

  it("no UP when the last RIR is below target", () => {
    const s = suggestProgression(P(), one(sess(60, [12, 12, 12], 1)));
    expect(s.status).toBe("HOLD");
    expect(weights(s)).toEqual([60, 60, 60]);
  });

  it("HOLD the first time a set falls below repMin", () => {
    const s = suggestProgression(P(), [sess(60, [9, 8, 7]), sess(57.5, [12, 12, 12])]);
    expect(s.status).toBe("HOLD");
    expect(reps(s)).toEqual([9, 8, 7]);
    expect(s.reason).toContain("8 reps");
  });

  it("DELOAD after two sessions below at the same weight", () => {
    const s = suggestProgression(P(), [sess(60, [9, 8, 7]), sess(60, [8, 7, 7])]);
    expect(s.status).toBe("DELOAD_LOAD");
    expect(weights(s)).toEqual([52.5, 52.5, 52.5]);
    expect(reps(s)).toEqual([8, 8, 8]);

    const small = suggestProgression(P({ loadStep: 5 }), [sess(20, [7, 6]), sess(20, [7, 7])]);
    expect(weights(small)).toEqual([15, 15, 15]);
  });

  it("deload is at least one step below and never below 0", () => {
    const s = suggestProgression(P({ loadStep: 5 }), [sess(5, [6]), sess(5, [6])]);
    expect(weights(s)).toEqual([0, 0, 0]);
  });

  it("no DELOAD when the weight changed between sessions", () => {
    const s = suggestProgression(P(), [sess(62.5, [7, 7, 6]), sess(60, [7, 7, 7])]);
    expect(s.status).toBe("HOLD");
  });

  it("mixed weights use the highest as base", () => {
    const L: HistorySession = {
      sets: [
        { weightKg: 60, reps: 12, rir: null },
        { weightKg: 57.5, reps: 12, rir: null },
      ],
    };
    const s = suggestProgression(P({ plannedSets: 2 }), one(L));
    expect(weights(s)).toEqual([62.5, 62.5]);

    const add = suggestProgression(
      P({ plannedSets: 2 }),
      one({ sets: [{ weightKg: 57.5, reps: 9, rir: null }, { weightKg: 60, reps: 8, rir: null }] }),
    );
    expect(add.status).toBe("ADD_REP");
    expect(weights(add)).toEqual([60, 60]);
  });

  it("plannedSets longer than L copies the last set; shorter truncates", () => {
    const longer = suggestProgression(P({ plannedSets: 5 }), one(sess(60, [10, 9])));
    expect(reps(longer)).toEqual([11, 10, 10, 10, 10]);
    const shorter = suggestProgression(P({ plannedSets: 2 }), one(sess(60, [10, 9, 8, 8])));
    expect(reps(shorter)).toEqual([11, 10]);
  });

  it("bodyweight at the top: HOLD asking for added load", () => {
    const s = suggestProgression(P({ loadStep: null }), one(sess(0, [12, 12, 12])));
    expect(s.status).toBe("HOLD");
    expect(weights(s)).toEqual([0, 0, 0]);
    expect(s.reason).toBe("En el tope del rango (12 reps): añade lastre.");
  });

  it("bodyweight below twice: HOLD instead of deload", () => {
    const s = suggestProgression(P({ loadStep: null }), [sess(0, [7, 6]), sess(0, [7, 7])]);
    expect(s.status).toBe("HOLD");
    expect(s.reason).toContain("variante más fácil");
  });

  it("only the 5 newest sessions count", () => {
    // Six sessions; the sixth would be the stall reference if it were used.
    const h = [
      sess(60, [10, 9, 9]),
      sess(60, [10, 9, 8]),
      sess(60, [10, 9, 8]),
      sess(60, [10, 9, 8]),
      sess(50, [8, 8, 8]),
      sess(80, [12, 12, 12]),
    ];
    expect(suggestProgression(P(), h).status).toBe("ADD_REP");
  });
});

describe("suggestProgression - modifiers and STALLED", () => {
  it("FAST adds two steps", () => {
    const s = suggestProgression(P({ speed: "FAST" }), one(sess(60, [12, 12, 12])));
    expect(weights(s)).toEqual([65, 65, 65]);
  });

  for (const speed of ["SLOW", "PROTECTED"] as const) {
    it(`${speed} needs two sessions at the top at the same weight`, () => {
      const one = suggestProgression(P({ speed }), [sess(60, [12, 12, 12]), sess(60, [11, 10, 10])]);
      expect(one.status).toBe("HOLD");
      expect(one.reason).toBe("Una sesión más en el tope del rango (12 reps con 60 kg) antes de subir.");

      const diffWeight = suggestProgression(P({ speed }), [sess(60, [12, 12, 12]), sess(57.5, [12, 12, 12])]);
      expect(diffWeight.status).toBe("HOLD");

      const two = suggestProgression(P({ speed }), [sess(60, [12, 12, 12]), sess(60, [12, 12, 12])]);
      expect(two.status).toBe("UP_WEIGHT");
      expect(weights(two)).toEqual([62.5, 62.5, 62.5]);
    });
  }

  it("PROTECTED with last RIR below target holds even at the top", () => {
    const h = [sess(60, [12, 12, 12], 1), sess(60, [12, 12, 12], 1)];
    const s = suggestProgression(P({ speed: "PROTECTED" }), h);
    expect(s.status).toBe("HOLD");
    expect(s.reason).toContain("RIR 1");
    expect(s.reason).toContain("2");
  });

  const flat = [
    sess(60, [10, 9, 8]),
    sess(60, [10, 9, 8]),
    sess(60, [10, 9, 8]),
    sess(60, [10, 9, 8]),
    sess(60, [10, 9, 8]),
  ];

  it("STALLED with 5 sessions and no e1RM gain", () => {
    const s = suggestProgression(P(), flat);
    expect(s.status).toBe("STALLED");
    expect(reps(s)).toEqual([10, 9, 8]);
    expect(weights(s)).toEqual([60, 60, 60]);
    expect(s.reason).toBe("Estancado: el e1RM no supera 80 kg en 5 sesiones.");
  });

  it("not STALLED with only 4 sessions", () => {
    expect(suggestProgression(P(), flat.slice(0, 4)).status).toBe("ADD_REP");
  });

  it("not STALLED when the 4 newest improve", () => {
    const h = [sess(60, [11, 9, 8]), ...flat.slice(1)];
    expect(suggestProgression(P(), h).status).toBe("ADD_REP");
  });

  // F-21: return sessions (33) are deliberately lighter, so the stall check
  // waits until none of the last 5 sessions is a return session.
  const ret = (s: HistorySession): HistorySession => ({ ...s, returning: true });

  it("not STALLED while a return session is among the last 5", () => {
    const h = [
      sess(100, [10, 10, 10]),
      ret(sess(100, [10, 10, 10])),
      ret(sess(90, [10, 10, 10])),
      ret(sess(85, [10, 10, 10])),
      sess(100, [10, 10, 10]),
    ];
    expect(suggestProgression(P(), h).status).toBe("ADD_REP");
    expect(suggestProgression(P(), [...flat.slice(0, 4), ret(flat[4])]).status).toBe("ADD_REP");
  });

  it("STALLED again once the last 5 sessions are normal", () => {
    expect(suggestProgression(P(), [...flat, ret(sess(60, [10, 9, 8]))]).status).toBe("STALLED");
  });

  it("not STALLED for bodyweight", () => {
    const bw = Array.from({ length: 5 }, () => sess(0, [10, 9, 8]));
    expect(suggestProgression(P({ loadStep: null }), bw).status).toBe("ADD_REP");
  });

  it("rounds the new weight to the step", () => {
    const s = suggestProgression(P({ loadStep: 5 }), one(sess(47.5, [12, 12, 12])));
    expect(weights(s)).toEqual([55, 55, 55]);
    expect(s.reason).toBe("Tope del rango con 47.5 kg: sube a 55 kg y vuelve a 8 reps.");
  });

  it("no floating-point residue", () => {
    const s = suggestProgression(P({ loadStep: 0.1 }), one(sess(0.3, [12])));
    expect(weights(s)).toEqual([0.4, 0.4, 0.4]);
  });

  it("is deterministic", () => {
    const h = [sess(60, [12, 12, 12], 2), sess(60, [11, 11, 10], 2)];
    expect(suggestProgression(P(), h)).toEqual(suggestProgression(P(), h));
  });

  it("reasons carry the numbers", () => {
    expect(suggestProgression(P(), one(sess(60, [10, 9, 8]))).reason).toBe(
      "Suma una rep por serie con 60 kg (hasta 12).",
    );
    expect(suggestProgression(P(), [sess(60, [9, 8, 7]), sess(60, [8, 7, 7])]).reason).toBe(
      "Dos sesiones por debajo de 8 reps con 60 kg: baja a 52.5 kg y vuelve a 8 reps.",
    );
  });
});

describe("progressionInputs", () => {
  const exercise = { repMin: 6, repMax: 10, targetRir: 1, progressionSpeed: "SLOW" as const };

  it("maps rows to engine inputs", () => {
    const out = progressionInputs({
      session: { repMin: 8, repMax: 12, targetRir: 2 },
      exercise,
      loadStep: 2.5,
      plannedSets: 4,
      history: [
        {
          sets: [
            { weightKg: null, reps: 10, completed: true, rir: 2 },
            { weightKg: 60, reps: 0, completed: true, rir: null },
            { weightKg: 60, reps: 9, completed: false, rir: null },
            { weightKg: 60, reps: null, completed: true, rir: null },
            { weightKg: 60, reps: 8, completed: true, rir: null },
          ],
        },
      ],
    });
    expect(out.params).toEqual({
      repMin: 8,
      repMax: 12,
      targetRir: 2,
      loadStep: 2.5,
      speed: "SLOW",
      plannedSets: 4,
    });
    expect(out.history).toEqual([
      {
        sets: [
          { weightKg: 0, reps: 10, rir: 2 },
          { weightKg: 60, reps: 8, rir: null },
        ],
      },
    ]);
  });

  it("keeps the return mark, only on the sessions that have it", () => {
    const sets = [{ weightKg: 60, reps: 8, completed: true, rir: null }];
    const out = progressionInputs({
      session: exercise,
      exercise,
      loadStep: 2.5,
      plannedSets: 1,
      history: [{ returning: true, sets }, { returning: false, sets }, { sets }],
    });
    expect(out.history.map((h) => h.returning)).toEqual([true, undefined, undefined]);
  });

  it("falls back per field to the exercise defaults", () => {
    const out = progressionInputs({
      session: { repMin: null, repMax: 15, targetRir: null },
      exercise,
      loadStep: null,
      plannedSets: 3,
      history: [],
    });
    expect([out.params.repMin, out.params.repMax, out.params.targetRir]).toEqual([6, 15, 1]);
    expect(out.params.plannedSets).toBe(3);
  });
});
