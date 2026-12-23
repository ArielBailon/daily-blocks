import { beforeEach, describe, expect, it, vi } from "vitest";

// Return sessions (33) are lighter on purpose. The engine knows them by a mark
// that each loader takes from `returnSession`; these tests follow it from the
// stored rows to the suggestion.
const db = vi.hoisted(() => ({
  session: null as unknown,
  // Completed entries of every exercise, newest first.
  entries: [] as { exerciseId: number }[],
  slots: [] as unknown[],
  // Mondays of the deload weeks; the query answers once `weeksReady` resolves.
  weeks: [] as Date[],
  weeksReady: Promise.resolve(),
  // The other reads, in the order they start, and the filter of the last history read.
  reads: [] as string[],
  historyWhere: null as unknown,
}));

type ExerciseQuery = {
  where?: { id: { in: number[] } };
  select: { sessionExercises?: { where: unknown; take: number } };
};

vi.mock("@/lib/prisma", () => {
  const read = <T>(name: string, result: T) => {
    db.reads.push(name);
    return result;
  };
  return {
    prisma: {
      fitnessSettings: { findUnique: async () => read("settings", null) },
      deloadWeek: {
        findFirst: async () => null,
        findMany: async () => {
          await db.weeksReady;
          return db.weeks.map((startDate) => ({ startDate }));
        },
      },
      exercise: {
        // Without nested entries it is the catalog; with them, the newest one or
        // the history of each exercise. The rows come in another order than asked.
        findMany: async ({ where, select }: ExerciseQuery) => {
          const nested = select.sessionExercises;
          if (!where || !nested) return read("catalog", []);
          if (nested.take > 1) db.historyWhere = nested.where;
          return read(
            nested.take > 1 ? "history" : "previous",
            [...where.id.in].reverse().map((id) => ({
              id,
              sessionExercises: db.entries.filter((e) => e.exerciseId === id).slice(0, nested.take),
            }))
          );
        },
      },
      routineExercise: { findMany: async () => read("routine", db.slots) },
      sessionExercise: {
        findMany: async ({ where }: { where: unknown }) => {
          db.historyWhere = where;
          return read("history", db.entries);
        },
      },
      workoutSession: {
        findUnique: async () => db.session,
        findFirst: async () => read("elbow", null),
        findMany: async () => read("pace", []),
      },
    },
  };
});

import { loadProgressionStatus } from "./api-v1";
import { loadDeloadState } from "./deload-state";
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

const entry = (
  returnSession: number | null,
  weightKg: number,
  reps: number[],
  date = "2026-12-01",
  exerciseId = 100
) => ({
  exerciseId,
  session: { date: new Date(`${date}T00:00:00Z`), returnSession },
  sets: setRows(weightKg, reps),
});

const session = (
  status: "IN_PROGRESS" | "COMPLETED",
  returnSession: number | null,
  exerciseIds = [100]
) => ({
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
  exercises: exerciseIds.map((exerciseId, i) => ({
    id: 10 + i,
    exerciseId,
    order: i + 1,
    repMin: 8,
    repMax: 12,
    targetRir: 2,
    isPR: false,
    bestWeight: null,
    bestReps: null,
    replacedFromExerciseId: null,
    exercise,
    sets: setRows(60, [10, 9, 8]),
  })),
});

// Five sessions without any gain; `marks` holds the returnSession of each one.
const flat = (marks: (number | null)[]) => marks.map((mark) => entry(mark, 60, [10, 9, 8]));

beforeEach(() => {
  db.session = null;
  db.entries = [];
  db.slots = [];
  db.weeks = [];
  db.weeksReady = Promise.resolve();
  db.reads = [];
  db.historyWhere = null;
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

describe("deload weeks and the history", () => {
  const monday = new Date("2026-11-30T00:00:00Z");
  const holdWeeks = () => {
    let release = () => {};
    db.weeksReady = new Promise((resolve) => (release = resolve));
    return () => release();
  };

  it("the open session only makes the history wait for the weeks", async () => {
    db.session = session("IN_PROGRESS", null);
    const release = holdWeeks();
    const loading = loadSessionDto(1);
    await vi.waitFor(() =>
      expect([...db.reads].sort()).toEqual(["catalog", "elbow", "pace", "previous", "settings"])
    );
    release();
    await loading;
    expect(db.reads).toContain("history");
  });

  it("the summary reads the history without waiting for the weeks", async () => {
    db.session = session("COMPLETED", null);
    const release = holdWeeks();
    const loading = loadSessionSummary(1);
    await vi.waitFor(() => expect(db.reads).toContain("history"));
    release();
    await loading;
  });

  it("the open session leaves out the sessions of a deload week, Monday to Sunday", async () => {
    db.session = session("IN_PROGRESS", null);
    db.weeks = [monday];
    await loadSessionDto(1);
    expect(db.historyWhere).toMatchObject({
      session: { NOT: [{ date: { gte: monday, lte: new Date("2026-12-06T00:00:00Z") } }] },
    });
  });

  it("the summary sets the next target from before the deload week", async () => {
    db.session = session("COMPLETED", null);
    db.weeks = [monday];
    db.entries = [
      entry(null, 40, [8, 8, 8], "2026-12-01"),
      entry(null, 60, [10, 9, 8], "2026-11-24"),
      entry(null, 60, [9, 9, 8], "2026-11-17"),
    ];
    const result = await loadSessionSummary(1);
    expect(result?.kind === "ok" && result.summary.next[0].reason).toBe(
      "Suma una rep por serie con 60 kg (hasta 12)."
    );
  });
});

describe("one read for all the exercises", () => {
  it("gives each exercise its own previous sets and history", async () => {
    db.session = session("IN_PROGRESS", null, [100, 101, 102]);
    db.entries = [
      entry(null, 80, [8, 8, 8], "2026-12-01", 101),
      entry(null, 60, [10, 9], "2026-11-24", 100),
      entry(null, 75, [9, 9, 9], "2026-11-24", 101),
      entry(null, 55, [9, 9], "2026-11-17", 100),
    ];
    const exercises = (await loadSessionDto(1))?.exercises ?? [];
    expect(exercises.map((e) => e.exerciseId)).toEqual([100, 101, 102]);
    expect(exercises.map((e) => e.previous)).toEqual([
      [
        { setNumber: 1, weightKg: 60, reps: 10 },
        { setNumber: 2, weightKg: 60, reps: 9 },
      ],
      [1, 2, 3].map((setNumber) => ({ setNumber, weightKg: 80, reps: 8 })),
      [],
    ]);
    expect(exercises.map((e) => e.suggestion.reason)).toEqual([
      "Suma una rep por serie con 60 kg (hasta 12).",
      "Suma una rep por serie con 80 kg (hasta 12).",
      "Primera vez: elige un peso que te deje RIR 2.",
    ]);
  });

  it("does not read more when the session has more exercises", async () => {
    db.session = session("IN_PROGRESS", null, [100]);
    await loadSessionDto(1);
    const reads = db.reads.length;
    db.reads = [];
    db.session = session("IN_PROGRESS", null, [100, 101, 102]);
    await loadSessionDto(1);
    expect(db.reads).toHaveLength(reads);
  });
});

describe("the routine status in the deload state", () => {
  it("is loaded once for the progression status", async () => {
    await loadProgressionStatus();
    expect(db.reads.filter((name) => name === "routine")).toHaveLength(1);
  });

  it("is still loaded when the caller does not have it", async () => {
    await loadDeloadState("2026-12-02");
    expect(db.reads.filter((name) => name === "routine")).toHaveLength(1);
  });
});
