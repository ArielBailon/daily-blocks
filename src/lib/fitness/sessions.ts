import { Prisma } from "@/generated/prisma/client";
import { parseDateKey, toDateKey } from "@/lib/date";
import { prisma } from "@/lib/prisma";
import type { z } from "zod";
import type { checklistItemInput, sessionUpdateInput } from "@/lib/validation/fitness";
import { loadStepFor, restSecFor, sessionParamsFromExercise, sessionParamsFromRoutine } from "./params";
import type { RestError, RestPlan, RestState, RestTimerDto } from "./rest-timer";
import { getFitnessSettings } from "./settings";
import { progressionInputs } from "./progression";
import { nextReturnSession, suggestWithModifiers, type ModifiedSuggestion, type Readiness } from "./modifiers";
import { detectPR, type LoggedSet } from "./records";
import { nextReplacedFrom, substituteCandidates } from "./substitutes";
import { historyPace } from "./finish-time";
import { inDeloadWeek } from "./deload";
import { deloadWeekFor } from "./deload-state";
import type { MuscleKey, MuscleMap } from "./seed-data";
import { addDays, localDateKey } from "./week";
import { WALK_SELECT, walkColumns, walkOf, type Walk } from "./walk";
import { acceptClientTime } from "./client-time";
import { checkedIndices, checklistFor, type ChecklistItem } from "./gym-checklist";

const EXTRA_EXERCISE_TARGET = "3 series · RIR 1–2";
const EXTRA_EXERCISE_SETS = 3;
// The database is remote, so the default 5 s interactive transaction limit is tight.
const TX_OPTIONS = { timeout: 15_000 };
// Finishing or discarding ends any rest; the caller cancels its push.
const CLEAR_REST_TIMER = {
  restTimerStartedAt: null,
  restTimerEndsAt: null,
  restTimerVersion: { increment: 1 },
};

// Operations on one session run one after another. Call it first in the
// transaction: what was read before the lock may already be old.
const lockSession = (tx: Prisma.TransactionClient, id: number) =>
  tx.$executeRaw`SELECT 1 FROM "WorkoutSession" WHERE id = ${id} FOR UPDATE`;

const sessionInclude = {
  routineDay: { select: { key: true } },
  exercises: {
    orderBy: { order: "asc" },
    include: {
      exercise: true,
      sets: { orderBy: { setNumber: "asc" } },
    },
  },
} satisfies Prisma.WorkoutSessionInclude;

type SessionRow = Prisma.WorkoutSessionGetPayload<{
  include: typeof sessionInclude;
}>;

export type PreviousSet = {
  setNumber: number;
  weightKg: number;
  reps: number;
};

export type SessionDto = {
  id: number;
  name: string;
  date: string;
  status: "IN_PROGRESS" | "COMPLETED" | "DISCARDED";
  startedAt: string;
  finishedAt: string | null;
  durationMin: number | null;
  routineDayKey: string | null;
  warmup: string[];
  cooldown: string[];
  warmupChecked: number[];
  cooldownChecked: number[];
  cardioDone: boolean;
  // Post-session walk metrics (37), each null when unset.
  walk: Walk;
  // Active rest (31b); null when none.
  restTimer: RestTimerDto;
  // Day state (33b): return session 1..3 and the readiness check, null when unset.
  returnSession: 1 | 2 | 3 | null;
  readiness: Readiness | null;
  // Session date inside a scheduled deload week (34d).
  deload: boolean;
  // Finish time and plates (34b): seconds per set from the last 10 completed
  // sessions (null without history), the warning limit and the plate setup.
  paceSecPerSet: number | null;
  sessionWarnMin: number;
  plates: { barKg: number; platesKg: number[] };
  exercises: {
    id: number;
    exerciseId: number;
    slug: string;
    name: string;
    primaryMuscle: MuscleKey | null;
    order: number;
    target: string;
    note: string | null;
    // Rest after a ✓ (exercise override, else category default) and superset group.
    restSec: number;
    supersetGroup: string | null;
    // Steppers and fixed notes (31c): kg step (null = no kg steppers) and Exercise.notes.
    loadStep: number | null;
    fixedNotes: string | null;
    isPR: boolean;
    bestWeight: number | null;
    bestReps: number | null;
    previous: PreviousSet[];
    // progressionSpeed PROTECTED: the elbow question is asked at finish (33b).
    protected: boolean;
    // Busy machine (34a): the slot's original exercise when replaced, and the
    // ordered substitute candidates (exercise ids).
    replacedFrom: { id: number; name: string } | null;
    substitutes: number[];
    // equipment BARBELL: show the plate calculator (34b).
    barbell: boolean;
    // Double-progression suggestion (32b) adjusted by the day modifiers (33b).
    suggestion: ModifiedSuggestion;
    sets: {
      setNumber: number;
      weightKg: number | null;
      reps: number | null;
      completed: boolean;
      rir: number | null;
    }[];
  }[];
};

const num = (d: Prisma.Decimal | null) => (d === null ? null : d.toNumber());

export function primaryMuscle(muscles: MuscleMap): MuscleKey | null {
  // Highest factor wins; some exercises (back extensions) only have indirect muscles.
  const top = Object.entries(muscles).sort(([, a], [, b]) => (b ?? 0) - (a ?? 0))[0];
  return top ? (top[0] as MuscleKey) : null;
}

// Sets of the most recent COMPLETED session that included each exercise, by
// exercise id. One read for all of them: `take` counts per exercise.
async function loadPrevious(sessionId: number, exerciseIds: number[]): Promise<Map<number, PreviousSet[]>> {
  const rows = await prisma.exercise.findMany({
    where: { id: { in: exerciseIds } },
    select: {
      id: true,
      sessionExercises: {
        where: { session: { status: "COMPLETED", id: { not: sessionId } } },
        orderBy: [{ session: { date: "desc" } }, { session: { startedAt: "desc" } }],
        take: 1,
        select: {
          sets: {
            where: { completed: true, reps: { not: null } },
            orderBy: { setNumber: "asc" },
          },
        },
      },
    },
  });
  return new Map(
    rows.map((x) => [
      x.id,
      (x.sessionExercises[0]?.sets ?? []).map((s) => ({
        setNumber: s.setNumber,
        weightKg: num(s.weightKg) ?? 0,
        reps: s.reps ?? 0,
      })),
    ])
  );
}

// Progression history (32b) by exercise id: the 5 newest COMPLETED sessions
// whose entry for the exercise has a completed set with reps > 0, read and
// ordered like loadPrevious. Sessions in a deload week are left out (see inDeloadWeek).
async function loadHistory(sessionId: number, exerciseIds: number[], deloadWeeks: { startDate: string }[]) {
  const workingSet = { completed: true, reps: { gt: 0 } };
  const rows = await prisma.exercise.findMany({
    where: { id: { in: exerciseIds } },
    select: {
      id: true,
      sessionExercises: {
        where: {
          session: {
            status: "COMPLETED",
            id: { not: sessionId },
            NOT: deloadWeeks.map(({ startDate }) => ({
              date: { gte: parseDateKey(startDate)!, lte: parseDateKey(addDays(startDate, 6))! },
            })),
          },
          sets: { some: workingSet },
        },
        orderBy: [{ session: { date: "desc" } }, { session: { startedAt: "desc" } }],
        take: 5,
        select: {
          session: { select: { returnSession: true } },
          sets: { where: workingSet, orderBy: { setNumber: "asc" } },
        },
      },
    },
  });
  return new Map(
    rows.map((x) => [
      x.id,
      x.sessionExercises.map((r) => ({
        returning: r.session.returnSession !== null,
        sets: r.sets.map((s) => ({
          weightKg: num(s.weightKg),
          reps: s.reps,
          completed: s.completed,
          rir: s.rir,
        })),
      })),
    ])
  );
}

// Seconds per completed set (34b) over the last 10 COMPLETED sessions other
// than this one.
async function loadPace(sessionId: number): Promise<number | null> {
  const rows = await prisma.workoutSession.findMany({
    where: { status: "COMPLETED", id: { not: sessionId } },
    orderBy: [{ date: "desc" }, { startedAt: "desc" }],
    take: 10,
    select: {
      durationMin: true,
      exercises: {
        select: { sets: { where: { completed: true, reps: { gt: 0 } }, select: { id: true } } },
      },
    },
  });
  return historyPace(
    rows.map((r) => ({
      durationMin: r.durationMin,
      sets: r.exercises.reduce((n, e) => n + e.sets.length, 0),
    }))
  );
}

// Elbow pain (33b) of the newest COMPLETED session, other than this one, that
// had a PROTECTED exercise; null when it was skipped or there is none.
async function loadElbowPain(sessionId: number): Promise<number | null> {
  const last = await prisma.workoutSession.findFirst({
    where: {
      status: "COMPLETED",
      id: { not: sessionId },
      exercises: { some: { exercise: { progressionSpeed: "PROTECTED" } } },
    },
    orderBy: [{ date: "desc" }, { startedAt: "desc" }],
    select: { elbowPain: true },
  });
  return last?.elbowPain ?? null;
}

const readinessOf = (row: {
  readinessSleep: number | null;
  readinessEnergy: number | null;
  readinessPain: number | null;
}): Readiness | null =>
  row.readinessSleep !== null && row.readinessEnergy !== null && row.readinessPain !== null
    ? { sleep: row.readinessSleep, energy: row.readinessEnergy, pain: row.readinessPain }
    : null;

const returnSessionOf = (n: number | null): 1 | 2 | 3 | null =>
  n === 1 || n === 2 || n === 3 ? n : null;

async function toDto(row: SessionRow): Promise<SessionDto> {
  const inSession = row.exercises.map((e) => e.exerciseId);
  // Only the history needs the deload weeks first; the other reads start with them.
  const weeks = prisma.deloadWeek
    .findMany({ select: { startDate: true } })
    .then((rows) => rows.map((w) => ({ startDate: toDateKey(w.startDate) })));
  const [deloadWeeks, previous, history, settings, elbowPain, allExercises, paceSecPerSet] = await Promise.all([
    weeks,
    loadPrevious(row.id, inSession),
    weeks.then((w) => loadHistory(row.id, inSession, w)),
    getFitnessSettings(),
    loadElbowPain(row.id),
    // Substitute candidates (34a): the whole catalog is small, one query.
    prisma.exercise.findMany({
      select: { id: true, name: true, muscles: true, active: true, substituteIds: true },
    }),
    loadPace(row.id),
  ]);
  const catalog = allExercises.map((x) => ({
    id: x.id,
    name: x.name,
    active: x.active,
    primaryMuscle: primaryMuscle(x.muscles as MuscleMap),
    substituteIds: x.substituteIds,
  }));
  const catalogById = new Map(catalog.map((x) => [x.id, x]));
  const readiness = readinessOf(row);
  const returnSession = returnSessionOf(row.returnSession);
  const deload = inDeloadWeek(toDateKey(row.date), deloadWeeks);
  const context = { deload, returnSession, readiness, elbowPain };
  const now = new Date();
  const checklist = checklistFor(row.routineDay?.key ?? null);
  return {
    id: row.id,
    name: row.name,
    date: toDateKey(row.date),
    status: row.status,
    startedAt: row.startedAt.toISOString(),
    finishedAt: row.finishedAt?.toISOString() ?? null,
    durationMin: row.durationMin,
    routineDayKey: row.routineDay?.key ?? null,
    // Gym checklist (47): titles and positions, computed from the stored ids.
    warmup: checklist.entrada.map((item) => item.title),
    cooldown: checklist.salida.map((item) => item.title),
    warmupChecked: checkedIndices(checklist.entrada, row.entryChecked),
    cooldownChecked: checkedIndices(checklist.salida, row.exitChecked),
    cardioDone: row.cardioDone,
    walk: walkOf(row),
    restTimer:
      row.restTimerEndsAt && row.restTimerEndsAt > now
        ? { endsAt: row.restTimerEndsAt.toISOString(), version: row.restTimerVersion }
        : null,
    returnSession,
    readiness,
    deload,
    paceSecPerSet,
    sessionWarnMin: settings.sessionWarnMin,
    plates: { barKg: settings.barWeightKg, platesKg: settings.plateSizesKg },
    exercises: row.exercises.map((e) => {
      const loadStep = loadStepFor(
        { loadStep: num(e.exercise.loadStep), equipment: e.exercise.equipment },
        settings
      );
      const inputs = progressionInputs({
        session: e,
        exercise: e.exercise,
        loadStep,
        plannedSets: e.sets.length,
        history: history.get(e.exerciseId) ?? [],
      });
      return {
        id: e.id,
        exerciseId: e.exerciseId,
        slug: e.exercise.slug,
        name: e.exercise.name,
        primaryMuscle: primaryMuscle(e.exercise.muscles as MuscleMap),
        order: e.order,
        target: e.target,
        note: e.note,
        restSec: restSecFor(e.exercise, settings),
        supersetGroup: e.supersetGroup,
        loadStep,
        fixedNotes: e.exercise.notes,
        isPR: e.isPR,
        bestWeight: num(e.bestWeight),
        bestReps: e.bestReps,
        previous: previous.get(e.exerciseId) ?? [],
        protected: e.exercise.progressionSpeed === "PROTECTED",
        barbell: e.exercise.equipment === "BARBELL",
        replacedFrom: (() => {
          const from = e.replacedFromExerciseId === null ? undefined : catalogById.get(e.replacedFromExerciseId);
          return from ? { id: from.id, name: from.name } : null;
        })(),
        substitutes: (() => {
          const original = catalogById.get(e.replacedFromExerciseId ?? e.exerciseId);
          return original ? substituteCandidates(original, catalog, inSession) : [];
        })(),
        suggestion: suggestWithModifiers(inputs.params, inputs.history, context),
        sets: e.sets.map((s) => ({
          setNumber: s.setNumber,
          weightKg: num(s.weightKg),
          reps: s.reps,
          completed: s.completed,
          rir: s.rir,
        })),
      };
    }),
  };
}

export async function loadSessionDto(id: number): Promise<SessionDto | null> {
  const row = await prisma.workoutSession.findUnique({
    where: { id },
    include: sessionInclude,
  });
  return row ? toDto(row) : null;
}

export async function loadActiveSessionDto(): Promise<SessionDto | null> {
  const row = await prisma.workoutSession.findFirst({
    where: { status: "IN_PROGRESS" },
    include: sessionInclude,
  });
  return row ? toDto(row) : null;
}

// Gym checklist of one session (47b): the items of its session type, each with
// whether it is checked. Ids stored for items no longer in the lists are left out.
export type ChecklistDto = {
  sessionId: number;
  routineDayKey: string | null;
  entrada: (ChecklistItem & { checked: boolean })[];
  salida: (ChecklistItem & { checked: boolean })[];
};

const checklistSelect = {
  id: true,
  status: true,
  entryChecked: true,
  exitChecked: true,
  routineDay: { select: { key: true } },
} satisfies Prisma.WorkoutSessionSelect;

type ChecklistRow = Prisma.WorkoutSessionGetPayload<{ select: typeof checklistSelect }>;

function toChecklistDto(row: ChecklistRow): ChecklistDto {
  const key = row.routineDay?.key ?? null;
  const { entrada, salida } = checklistFor(key);
  const mark = (items: ChecklistItem[], ids: string[]) =>
    items.map((item) => ({ ...item, checked: ids.includes(item.id) }));
  return {
    sessionId: row.id,
    routineDayKey: key,
    entrada: mark(entrada, row.entryChecked),
    salida: mark(salida, row.exitChecked),
  };
}

export async function loadChecklist(id: number): Promise<ChecklistDto | null> {
  const row = await prisma.workoutSession.findUnique({ where: { id }, select: checklistSelect });
  return row ? toChecklistDto(row) : null;
}

export type ChecklistResult =
  | { ok: true; checklist: ChecklistDto }
  | { ok: false; reason: "not-found" | "closed" | "invalid" };

// Marks or unmarks one item of an in-progress session. The row lock keeps two
// quick taps from overwriting each other; repeating a request changes nothing.
export async function setChecklistItem(
  id: number,
  input: z.infer<typeof checklistItemInput>
): Promise<ChecklistResult> {
  return prisma.$transaction(async (tx): Promise<ChecklistResult> => {
    await lockSession(tx, id);
    const row = await tx.workoutSession.findUnique({ where: { id }, select: checklistSelect });
    if (!row) return { ok: false, reason: "not-found" };
    if (row.status !== "IN_PROGRESS") return { ok: false, reason: "closed" };
    const items = checklistFor(row.routineDay?.key ?? null)[input.list];
    if (!items.some((item) => item.id === input.itemId)) return { ok: false, reason: "invalid" };

    const entrada = input.list === "entrada";
    const stored = entrada ? row.entryChecked : row.exitChecked;
    // List order; ids no longer in the list are dropped.
    const ids = items
      .filter((item) => (item.id === input.itemId ? input.checked : stored.includes(item.id)))
      .map((item) => item.id);
    const data = entrada ? { entryChecked: ids } : { exitChecked: ids };
    await tx.workoutSession.update({ where: { id }, data });
    return { ok: true, checklist: toChecklistDto({ ...row, ...data }) };
  }, TX_OPTIONS);
}

export type CreateResult =
  | { ok: true; id: number }
  | { ok: false; reason: "no-day" | "conflict" };

export async function createSession(
  routineDayKey: string
): Promise<CreateResult> {
  const day = await prisma.routineDay.findUnique({
    where: { key: routineDayKey },
    include: { exercises: { orderBy: { order: "asc" } } },
  });
  if (!day) return { ok: false, reason: "no-day" };

  const active = await prisma.workoutSession.findFirst({
    where: { status: "IN_PROGRESS" },
    select: { id: true },
  });
  if (active) return { ok: false, reason: "conflict" };

  // Return mode (33b) from the newest completed session and the break setting.
  const today = localDateKey();
  // Walk metrics (37) are prefilled from the newest completed walk.
  const [lastDone, settings, lastWalk] = await Promise.all([
    prisma.workoutSession.findFirst({
      where: { status: "COMPLETED" },
      orderBy: [{ date: "desc" }, { startedAt: "desc" }],
      select: { date: true, returnSession: true },
    }),
    getFitnessSettings(),
    prisma.workoutSession.findFirst({
      where: { status: "COMPLETED", cardioDone: true },
      orderBy: [{ date: "desc" }, { startedAt: "desc" }],
      select: WALK_SELECT,
    }),
  ]);
  // Deload week (34d): half the sets, rounded up.
  const inDeload = (await deloadWeekFor(today)) !== null;
  const plannedSets = (sets: number) => (inDeload ? Math.ceil(sets / 2) : sets);
  const returnSession = nextReturnSession({
    today,
    last: lastDone && { date: toDateKey(lastDone.date), returnSession: lastDone.returnSession },
    afterDays: settings.returnAfterDays,
  });

  try {
    const created = await prisma.workoutSession.create({
      data: {
        routineDayId: day.id,
        name: day.label,
        date: parseDateKey(today)!,
        returnSession,
        ...lastWalk,
        exercises: {
          create: day.exercises.map((x) => ({
            exerciseId: x.exerciseId,
            order: x.order,
            target: `${plannedSets(x.sets)} × ${x.reps} · RIR ${x.rir}${inDeload ? " · descarga" : ""}`,
            note: x.note,
            ...sessionParamsFromRoutine(x),
            sets: {
              create: Array.from({ length: plannedSets(x.sets) }, (_, i) => ({
                setNumber: i + 1,
              })),
            },
          })),
        },
      },
      select: { id: true },
    });
    return { ok: true, id: created.id };
  } catch (error) {
    // Lost a race against the one-in-progress unique index.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { ok: false, reason: "conflict" };
    }
    throw error;
  }
}

type RejectReason = "not-found" | "closed" | "invalid" | "started";

export type UpdateResult = { ok: true } | { ok: false; reason: RejectReason };

// Thrown, not returned: only an error makes the transaction undo its writes.
class UpdateRejected extends Error {
  constructor(readonly reason: RejectReason) {
    super(reason);
  }
}

type SessionUpdate = z.infer<typeof sessionUpdateInput>;

export async function updateDraft(
  id: number,
  input: SessionUpdate
): Promise<UpdateResult> {
  return prisma.$transaction(async (tx): Promise<UpdateResult> => {
    await lockSession(tx, id);
    const session = await tx.workoutSession.findUnique({
      where: { id },
      select: { status: true, startedAt: true },
    });
    if (!session) throw new UpdateRejected("not-found");
    if (session.status !== "IN_PROGRESS") throw new UpdateRejected("closed");
    const now = new Date();

    // Fixed notes belong to the Exercise, so only exercises of this session may
    // be edited.
    if (input.exerciseNotes) {
      const inSession = new Set(
        (
          await tx.sessionExercise.findMany({
            where: { sessionId: id },
            select: { exerciseId: true },
          })
        ).map((e) => e.exerciseId)
      );
      if (input.exerciseNotes.some((n) => !inSession.has(n.exerciseId))) {
        throw new UpdateRejected("invalid");
      }
      for (const { exerciseId, notes } of input.exerciseNotes) {
        await tx.exercise.update({ where: { id: exerciseId }, data: { notes } });
      }
    }

    if (
      input.cardioDone !== undefined ||
      input.walk !== undefined ||
      input.readiness !== undefined ||
      input.returnSession !== undefined
    ) {
      await tx.workoutSession.update({
        where: { id },
        data: {
          ...(input.readiness !== undefined && {
            readinessSleep: input.readiness?.sleep ?? null,
            readinessEnergy: input.readiness?.energy ?? null,
            readinessPain: input.readiness?.pain ?? null,
          }),
          ...(input.returnSession !== undefined && {
            returnSession: input.returnSession,
          }),
          ...(input.cardioDone !== undefined && {
            cardioDone: input.cardioDone,
          }),
          ...(input.walk && walkColumns(input.walk)),
        },
      });
    }

    if (input.addExercise) {
      const exercise = await tx.exercise.findFirst({
        where: { id: input.addExercise.exerciseId, active: true },
        select: { id: true, repMin: true, repMax: true, targetRir: true },
      });
      if (!exercise) throw new UpdateRejected("invalid");
      const last = await tx.sessionExercise.aggregate({
        where: { sessionId: id },
        _max: { order: true },
      });
      await tx.sessionExercise.create({
        data: {
          sessionId: id,
          exerciseId: exercise.id,
          order: (last._max.order ?? 0) + 1,
          target: EXTRA_EXERCISE_TARGET,
          ...sessionParamsFromExercise(exercise),
          sets: {
            create: Array.from({ length: EXTRA_EXERCISE_SETS }, (_, i) => ({
              setNumber: i + 1,
            })),
          },
        },
      });
    }

    if (input.removeExercise) {
      await tx.sessionExercise.deleteMany({
        where: { id: input.removeExercise.id, sessionId: id },
      });
    }

    // Busy machine (34a): only a slot with no completed set can be replaced. It
    // keeps its order, target and snapshot; its sets come back empty.
    if (input.replaceExercise) {
      const { id: slotId, exerciseId } = input.replaceExercise;
      const slot = await tx.sessionExercise.findFirst({
        where: { id: slotId, sessionId: id },
        select: {
          exerciseId: true,
          replacedFromExerciseId: true,
          sets: { select: { completed: true } },
        },
      });
      if (!slot) throw new UpdateRejected("invalid");
      // Already there: the request is a repeat whose first answer was lost.
      if (slot.exerciseId !== exerciseId) {
        if (slot.sets.some((s) => s.completed)) throw new UpdateRejected("started");
        const target = await tx.exercise.findFirst({
          where: { id: exerciseId, active: true },
          select: { id: true },
        });
        if (!target) throw new UpdateRejected("invalid");
        await tx.setLog.deleteMany({ where: { sessionExerciseId: slotId } });
        await tx.sessionExercise.update({
          where: { id: slotId },
          data: {
            exerciseId: target.id,
            replacedFromExerciseId: nextReplacedFrom(slot.exerciseId, slot.replacedFromExerciseId, target.id),
            isPR: false,
            bestWeight: null,
            bestReps: null,
            sets: {
              create: Array.from({ length: Math.max(1, slot.sets.length) }, (_, i) => ({
                setNumber: i + 1,
              })),
            },
          },
        });
      }
    }

    for (const entry of input.exercises ?? []) {
      const owned = await tx.sessionExercise.findFirst({
        where: { id: entry.id, sessionId: id },
        select: { id: true },
      });
      if (!owned) throw new UpdateRejected("invalid");

      const existing = await tx.setLog.findMany({
        where: { sessionExerciseId: entry.id },
        select: { setNumber: true, completedAt: true, restSecActual: true },
      });
      const existingBySet = new Map(existing.map((s) => [s.setNumber, s]));

      await tx.setLog.deleteMany({ where: { sessionExerciseId: entry.id } });
      await tx.setLog.createMany({
        data: entry.sets.map((set, i) => ({
          sessionExerciseId: entry.id,
          setNumber: i + 1,
          weightKg: set.weightKg,
          reps: set.reps,
          completed: set.completed,
          // An offline client's ✓ time (43) when plausible, else the stored one.
          completedAt: set.completed
            ? (acceptClientTime(set.completedAt, session.startedAt, now) ??
              existingBySet.get(i + 1)?.completedAt ??
              now)
            : null,
          // Written by the rest timer's "done" op; kept only while completed.
          restSecActual: set.completed
            ? (existingBySet.get(i + 1)?.restSecActual ?? null)
            : null,
          // Reps in reserve (32b): kept only while completed.
          rir: set.completed ? set.rir : null,
        })),
      });
    }

    return { ok: true };
  }, TX_OPTIONS).catch((error: unknown) => {
    if (error instanceof UpdateRejected) return { ok: false, reason: error.reason };
    throw error;
  });
}

export type FinishResult =
  | { ok: true; already: boolean }
  | { ok: false; reason: "not-found" | "closed" | "no-sets" };

// Idempotent (43): an already COMPLETED session is a success with no writes, so
// a client that lost the first response can resend. DISCARDED stays "closed".
export async function finishSession(
  id: number,
  input: { elbowPain?: number | null; finishedAt?: Date } = {}
): Promise<FinishResult> {
  return prisma.$transaction(async (tx): Promise<FinishResult> => {
    await lockSession(tx, id);
    const session = await tx.workoutSession.findUnique({
      where: { id },
      include: { exercises: { include: { sets: true } } },
    });
    if (!session) return { ok: false, reason: "not-found" };
    if (session.status === "COMPLETED") return { ok: true, already: true };
    if (session.status !== "IN_PROGRESS") return { ok: false, reason: "closed" };

    const doneSets = (e: (typeof session.exercises)[number]): LoggedSet[] =>
      e.sets
        .filter((s) => s.completed && s.reps !== null && s.reps > 0)
        .map((s) => ({ weightKg: num(s.weightKg) ?? 0, reps: s.reps ?? 0 }));

    if (!session.exercises.some((e) => doneSets(e).length > 0)) {
      return { ok: false, reason: "no-sets" };
    }

    const history = await tx.setLog.findMany({
      where: {
        completed: true,
        reps: { gt: 0 },
        sessionExercise: {
          exerciseId: { in: session.exercises.map((e) => e.exerciseId) },
          session: { status: "COMPLETED", id: { not: id } },
        },
      },
      select: {
        weightKg: true,
        reps: true,
        sessionExercise: { select: { exerciseId: true } },
      },
    });
    const previousByExercise = new Map<number, LoggedSet[]>();
    for (const h of history) {
      const list = previousByExercise.get(h.sessionExercise.exerciseId) ?? [];
      list.push({ weightKg: num(h.weightKg) ?? 0, reps: h.reps ?? 0 });
      previousByExercise.set(h.sessionExercise.exerciseId, list);
    }

    for (const e of session.exercises) {
      const { best, isPR } = detectPR(
        doneSets(e),
        previousByExercise.get(e.exerciseId) ?? []
      );
      await tx.sessionExercise.update({
        where: { id: e.id },
        data: {
          isPR,
          bestWeight: best?.weightKg ?? null,
          bestReps: best?.reps ?? null,
        },
      });
    }

    // An offline client's end time (43) when plausible, else now.
    const now = new Date();
    const finishedAt = acceptClientTime(input.finishedAt, session.startedAt, now) ?? now;
    await tx.workoutSession.update({
      where: { id },
      data: {
        status: "COMPLETED",
        finishedAt,
        elbowPain: input.elbowPain ?? null,
        ...CLEAR_REST_TIMER,
        durationMin: Math.max(
          1,
          Math.round((finishedAt.getTime() - session.startedAt.getTime()) / 60_000)
        ),
      },
    });
    return { ok: true, already: false };
  }, TX_OPTIONS);
}

export async function discardSession(
  id: number
): Promise<"ok" | "not-found" | "closed"> {
  const { count } = await prisma.workoutSession.updateMany({
    where: { id, status: "IN_PROGRESS" },
    data: { status: "DISCARDED", ...CLEAR_REST_TIMER },
  });
  if (count > 0) return "ok";
  const exists = await prisma.workoutSession.findUnique({
    where: { id },
    select: { id: true },
  });
  return exists ? "closed" : "not-found";
}

// Reads the rest state, applies the plan and writes it in one transaction.
export async function applyRestOp(
  sessionId: number,
  plan: (state: RestState) => RestPlan | RestError
): Promise<{ plan: RestPlan; version: number } | RestError> {
  const settings = await getFitnessSettings();
  return prisma.$transaction(async (tx) => {
    await lockSession(tx, sessionId);
    const session = await tx.workoutSession.findUnique({
      where: { id: sessionId },
      select: {
        status: true,
        restTimerStartedAt: true,
        restTimerEndsAt: true,
        exercises: {
          select: {
            id: true,
            order: true,
            supersetGroup: true,
            exercise: { select: { restSec: true, category: true } },
          },
        },
      },
    });
    if (!session) return "not-found";

    const result = plan({
      status: session.status,
      startedAt: session.restTimerStartedAt,
      endsAt: session.restTimerEndsAt,
      exercises: session.exercises.map((e) => ({
        id: e.id,
        order: e.order,
        supersetGroup: e.supersetGroup,
        restSec: restSecFor(e.exercise, settings),
      })),
    });
    if (typeof result === "string") return result;

    const { restTimerVersion } = await tx.workoutSession.update({
      where: { id: sessionId },
      data: {
        restTimerStartedAt: result.startedAt,
        restTimerEndsAt: result.endsAt,
        restTimerVersion: { increment: 1 },
      },
      select: { restTimerVersion: true },
    });
    if (result.actual) {
      const { sessionExerciseId, setNumber, restSec } = result.actual;
      // Upsert: the ✓ can arrive before the autosave that creates a new set's row.
      await tx.setLog.upsert({
        where: { sessionExerciseId_setNumber: { sessionExerciseId, setNumber } },
        create: { sessionExerciseId, setNumber, restSecActual: restSec },
        update: { restSecActual: restSec },
      });
    }
    return { plan: result, version: restTimerVersion };
  }, TX_OPTIONS);
}
