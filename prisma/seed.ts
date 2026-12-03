import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { parseRepRange } from "../src/lib/fitness/params";
import {
  DEFAULT_GOAL,
  EXERCISE_PARAMS,
  EXERCISES,
  MUSCLE_GROUPS,
  ROUTINE,
} from "../src/lib/fitness/seed-data";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function main() {
  for (const m of MUSCLE_GROUPS) {
    await prisma.muscleGroup.upsert({ where: { key: m.key }, create: m, update: m });
  }

  // Exercise-level defaults come from the exercise's first routine slot
  // (Monday first). Alternatives outside the routine get none.
  const firstSlot = new Map<string, { reps: string; rir: number }>();
  for (const d of ROUTINE) {
    for (const x of d.exercises) if (!firstSlot.has(x.slug)) firstSlot.set(x.slug, x);
  }

  const ids = new Map<string, number>();
  for (const e of EXERCISES) {
    const params = EXERCISE_PARAMS[e.slug];
    const slot = firstSlot.get(e.slug);
    const range = slot ? parseRepRange(slot.reps) : null;
    // notes, restSec and loadStep are user-owned overrides: never overwritten
    // here (a seed note only fills an empty note, below).
    const data = {
      name: e.name,
      muscles: e.muscles,
      isElbowFriendly: e.isElbowFriendly ?? true,
      active: e.active ?? true,
      category: params?.category ?? null,
      equipment: params?.equipment ?? null,
      progressionSpeed: params?.speed ?? "NORMAL",
      repMin: range?.repMin ?? null,
      repMax: range?.repMax ?? null,
      targetRir: slot?.rir ?? null,
    };
    const row = await prisma.exercise.upsert({
      where: { slug: e.slug },
      create: { slug: e.slug, ...data, notes: e.notes ?? null },
      update: data,
    });
    ids.set(e.slug, row.id);
    if (e.notes) {
      await prisma.exercise.updateMany({ where: { id: row.id, notes: null }, data: { notes: e.notes } });
    }
  }

  // Substitutes need every id, so they go in a second pass.
  for (const e of EXERCISES) {
    const subs = (EXERCISE_PARAMS[e.slug]?.substitutes ?? []).map((slug) => ids.get(slug)!);
    await prisma.exercise.update({ where: { slug: e.slug }, data: { substituteIds: subs } });
  }

  for (const d of ROUTINE) {
    const fields = {
      label: d.label,
      subtitle: d.subtitle,
      dayOfWeek: d.dayOfWeek,
      order: d.dayOfWeek,
    };
    const day = await prisma.routineDay.upsert({
      where: { key: d.key },
      create: { key: d.key, ...fields },
      update: fields,
    });

    // The routine is replaced wholesale so removed entries don't linger.
    await prisma.routineExercise.deleteMany({ where: { routineDayId: day.id } });
    await prisma.routineDayMobility.deleteMany({ where: { routineDayId: day.id } });
    await prisma.routineExercise.createMany({
      data: d.exercises.map((x, i) => ({
        routineDayId: day.id,
        exerciseId: ids.get(x.slug)!,
        order: i + 1,
        sets: x.sets,
        reps: x.reps,
        repMin: parseRepRange(x.reps)?.repMin ?? null,
        repMax: parseRepRange(x.reps)?.repMax ?? null,
        rir: x.rir,
        note: x.note ?? null,
        supersetGroup: x.superset ?? null,
      })),
    });
    await prisma.routineDayMobility.createMany({
      data: [
        ...d.warmup.map((text, i) => ({
          routineDayId: day.id,
          type: "WARMUP" as const,
          order: i,
          text,
        })),
        ...d.cooldown.map((text, i) => ({
          routineDayId: day.id,
          type: "COOLDOWN" as const,
          order: i,
          text,
        })),
      ],
    });
  }

  // Global training defaults: created once, never overwritten (edited in /ajustes).
  await prisma.fitnessSettings.upsert({ where: { id: 1 }, create: { id: 1 }, update: {} });

  if ((await prisma.fitnessGoal.count()) === 0) {
    await prisma.fitnessGoal.create({
      data: { ...DEFAULT_GOAL, startedOn: new Date(Date.UTC(2026, 9, 30)) },
    });
  }
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (err) => {
    console.error(err);
    await prisma.$disconnect();
    process.exit(1);
  });
