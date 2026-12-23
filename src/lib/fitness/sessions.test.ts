import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// A database with one session (id 1) and one slot (id 10) of exercise 100. It
// records the calls in order and whether the transaction was kept or undone.
const db = vi.hoisted(() => ({
  status: "IN_PROGRESS" as string | null,
  routineDayKey: "push" as string | null,
  entryChecked: [] as string[],
  exitChecked: [] as string[],
  slotCompleted: false,
  failOn: null as string | null,
  calls: [] as string[],
  outcome: null as "committed" | "rolled back" | null,
  // The data of the last workoutSession.update.
  updated: null as unknown,
  // The newest completed session, and the data of the last workoutSession.create.
  lastDone: null as { date: Date; returnSession: number | null } | null,
  created: null as unknown,
  // The data of the last sessionExercise.create.
  createdSlot: null as unknown,
}));

vi.mock("@/lib/prisma", () => {
  const call = <T>(name: string, result: T) => {
    db.calls.push(name);
    if (db.failOn === name) throw new Error("connection lost");
    return result;
  };
  const session = () =>
    db.status && {
      id: 1,
      status: db.status,
      entryChecked: db.entryChecked,
      exitChecked: db.exitChecked,
      startedAt: new Date(0),
      restTimerStartedAt: null,
      restTimerEndsAt: null,
      routineDay: db.routineDayKey === null ? null : { key: db.routineDayKey },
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
      aggregate: async () => call("slots.order", { _max: { order: 1 } }),
      create: async ({ data }: { data: unknown }) => {
        db.createdSlot = data;
        return call("slot.create", {});
      },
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
      routineDay: { findUnique: async () => ({ id: 1, label: "Push", exercises: [] }) },
      deloadWeek: { findFirst: async () => null },
      workoutSession: {
        findUnique: async () => call("session.read", session()),
        // createSession asks for the open session, the newest completed one and the newest walk.
        findFirst: async ({ where }: { where: { status: string; cardioDone?: boolean } }) =>
          where.status === "COMPLETED" && !where.cardioDone ? db.lastDone : null,
        create: async ({ data }: { data: unknown }) => {
          db.created = data;
          return { id: 2 };
        },
      },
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

import { applyRestOp, createSession, finishSession, loadChecklist, setChecklistItem, updateDraft } from "./sessions";

const sets = [{ weightKg: 50, reps: 10, completed: true, rir: null }];
const note = { exerciseNotes: [{ exerciseId: 100, notes: "Asiento 4" }] };

beforeEach(() => {
  Object.assign(db, {
    status: "IN_PROGRESS",
    routineDayKey: "push",
    entryChecked: [],
    exitChecked: [],
    slotCompleted: false,
    failOn: null,
    calls: [],
    outcome: null,
    updated: null,
    lastDone: null,
    created: null,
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

  it.each([false, true])("accepts a replacement that is already done and writes nothing (sets done: %s)", async (done) => {
    db.slotCompleted = done;
    expect(await updateDraft(1, { replaceExercise: { id: 10, exerciseId: 100 } })).toEqual({ ok: true });
    expect(db.calls.filter((c) => /\.(create|update|delete)$/.test(c))).toEqual([]);
    expect(db.outcome).toBe("committed");
  });

  it("rejects an unknown or closed session", async () => {
    db.status = null;
    expect(await updateDraft(1, note)).toEqual({ ok: false, reason: "not-found" });
    db.status = "COMPLETED";
    expect(await updateDraft(1, note)).toEqual({ ok: false, reason: "closed" });
    expect(db.calls).not.toContain("exercise.update");
  });

  it("keeps a valid update", async () => {
    expect(await updateDraft(1, { ...note, cardioDone: true, exercises: [{ id: 10, sets }] })).toEqual({ ok: true });
    expect(db.calls).toContain("sets.create");
    expect(db.outcome).toBe("committed");
  });

  it("lets the database give an added exercise its slot id", async () => {
    expect(await updateDraft(1, { addExercise: { exerciseId: 101 } })).toEqual({ ok: true });
    expect(db.createdSlot).toMatchObject({ sessionId: 1, exerciseId: 101, order: 2 });
    expect(db.createdSlot).not.toHaveProperty("id");
  });

  it("does not turn a database error into a rejection", async () => {
    db.failOn = "sets.create";
    await expect(updateDraft(1, { exercises: [{ id: 10, sets }] })).rejects.toThrow("connection lost");
    expect(db.outcome).toBe("rolled back");
  });
});

describe("saving the return mark (33)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date("2026-12-11T17:00:00Z"), toFake: ["Date"] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    ["1 after a 10-day break", "2026-12-01", null, 1],
    ["2 the day after return session 1", "2026-12-10", 1, 2],
    ["null without a break", "2026-12-10", null, null],
  ])("createSession stores %s", async (_name, date, returnSession, stored) => {
    db.lastDone = { date: new Date(`${date}T00:00:00Z`), returnSession };
    expect(await createSession("push")).toEqual({ ok: true, id: 2 });
    expect(db.created).toMatchObject({ returnSession: stored });
  });

  it("updateDraft stores the manual return and its removal", async () => {
    expect(await updateDraft(1, { returnSession: 1 })).toEqual({ ok: true });
    expect(db.updated).toEqual({ returnSession: 1 });
    expect(await updateDraft(1, { returnSession: null })).toEqual({ ok: true });
    expect(db.updated).toEqual({ returnSession: null });
  });

  it("updateDraft leaves the mark alone when the request does not bring it", async () => {
    await updateDraft(1, { cardioDone: true });
    expect(db.updated).toEqual({ cardioDone: true });
  });
});

describe("operations on one session", () => {
  it.each([
    ["updateDraft", () => updateDraft(1, note)],
    ["finishSession", () => finishSession(1)],
    ["applyRestOp", () => applyRestOp(1, () => "invalid")],
    ["setChecklistItem", () => setChecklistItem(1, { list: "entrada", itemId: "tijeras-brazos", checked: true })],
  ])("%s locks the row before reading the session", async (_name, run) => {
    await run();
    expect(db.calls[0]).toBe('SELECT 1 FROM "WorkoutSession" WHERE id = ? FOR UPDATE');
    expect(db.calls[1]).toBe("session.read");
  });
});

describe("gym checklist (47b)", () => {
  const checkedIds = (items: { id: string; checked: boolean }[]) =>
    items.filter((item) => item.checked).map((item) => item.id);
  const mark = (itemId: string, checked = true, list: "entrada" | "salida" = "entrada") =>
    setChecklistItem(1, { list, itemId, checked });

  it("loads the lists of the session type with what is checked", async () => {
    db.entryChecked = ["tijeras-brazos", "hombro"];
    const checklist = await loadChecklist(1);
    expect(checklist).toMatchObject({ sessionId: 1, routineDayKey: "push" });
    expect(checklist?.entrada.map((item) => item.id)).toEqual([
      "munecas-codos-antebrazos",
      "tijeras-brazos",
      "rotacion-interna",
      "rotacion-externa-90",
    ]);
    expect(checklist?.entrada[1]).toEqual({
      id: "tijeras-brazos",
      title: "Tijeras de brazos",
      description: "2×10.",
      checked: true,
    });
    expect(checkedIds(checklist!.entrada)).toEqual(["tijeras-brazos"]);
    expect(checklist?.salida).toHaveLength(3);
    expect(checkedIds(checklist!.salida)).toEqual([]);
  });

  it("gives empty lists for a session without a routine day, and null without a session", async () => {
    db.routineDayKey = null;
    expect(await loadChecklist(1)).toEqual({ sessionId: 1, routineDayKey: null, entrada: [], salida: [] });
    db.status = null;
    expect(await loadChecklist(1)).toBeNull();
  });

  it("checks an item and stores the ids in list order", async () => {
    db.entryChecked = ["rotacion-interna"];
    const result = await mark("tijeras-brazos");
    expect(db.updated).toEqual({ entryChecked: ["tijeras-brazos", "rotacion-interna"] });
    expect(result.ok && checkedIds(result.checklist.entrada)).toEqual(["tijeras-brazos", "rotacion-interna"]);
    expect(db.outcome).toBe("committed");
  });

  it("unchecks an item and drops ids no longer in the list", async () => {
    db.entryChecked = ["hombro", "tijeras-brazos", "rotacion-interna"];
    await mark("tijeras-brazos", false);
    expect(db.updated).toEqual({ entryChecked: ["rotacion-interna"] });
  });

  it("changes nothing when the item already has that state", async () => {
    db.entryChecked = ["tijeras-brazos"];
    await mark("tijeras-brazos");
    expect(db.updated).toEqual({ entryChecked: ["tijeras-brazos"] });
    db.entryChecked = [];
    await mark("rotacion-interna", false);
    expect(db.updated).toEqual({ entryChecked: [] });
  });

  it("writes the Salida list only", async () => {
    db.entryChecked = ["tijeras-brazos"];
    const result = await mark("pectoral", true, "salida");
    expect(db.updated).toEqual({ exitChecked: ["pectoral"] });
    expect(result.ok && checkedIds(result.checklist.entrada)).toEqual(["tijeras-brazos"]);
  });

  it.each([
    ["an item of the other list", "pectoral"],
    ["an unknown item", "hombro"],
  ])("rejects %s without writing", async (_name, itemId) => {
    expect(await mark(itemId)).toEqual({ ok: false, reason: "invalid" });
    expect(db.calls).not.toContain("session.update");
  });

  it("rejects any item of a session without a routine day", async () => {
    db.routineDayKey = null;
    expect(await mark("munecas-codos-antebrazos")).toEqual({ ok: false, reason: "invalid" });
  });

  it("rejects a closed or unknown session without writing", async () => {
    db.status = "COMPLETED";
    expect(await mark("tijeras-brazos")).toEqual({ ok: false, reason: "closed" });
    db.status = null;
    expect(await mark("tijeras-brazos")).toEqual({ ok: false, reason: "not-found" });
    expect(db.calls).not.toContain("session.update");
  });
});
