import { beforeEach, describe, expect, it, vi } from "vitest";

// Return sessions (33) are lighter on purpose. The engine knows them by a mark
// that each loader takes from `returnSession`; these tests follow it from the
// stored rows to the suggestion.
const db = vi.hoisted(() => ({
  session: null as unknown,
  // Completed entries of the exercise, newest first.
  entries: [] as unknown[],
  slots: [] as unknown[],
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    fitnessSettings: { findUnique: async () => null },
    deloadWeek: { findMany: async () => [] },
    exercise: { findMany: async () => [] },
    routineExercise: { findMany: async () => db.slots },
    sessionExercise: { findMany: async () => db.entries, findFirst: async () => null },
    workoutSession: {
      findUnique: async () => db.session,
      findFirst: async () => null,
      findMany: async () => [],
    },
  },
}));

import { loadRoutineStatus } from "./routine-status";
import { loadSessionSummary } from "./session-summary";
import { loadSessionDto } from "./sessions";

const exercise = {
  slug: "prensa",
  name: "Prensa",
  muscles: { QUADS: 1 },
  equipment: "MACHINE",
  category: null,
  progressionSpeed: "NORMAL",
  loadStep: null,
  restSec: null,
  notes: null,
  repMin: 8,
  repMax: 12,
  targetRir: 2,
};

const setRows = (weightKg: number, reps: number[]) =>
  reps.map((r, i) => ({
    setNumber: i + 1,
    weightKg: { toNumber: () => weightKg },
    reps: r,
    completed: true,
    rir: null,
    restSecActual: null,
  }));

const entry = (returnSession: number | null, weightKg: number, reps: number[]) => ({
  exerciseId: 100,
  session: { date: new Date("2026-12-01T00:00:00Z"), returnSession },
  sets: setRows(weightKg, reps),
});

const session = (status: "IN_PROGRESS" | "COMPLETED", returnSession: number | null) => ({
  id: 1,
  name: "Legs A",
  date: new Date("2026-12-02T00:00:00Z"),
  startedAt: new Date("2026-12-02T12:00:00Z"),
  finishedAt: null,
  durationMin: null,
  status,
  returnSession,
  routineDayId: null,
  routineDay: null,
  entryChecked: [],
  exitChecked: [],
  cardioDone: false,
  walkDurationMin: null,
  restTimerEndsAt: null,
  readinessSleep: null,
  readinessEnergy: null,
  readinessPain: null,
  exercises: [
    {
      id: 10,
      exerciseId: 100,
      order: 1,
      repMin: 8,
      repMax: 12,
      targetRir: 2,
      isPR: false,
      bestWeight: null,
      bestReps: null,
      replacedFromExerciseId: null,
      exercise,
      sets: setRows(60, [10, 9, 8]),
    },
  ],
});

// Five sessions without any gain; `marks` holds the returnSession of each one.
const flat = (marks: (number | null)[]) => marks.map((mark) => entry(mark, 60, [10, 9, 8]));

beforeEach(() => {
  db.session = null;
  db.entries = [];
  db.slots = [];
});

describe("the return mark reaches the engine", () => {
  it("in the open session: the second return starts from the weight before the break", async () => {
    db.session = session("IN_PROGRESS", 2);
    db.entries = [entry(1, 30, [8, 8, 8]), entry(null, 40, [8, 8, 8])];
    const suggestion = (await loadSessionDto(1))?.exercises[0].suggestion;
    expect(suggestion?.reason).toBe("Retorno 2/3: 90 % de 40 kg → 35 kg, RIR 3.");
    expect(suggestion?.sets[0].weightKg).toBe(35);
  });

  it.each([
    ["not stalled with a return session among the last 5", [null, null, 3, null, null], "ADD_REP"],
    ["stalled with 5 normal sessions", [null, null, null, null, null], "STALLED"],
  ])("in the summary and the routine status: %s", async (_name, marks, status) => {
    db.session = session("COMPLETED", null);
    db.entries = flat(marks);
    db.slots = [{ exerciseId: 100, sets: 3, reps: "8–12", rir: 2, supersetGroup: null, exercise }];
    const result = await loadSessionSummary(1);
    expect(result?.kind === "ok" && result.summary.next[0].status).toBe(status);
    expect((await loadRoutineStatus())[0].suggestion.status).toBe(status);
  });
});
