import { beforeEach, describe, expect, it, vi } from "vitest";

// A database with one session (id 1) and one slot (id 10) of exercise 100. It
// records the calls in order and whether the transaction was kept or undone.
const db = vi.hoisted(() => ({
  status: "IN_PROGRESS" as string | null,
  slotCompleted: false,
  failOn: null as string | null,
  calls: [] as string[],
  outcome: null as "committed" | "rolled back" | null,
  // The data of the last workoutSession.update.
  updated: null as unknown,
}));

vi.mock("@/lib/prisma", () => {
  const call = <T>(name: string, result: T) => {
    db.calls.push(name);
    if (db.failOn === name) throw new Error("connection lost");
    return result;
  };
  const session = () =>
    db.status && {
      status: db.status,
      startedAt: new Date(0),
      restTimerStartedAt: null,
      restTimerEndsAt: null,
      routineDay: { key: "push" },
      exercises: [],
    };
  type ById = { where: { id: number } };
  const tx = {
    $executeRaw: async (sql: TemplateStringsArray) => call(sql.join("?"), 1),
    workoutSession: {
      findUnique: async () => call("session.read", session()),
      update: async ({ data }: { data: unknown }) => {
        db.updated = data;
        return call("session.update", {});
      },
    },
    exercise: {
      findFirst: async ({ where }: ById) =>
        call("exercise.read", [100, 101].includes(where.id) ? { id: where.id } : null),
      update: async () => call("exercise.update", {}),
    },
    sessionExercise: {
      findMany: async () => call("slots.read", [{ exerciseId: 100 }]),
      findFirst: async ({ where }: ById) =>
        call(
          "slot.read",
          where.id === 10
            ? { id: 10, exerciseId: 100, replacedFromExerciseId: null, sets: [{ completed: db.slotCompleted }] }
            : null
        ),
    },
    setLog: {
      findMany: async () => call("sets.read", []),
      deleteMany: async () => call("sets.delete", {}),
      createMany: async () => call("sets.create", {}),
    },
  };
  return {
    prisma: {
      fitnessSettings: { findUnique: async () => null },
      $transaction: async (run: (client: typeof tx) => Promise<unknown>) => {
        try {
          const result = await run(tx);
          db.outcome = "committed";
          return result;
        } catch (error) {
          db.outcome = "rolled back";
          throw error;
        }
      },
    },
  };
});

import { applyRestOp, finishSession, updateDraft } from "./sessions";

const sets = [{ weightKg: 50, reps: 10, completed: true, rir: null }];
const note = { exerciseNotes: [{ exerciseId: 100, notes: "Asiento 4" }] };

beforeEach(() => {
  Object.assign(db, {
    status: "IN_PROGRESS",
    slotCompleted: false,
    failOn: null,
    calls: [],
    outcome: null,
    updated: null,
  });
});

describe("updateDraft", () => {
  it.each([
    ["sets of another session's exercise", { exercises: [{ id: 10, sets }, { id: 99, sets }] }],
    ["an unknown exercise to add", { addExercise: { exerciseId: 999 } }],
    ["a replacement by an unknown exercise", { replaceExercise: { id: 10, exerciseId: 999 } }],
    ["a replacement of a slot of another session", { replaceExercise: { id: 99, exerciseId: 101 } }],
  ])("undoes the note when the same request has %s", async (_name, change) => {
    expect(await updateDraft(1, { ...note, ...change })).toEqual({ ok: false, reason: "invalid" });
    expect(db.calls).toContain("exercise.update");
    expect(db.outcome).toBe("rolled back");
  });

  it("undoes the note when the replaced exercise already has sets done", async () => {
    db.slotCompleted = true;
    expect(await updateDraft(1, { ...note, replaceExercise: { id: 10, exerciseId: 101 } })).toEqual({
      ok: false,
      reason: "started",
    });
    expect(db.outcome).toBe("rolled back");
  });

  it("rejects an unknown or closed session", async () => {
    db.status = null;
    expect(await updateDraft(1, note)).toEqual({ ok: false, reason: "not-found" });
    db.status = "COMPLETED";
    expect(await updateDraft(1, note)).toEqual({ ok: false, reason: "closed" });
    expect(db.calls).not.toContain("exercise.update");
  });

  it("saves the Entrada and Salida checks as ids of the session type (47)", async () => {
    expect(await updateDraft(1, { warmupChecked: [1], cooldownChecked: [0, 2, 9] })).toEqual({ ok: true });
    expect(db.updated).toMatchObject({
      entryChecked: ["tijeras-brazos"],
      exitChecked: ["pectoral", "triceps-nuca"],
    });
  });

  it("keeps a valid update", async () => {
    expect(await updateDraft(1, { ...note, cardioDone: true, exercises: [{ id: 10, sets }] })).toEqual({ ok: true });
    expect(db.calls).toContain("sets.create");
    expect(db.outcome).toBe("committed");
  });

  it("does not turn a database error into a rejection", async () => {
    db.failOn = "sets.create";
    await expect(updateDraft(1, { exercises: [{ id: 10, sets }] })).rejects.toThrow("connection lost");
    expect(db.outcome).toBe("rolled back");
  });
});

describe("operations on one session", () => {
  it.each([
    ["updateDraft", () => updateDraft(1, note)],
    ["finishSession", () => finishSession(1)],
    ["applyRestOp", () => applyRestOp(1, () => "invalid")],
  ])("%s locks the row before reading the session", async (_name, run) => {
    await run();
    expect(db.calls[0]).toBe('SELECT 1 FROM "WorkoutSession" WHERE id = ? FOR UPDATE');
    expect(db.calls[1]).toBe("session.read");
  });
});
