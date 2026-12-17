import { describe, expect, it } from "vitest";
import { inDeloadWeek } from "./deload";
import { nextReturnSession, suggestWithModifiers, type ModifierContext } from "./modifiers";
import { baseWeight, deloadWeight, suggestProgression, type HistorySession, type ProgressionParams } from "./progression";

const P = (over: Partial<ProgressionParams> = {}): ProgressionParams => ({
  repMin: 8,
  repMax: 12,
  targetRir: 2,
  loadStep: 2.5,
  speed: "NORMAL",
  plannedSets: 3,
  ...over,
});

const C = (over: Partial<ModifierContext> = {}): ModifierContext => ({
  deload: false,
  returnSession: null,
  readiness: null,
  elbowPain: null,
  ...over,
});

const sess = (weightKg: number, reps: number[], rir: number | null = null): HistorySession => ({
  sets: reps.map((r) => ({ weightKg, reps: r, rir })),
});
// Older neutral session (another weight, at the floor): the engine needs two
// sessions before it progresses, so single-session cases carry it.
const PREV = sess(1, [8]);

const weights = (s: { sets: { weightKg: number | null }[] }) => s.sets.map((x) => x.weightKg);
const reps = (s: { sets: { reps: number }[] }) => s.sets.map((x) => x.reps);

// Engine outcomes used below (NORMAL speed, range 8-12, RIR 2):
const ADD = [sess(60, [10, 9, 8], 2), PREV]; // ADD_REP
const UP = [sess(60, [12, 12, 12], 2), PREV]; // UP_WEIGHT -> 62.5
const DELOAD = [sess(60, [7, 6, 6]), sess(60, [7, 7, 6])]; // DELOAD_LOAD -> 52.5

describe("deloadWeight", () => {
  it("-10 % rounded down, at least one step, never below 0", () => {
    expect(deloadWeight(60, 2.5)).toBe(52.5);
    expect(deloadWeight(10, 5)).toBe(5);
    expect(deloadWeight(2.5, 5)).toBe(0);
  });
});

describe("suggestWithModifiers - normal and return", () => {
  it("no context: the engine's suggestion with mode NORMAL", () => {
    for (const h of [[], ADD, UP, DELOAD]) {
      const s = suggestWithModifiers(P(), h, C());
      expect(s).toEqual({ ...suggestProgression(P(), h), mode: "NORMAL", targetRir: 2 });
    }
  });

  it("return 1/2/3 at 85/90/100 % rounded down (60 kg, step 2.5)", () => {
    const got = ([1, 2, 3] as const).map((r) => suggestWithModifiers(P(), ADD, C({ returnSession: r })));
    expect(got.map((s) => s.sets[0].weightKg)).toEqual([50, 52.5, 60]);
    for (const s of got) {
      expect(s.status).toBe("HOLD");
      expect(s.mode).toBe("RETURN");
      expect(s.targetRir).toBe(3);
      expect(reps(s)).toEqual([8, 8, 8]);
    }
    expect(got[0].reason).toBe("Retorno 1/3: 85 % de 60 kg → 50 kg, RIR 3.");
    expect(weights(got[1])).toEqual([52.5, 52.5, 52.5]);
  });

  it("return at 47.5 kg with step 5 → 40 / 40 / 45", () => {
    const h = [sess(47.5, [10, 10, 10]), PREV];
    const got = ([1, 2, 3] as const).map((r) => suggestWithModifiers(P({ loadStep: 5 }), h, C({ returnSession: r })));
    expect(got.map((s) => s.sets[0].weightKg)).toEqual([40, 40, 45]);
  });

  it("return uses the highest working set of the newest session", () => {
    const h = [{ sets: [{ weightKg: 60, reps: 8, rir: null }, { weightKg: 55, reps: 10, rir: null }] }, sess(80, [8])];
    const s = suggestWithModifiers(P(), h, C({ returnSession: 1 }));
    expect(weights(s)).toEqual([50, 50, 50]);
  });

  it("return: null target stays null, null repMin repeats the last reps", () => {
    const s = suggestWithModifiers(P({ targetRir: null, repMin: null }), ADD, C({ returnSession: 1 }));
    expect(s.targetRir).toBeNull();
    expect(reps(s)).toEqual([10, 9, 8]);
    expect(s.reason).toBe("Retorno 1/3: 85 % de 60 kg → 50 kg.");
  });

  it("return with bodyweight keeps the weights and uses repMin", () => {
    const s = suggestWithModifiers(P({ loadStep: null }), [sess(0, [12, 10, 9]), PREV], C({ returnSession: 2 }));
    expect(s.status).toBe("HOLD");
    expect(weights(s)).toEqual([0, 0, 0]);
    expect(reps(s)).toEqual([8, 8, 8]);
    expect(s.reason).toBe("Retorno 2/3: mismo peso, RIR 3.");
  });

  it("return with no history: the normal first-time suggestion", () => {
    const s = suggestWithModifiers(P(), [], C({ returnSession: 1 }));
    expect(s).toEqual({ ...suggestProgression(P(), []), mode: "NORMAL", targetRir: 2 });
  });

  it("return keeps exactly plannedSets sets", () => {
    const s = suggestWithModifiers(P({ plannedSets: 5 }), ADD, C({ returnSession: 3 }));
    expect(s.sets).toHaveLength(5);
  });
});

describe("an exercise repeated in the same week (F-09)", () => {
  // Trains what is suggested and keeps it as the newest entry, like the loaders.
  const params = P({ loadStep: 5, speed: "SLOW" });
  const before = [sess(40, [10, 10, 10], 2), sess(40, [9, 9, 9], 2)];

  it("a deload week stays at -10 % and leaves progression where it was", () => {
    const weeks = [{ startDate: "2026-12-07" }];
    const entries = before.map((s, i) => ({ ...s, date: `2026-12-0${5 - i}` }));
    const history = () => entries.filter((e) => !inDeloadWeek(e.date, weeks));
    const got: (number | null)[] = [];
    for (const date of ["2026-12-07", "2026-12-08", "2026-12-11", "2026-12-12"]) {
      const s = suggestWithModifiers(params, history(), C({ deload: true }));
      got.push(s.sets[0].weightKg);
      entries.unshift({ ...sess(s.sets[0].weightKg!, reps(s), 4), date });
    }
    expect(got).toEqual([35, 35, 35, 35]);

    const after = suggestWithModifiers(params, history(), C());
    expect(after.status).toBe("ADD_REP");
    expect(weights(after)).toEqual([40, 40, 40]);
  });

  it("return applies 85/90/100 % to the weight before the break", () => {
    const history = [...before];
    const got = ([1, 2, 3] as const).map((r) => {
      const s = suggestWithModifiers(params, history, C({ returnSession: r }));
      history.unshift({ ...sess(s.sets[0].weightKg!, reps(s)), returning: true });
      return s;
    });
    expect(got.map((s) => s.sets[0].weightKg)).toEqual([30, 35, 40]);
    expect(got[1].reason).toBe("Retorno 2/3: 90 % de 40 kg → 35 kg, RIR 3.");
  });

  it("return uses the newest session when only return sessions are known", () => {
    const only = [{ ...sess(40, [8]), returning: true }];
    expect(suggestWithModifiers(params, only, C({ returnSession: 2 })).sets[0].weightKg).toBe(35);
  });

  it("progression after the return continues from the newest session", () => {
    const h = [{ ...sess(35, [8, 8, 8], 3), returning: true }, ...before];
    expect(baseWeight(h[0])).toBe(35);
    expect(suggestWithModifiers(params, h, C()).sets[0]).toEqual({ weightKg: 35, reps: 9 });
  });
});

describe("suggestWithModifiers - elbow rule", () => {
  const PR = P({ speed: "PROTECTED" });
  const PR_UP = [sess(60, [12, 12, 12], 2), sess(60, [12, 12, 12], 2)]; // UP_WEIGHT under PROTECTED
  const PR_ADD = [sess(60, [10, 9, 8], 2), PREV];

  it("elbow 0-3 or null: no change", () => {
    for (const elbowPain of [null, 0, 3]) {
      const s = suggestWithModifiers(PR, PR_UP, C({ elbowPain }));
      expect(s).toEqual({ ...suggestProgression(PR, PR_UP), mode: "NORMAL", targetRir: 2 });
    }
  });

  it("elbow 4-6: UP_WEIGHT and ADD_REP become HOLD repeating the last session", () => {
    expect(suggestProgression(PR, PR_UP).status).toBe("UP_WEIGHT");
    for (const [h, elbowPain] of [
      [PR_UP, 4],
      [PR_ADD, 6],
    ] as const) {
      const s = suggestWithModifiers(PR, [...h], C({ elbowPain }));
      expect(s.status).toBe("HOLD");
      expect(s.mode).toBe("PROTECTED");
      expect(s.targetRir).toBe(2);
      expect(s.sets).toEqual(suggestProgression(P({ repMin: null }), [...h]).sets);
    }
    expect(suggestWithModifiers(PR, PR_UP, C({ elbowPain: 5 })).reason).toBe("Codo 5/10: no subas hoy.");
  });

  it("elbow 4-6: DELOAD_LOAD and STALLED are kept", () => {
    const d = suggestWithModifiers(PR, DELOAD, C({ elbowPain: 5 }));
    expect(d).toEqual({ ...suggestProgression(PR, DELOAD), mode: "PROTECTED", targetRir: 2 });
    const stalled = [10, 10, 10, 10, 10].map(() => sess(60, [9, 9, 9], 2));
    expect(suggestProgression(PR, stalled).status).toBe("STALLED");
    expect(suggestWithModifiers(PR, stalled, C({ elbowPain: 6 })).status).toBe("STALLED");
  });

  it("elbow 7+: deload to 52.5 from 60 with repMin reps", () => {
    const s = suggestWithModifiers(PR, PR_ADD, C({ elbowPain: 8 }));
    expect(s.status).toBe("DELOAD_LOAD");
    expect(weights(s)).toEqual([52.5, 52.5, 52.5]);
    expect(reps(s)).toEqual([8, 8, 8]);
    expect(s.mode).toBe("PROTECTED");
    expect(s.targetRir).toBe(2);
    expect(s.reason).toBe("Codo 8/10: baja a 52.5 kg.");
  });

  it("elbow 7+ with bodyweight: HOLD repeating the last session", () => {
    const h = [sess(0, [10, 9, 8]), PREV];
    const s = suggestWithModifiers(P({ speed: "PROTECTED", loadStep: null }), h, C({ elbowPain: 8 }));
    expect(s.status).toBe("HOLD");
    expect(reps(s)).toEqual([10, 9, 8]);
    expect(s.reason).toBe("Codo 8/10: quita reps o usa una variante más fácil.");
  });

  it("the elbow rule is ignored for non-PROTECTED exercises", () => {
    const s = suggestWithModifiers(P(), UP, C({ elbowPain: 9 }));
    expect(s).toEqual({ ...suggestProgression(P(), UP), mode: "NORMAL", targetRir: 2 });
  });

  it("elbow with no history: no change", () => {
    expect(suggestWithModifiers(PR, [], C({ elbowPain: 8 })).mode).toBe("NORMAL");
  });
});

describe("suggestWithModifiers - readiness", () => {
  const R = (sleep: number, energy: number, pain: number) => C({ readiness: { sleep, energy, pain } });

  it("low on each value turns UP/ADD into HOLD with RIR + 1", () => {
    for (const ctx of [R(2, 4, 1), R(4, 2, 1), R(4, 4, 4)]) {
      const s = suggestWithModifiers(P(), UP, ctx);
      expect(s.status).toBe("HOLD");
      expect(weights(s)).toEqual([60, 60, 60]);
      expect(reps(s)).toEqual([12, 12, 12]);
      expect(s.mode).toBe("READINESS");
      expect(s.targetRir).toBe(3);
      expect(s.reason).toBe("Estado bajo: mantén y deja RIR 3.");
    }
  });

  it("pain 3 with good sleep and energy is not low", () => {
    const s = suggestWithModifiers(P(), UP, R(3, 3, 3));
    expect(s).toEqual({ ...suggestProgression(P(), UP), mode: "NORMAL", targetRir: 2 });
  });

  it("low keeps a non-progressing status and still raises RIR", () => {
    const s = suggestWithModifiers(P(), DELOAD, R(2, 3, 1));
    expect(s.status).toBe("DELOAD_LOAD");
    expect(s.sets).toEqual(suggestProgression(P(), DELOAD).sets);
    expect(s.targetRir).toBe(3);
    expect(s.reason).toMatch(/Estado bajo: deja RIR 3\.$/);
  });

  it("severe (any 1, or pain 5) deloads", () => {
    for (const ctx of [R(1, 4, 1), R(4, 1, 1), R(4, 4, 5)]) {
      const s = suggestWithModifiers(P(), [sess(60, [10, 10, 10]), PREV], ctx);
      expect(s.status).toBe("DELOAD_LOAD");
      expect(weights(s)).toEqual([52.5, 52.5, 52.5]);
      expect(reps(s)).toEqual([8, 8, 8]);
      expect(s.targetRir).toBe(3);
      expect(s.mode).toBe("READINESS");
    }
    const s = suggestWithModifiers(P(), [sess(60, [10, 10, 10]), PREV], R(1, 4, 1));
    expect(s.reason).toBe("Estado muy bajo: baja a 52.5 kg y deja RIR 3.");
  });

  it("severe with bodyweight: HOLD repeating the last session", () => {
    const s = suggestWithModifiers(P({ loadStep: null }), [sess(0, [10, 9, 8]), PREV], R(1, 3, 1));
    expect(s.status).toBe("HOLD");
    expect(reps(s)).toEqual([10, 9, 8]);
    expect(s.reason).toBe("Estado muy bajo: quita reps o usa una variante más fácil y deja RIR 3.");
  });

  it("no history: only targetRir changes", () => {
    const s = suggestWithModifiers(P(), [], R(1, 1, 5));
    expect(s.status).toBe("HOLD");
    expect(s.sets).toEqual(suggestProgression(P(), []).sets);
    expect(s.targetRir).toBe(3);
    expect(s.mode).toBe("READINESS");
    expect(s.reason).toBe("Primera vez: elige un peso que te deje RIR 3.");
  });

  it("null targetRir stays null", () => {
    const s = suggestWithModifiers(P({ targetRir: null }), UP, R(2, 3, 1));
    expect(s.targetRir).toBeNull();
    expect(s.reason).toBe("Estado bajo: mantén.");
  });
});

describe("suggestWithModifiers - precedence", () => {
  const PR = P({ speed: "PROTECTED" });

  it("return beats elbow 8 and severe readiness", () => {
    const s = suggestWithModifiers(PR, ADD, { deload: false, returnSession: 1, elbowPain: 8, readiness: { sleep: 1, energy: 1, pain: 5 } });
    expect(s.mode).toBe("RETURN");
    expect(weights(s)).toEqual([50, 50, 50]);
  });

  it("elbow 5 beats severe readiness (no RIR change)", () => {
    const h = [sess(60, [10, 9, 8], 2), PREV];
    const s = suggestWithModifiers(PR, h, C({ elbowPain: 5, readiness: { sleep: 1, energy: 3, pain: 1 } }));
    expect(s.mode).toBe("PROTECTED");
    expect(s.status).toBe("HOLD");
    expect(s.targetRir).toBe(2);
  });

  it("elbow 2 lets readiness apply", () => {
    const s = suggestWithModifiers(PR, [sess(60, [10, 9, 8], 2), PREV], C({ elbowPain: 2, readiness: { sleep: 1, energy: 3, pain: 1 } }));
    expect(s.mode).toBe("READINESS");
    expect(s.status).toBe("DELOAD_LOAD");
  });

  it("same inputs twice give equal outputs", () => {
    const ctx = C({ elbowPain: 8 });
    expect(suggestWithModifiers(PR, ADD, ctx)).toEqual(suggestWithModifiers(PR, ADD, ctx));
  });
});

describe("nextReturnSession", () => {
  const at = (date: string, returnSession: number | null = null) => ({ date, returnSession });
  const next = (last: { date: string; returnSession: number | null } | null, today = "2026-12-11") =>
    nextReturnSession({ today, last, afterDays: 10 });

  it("no completed session: no return", () => {
    expect(next(null)).toBeNull();
  });

  it("a gap of exactly N days starts a return; N - 1 does not", () => {
    expect(next(at("2026-12-01"))).toBe(1);
    expect(next(at("2026-12-02"))).toBeNull();
  });

  it("counts 1 -> 2 -> 3 -> normal without a break", () => {
    expect(next(at("2026-12-10", 1))).toBe(2);
    expect(next(at("2026-12-10", 2))).toBe(3);
    expect(next(at("2026-12-10", 3))).toBeNull();
  });

  it("a new break mid-return restarts at 1", () => {
    expect(next(at("2026-11-20", 2))).toBe(1);
  });

  it("crosses month boundaries by calendar day", () => {
    expect(nextReturnSession({ today: "2027-01-05", last: at("2026-12-26"), afterDays: 10 })).toBe(1);
    expect(nextReturnSession({ today: "2027-01-04", last: at("2026-12-26"), afterDays: 10 })).toBeNull();
  });
});

describe("suggestWithModifiers - deload week (34d)", () => {
  it("-10 % at repMin with mode DELOAD", () => {
    const s = suggestWithModifiers(P(), ADD, C({ deload: true }));
    expect(s.status).toBe("DELOAD_LOAD");
    expect(weights(s)).toEqual([52.5, 52.5, 52.5]);
    expect(reps(s)).toEqual([8, 8, 8]);
    expect(s.mode).toBe("DELOAD");
    expect(s.targetRir).toBe(2);
    expect(s.reason).toBe("Semana de descarga: baja a 52.5 kg, mitad de series.");
  });

  it("follows the session's (halved) set count", () => {
    expect(suggestWithModifiers(P({ plannedSets: 2 }), ADD, C({ deload: true })).sets).toHaveLength(2);
  });

  it("bodyweight: HOLD repeating the last session", () => {
    const s = suggestWithModifiers(P({ loadStep: null }), [sess(0, [10, 9, 8]), PREV], C({ deload: true }));
    expect(s.status).toBe("HOLD");
    expect(reps(s)).toEqual([10, 9, 8]);
    expect(s.reason).toBe("Semana de descarga: mitad de series.");
  });

  it("first time: the engine's suggestion with mode DELOAD", () => {
    const s = suggestWithModifiers(P(), [], C({ deload: true }));
    expect(s).toEqual({ ...suggestProgression(P(), []), mode: "DELOAD", targetRir: 2 });
  });

  it("beats return and elbow 8", () => {
    const s = suggestWithModifiers(P({ speed: "PROTECTED" }), ADD, C({ deload: true, returnSession: 1, elbowPain: 8 }));
    expect(s.mode).toBe("DELOAD");
    expect(s.targetRir).toBe(2);
  });
});
