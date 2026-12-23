import { z } from "zod";
import "zod-openapi";
import { MUSCLE_GROUPS, type MuscleKey } from "@/lib/fitness/seed-data";

// Response schemas of /api/v1/fitness/*, for documentation only: nothing is
// validated with them at runtime. fitness-v1.test.ts ties each one to the
// return type of its loader, so a change on one side alone breaks the build.

const date = (description: string) =>
  z.string().meta({ description, format: "date", example: "2026-10-30" });
const instant = (description: string) =>
  z.string().meta({ description, format: "date-time", example: "2026-10-30T18:23:58.822Z" });
const slug = z.string().meta({ description: "Slug del ejercicio.", example: "press-inclinado-barra" });
const weightKg = z.number().meta({ description: "Peso en kg. `0` es peso corporal.", example: 60 });

const muscleKey = z.enum(MUSCLE_GROUPS.map((m) => m.key) as [MuscleKey, ...MuscleKey[]]);
const muscles = z
  .partialRecord(muscleKey, z.union([z.literal(1), z.literal(0.5)]))
  .meta({
    description: "`1` es músculo directo y `0.5` indirecto.",
    example: { pecho: 1, triceps: 0.5, deltFront: 0.5 },
  });

const progressionSpeed = z.enum(["FAST", "NORMAL", "SLOW", "PROTECTED"]).meta({
  description: "`PROTECTED` cuida el codo: más conservador y con regla de dolor de codo.",
});

const landmarks = {
  mev: z.number().meta({ description: "Mínimo efectivo, en series por semana." }),
  mavLow: z.number().meta({ description: "Inicio del rango adaptativo máximo." }),
  mavHigh: z.number().meta({ description: "Fin del rango adaptativo máximo." }),
};

const deload = z
  .union([
    z.object({ kind: z.literal("none") }).meta({ description: "No hay ninguna ni se sugiere." }),
    z
      .object({
        kind: z.literal("suggest"),
        reasons: z.array(z.string()),
        startDate: date("Lunes de la semana sugerida."),
      })
      .meta({ description: "La app sugiere una. Nunca se programa sola." }),
    z
      .object({
        kind: z.enum(["scheduled", "running"]),
        startDate: date("Lunes de la semana."),
        endDate: date("Domingo de la semana."),
      })
      .meta({ description: "Programada o en curso: mitad de series y -10 % de peso." }),
  ])
  .meta({ id: "Deload", description: "Semana de descarga (lunes a domingo)." });

const arrival = z
  .object({
    weeks: z.number().meta({ description: "Semanas, redondeadas hacia arriba." }),
    arrivalDate: date("Fecha de llegada al punto medio de la meta."),
  })
  .nullable();

const pace = z
  .number()
  .nullable()
  .meta({
    description:
      "Cambio promedio en kg por semana. Negativo es bajar. `null` con menos de dos registros en días distintos.",
  });

export const summaryResponse = z
  .object({
    asOf: date("Hoy en America/Guayaquil."),
    bodyWeight: z.object({
      currentKg: z.number().nullable(),
      lastEntryDate: date("Fecha del último registro.").nullable(),
    }),
    goal: z.object({
      startKg: z.number(),
      goalLowKg: z.number(),
      goalHighKg: z.number(),
      targetRateKgPerWeek: z.number(),
      phase: z.enum(["CUT", "BULK"]),
      startedOn: date("Inicio de la meta."),
    }),
    remainingKg: z.number().nullable().meta({
      description:
        "Kg hasta el borde de la meta (`goalHighKg` en CUT, `goalLowKg` en BULK). `0` si ya está dentro.",
    }),
    pace: z.object({ last2WeeksKgPerWeek: pace, last4WeeksKgPerWeek: pace }),
    projection: z
      .object({
        atTargetRate: arrival.meta({ description: "Llegada al ritmo objetivo." }),
        atCurrentPace: arrival.meta({
          description: "Llegada al ritmo real de 4 semanas. `null` si va en contra de la meta.",
        }),
        targetKg: z.number().meta({ description: "Punto medio de la meta." }),
      })
      .nullable()
      .meta({ description: "`null` sin registros de peso." }),
    streakDays: z.number().meta({
      description:
        "Días de entreno consecutivos. Un día programado sin sesión corta la racha; los de descanso y hoy sin entrenar, no.",
    }),
    sessions: z.object({ thisWeek: z.number(), total: z.number() }),
    topPRs: z
      .array(
        z.object({
          exercise: slug,
          name: z.string(),
          weightKg,
          reps: z.number(),
          e1rm: z.number(),
          date: date("Fecha del récord."),
        }),
      )
      .meta({ description: "Hasta 5 ejercicios con mejor e1RM histórico." }),
    adherence: z.object({
      windowWeeks: z.number(),
      scheduled: z.number().meta({
        description: "Días programados. Hoy solo cuenta si ya tiene sesión.",
      }),
      done: z.number().meta({ description: "Días programados con sesión." }),
      ratio: z.number().nullable().meta({ description: "`done / scheduled`." }),
      extraSessions: z.number().meta({ description: "Sesiones en días de descanso." }),
    }),
    deload,
  })
  .meta({ id: "FitnessSummary" });

export const sessionsResponse = z
  .object({
    from: date("Inicio del rango."),
    to: date("Fin del rango."),
    sessions: z.array(
      z.object({
        id: z.number(),
        date: date("Fecha de la sesión."),
        name: z.string(),
        startedAt: instant("Inicio, en UTC."),
        finishedAt: instant("Fin, en UTC.").nullable(),
        durationMin: z.number().nullable(),
        cardioDone: z.boolean().meta({
          description: "`true` si se marcó la caminata post-sesión como hecha.",
        }),
        walk: z
          .object({
            inclinePct: z.number().nullable(),
            speedKmh: z.number().nullable(),
            distanceKm: z.number().nullable(),
            durationMin: z.number().nullable(),
          })
          .meta({
            description:
              "Métricas de la caminata. Pueden tener valor aunque `cardioDone` sea `false`: se precargan de la última.",
          }),
        readiness: z
          .object({
            sleep: z.number().meta({ description: "De 1 a 5; 5 es lo mejor." }),
            energy: z.number().meta({ description: "De 1 a 5; 5 es lo mejor." }),
            pain: z.number().meta({ description: "De 1 a 5; 1 es sin dolor." }),
          })
          .nullable()
          .meta({ description: "Check de estado al empezar. `null` si no se registró." }),
        returnSession: z.number().nullable().meta({
          description: "`1`, `2` o `3` si fue de retorno tras un parón; `null` si no.",
        }),
        elbowPain: z.number().nullable().meta({
          description: "Dolor de codo de 0 a 10. `null` si no se preguntó o se omitió.",
        }),
        deload: z.boolean().meta({ description: "`true` si cae en una semana de descarga." }),
        tonnageKg: z.number().meta({
          description: "Suma de kg por reps de las series completadas, redondeada al kg.",
        }),
        exercises: z.array(
          z.object({
            exercise: slug,
            name: z.string(),
            target: z.string().meta({ example: "3 × 8–10 · RIR 2" }),
            params: z
              .object({
                repMin: z.number().nullable(),
                repMax: z.number().nullable(),
                targetRir: z.number().nullable(),
              })
              .meta({ description: "Rango de reps y RIR objetivo al empezar la sesión." }),
            replacedFrom: z.string().nullable().meta({
              description: "Slug del ejercicio original si se sustituyó por máquina ocupada.",
            }),
            isPR: z.boolean().meta({
              description:
                "La mejor serie superó el e1RM máximo previo. La primera vez nunca es PR.",
            }),
            bestSet: z
              .object({ weightKg, reps: z.number(), e1rm: z.number() })
              .nullable(),
            sets: z.array(
              z.object({
                setNumber: z.number(),
                weightKg,
                reps: z.number().nullable(),
                rir: z.number().nullable().meta({
                  description: "Repeticiones en reserva, de 0 a 3 (`3` es \"3+\").",
                }),
                restSec: z.number().nullable().meta({
                  description: "Segundos de descanso medidos antes de la serie.",
                }),
              }),
            ),
          }),
        ),
      }),
    ),
  })
  .meta({ id: "FitnessSessions" });

export const bodyWeightResponse = z
  .object({
    from: date("Inicio del rango."),
    to: date("Fin del rango."),
    entries: z
      .array(z.object({ date: date("Fecha del registro."), kg: z.number() }))
      .meta({ description: "Orden cronológico, un registro por fecha, hasta 500." }),
  })
  .meta({ id: "FitnessBodyWeight" });

export const volumeResponse = z
  .object({
    week: date("Lunes de la semana."),
    weekEnd: date("Domingo de la semana."),
    muscles: z
      .array(
        z.object({
          key: muscleKey,
          label: z.string(),
          done: z.number().meta({
            description:
              "Series completadas: la directa cuenta 1 y la indirecta 0.5. Incluye la sesión en curso.",
          }),
          planned: z.number().meta({ description: "Series semanales de la rutina." }),
          ...landmarks,
          status: z.enum(["below_mev", "in_mav", "above_mav"]).meta({
            description:
              "`below_mev` si `done < mev`, `above_mav` si `done > mavHigh`, `in_mav` en otro caso.",
          }),
        }),
      )
      .meta({ description: "Un elemento por grupo muscular." }),
  })
  .meta({ id: "FitnessVolume" });

export const progressionResponse = z
  .object({
    exercise: z.object({ slug, name: z.string(), muscles }),
    sessions: z
      .array(
        z.object({
          date: date("Fecha de la sesión."),
          bestSet: z
            .object({ weightKg, reps: z.number() })
            .meta({ description: "Serie con mayor e1RM." }),
          e1rm: z.number(),
          maxWeightKg: z.number().meta({ description: "Mayor peso de la sesión." }),
        }),
      )
      .meta({ description: "Una entrada por sesión, en orden cronológico." }),
  })
  .meta({ id: "FitnessProgression" });

export const routineResponse = z
  .object({
    days: z.array(
      z.object({
        key: z.string().meta({ example: "push" }),
        label: z.string(),
        subtitle: z.string(),
        dayOfWeek: z.number().meta({ description: "1 es lunes y 7 domingo." }),
        exercises: z.array(
          z.object({
            order: z.number(),
            exercise: slug,
            name: z.string(),
            sets: z.number(),
            reps: z.string().meta({
              description: "Texto, porque puede ser un rango.",
              example: "8–10",
            }),
            rir: z.number(),
            note: z.string().nullable(),
            muscles,
            repMin: z.number().nullable().meta({
              description: "`null` si `reps` no se puede interpretar como rango.",
            }),
            repMax: z.number().nullable(),
            progressionSpeed,
            category: z
              .enum(["COMPOUND_MAIN", "COMPOUND_SECONDARY", "ISOLATION", "SMALL"])
              .nullable(),
            equipment: z
              .enum(["BARBELL", "DUMBBELL", "MACHINE", "CABLE", "BODYWEIGHT"])
              .nullable(),
            restSec: z.number().meta({ description: "Descanso efectivo, en segundos." }),
            loadStepKg: z.number().nullable().meta({
              description: "Escalón de carga efectivo. `null` para peso corporal.",
            }),
            substitutes: z.array(z.string()).meta({ description: "Slugs de los sustitutos." }),
          }),
        ),
        warmup: z.array(z.string()).meta({ description: "Títulos de la checklist de entrada." }),
        cooldown: z.array(z.string()).meta({ description: "Títulos de la checklist de salida." }),
      }),
    ),
    restDays: z.array(z.number()).meta({
      description: "Días de descanso; 1 es lunes y 7 domingo.",
      example: [4, 7],
    }),
    landmarks: z.array(
      z.object({
        key: muscleKey,
        label: z.string(),
        ...landmarks,
        plannedSetsPerWeek: z.number(),
      }),
    ),
  })
  .meta({ id: "FitnessRoutine" });

export const progressionStatusResponse = z
  .object({
    asOf: date("Hoy en America/Guayaquil."),
    deload,
    exercises: z
      .array(
        z.object({
          exercise: slug,
          name: z.string(),
          progressionSpeed,
          params: z.object({
            repMin: z.number().nullable(),
            repMax: z.number().nullable(),
            targetRir: z.number().nullable(),
            loadStepKg: z.number().nullable(),
            plannedSets: z.number(),
          }),
          lastSession: z
            .object({
              date: date("Fecha de la sesión."),
              sets: z.array(
                z.object({ weightKg, reps: z.number(), rir: z.number().nullable() }),
              ),
            })
            .nullable()
            .meta({ description: "Última sesión terminada con series. `null` si nunca se hizo." }),
          suggestion: z
            .object({
              status: z.enum(["UP_WEIGHT", "ADD_REP", "HOLD", "DELOAD_LOAD", "STALLED"]).meta({
                description:
                  "`UP_WEIGHT`: subir peso. `ADD_REP`: una rep más. `HOLD`: repetir. `DELOAD_LOAD`: bajar un 10 %. `STALLED`: sin mejora en 5 sesiones.",
              }),
              sets: z.array(
                z.object({
                  weightKg: z.number().nullable().meta({
                    description: "`null` la primera vez, sin peso de referencia.",
                  }),
                  reps: z.number(),
                }),
              ),
              reason: z.string(),
            })
            .meta({
              description:
                "No aplica los ajustes del día (estado, retorno, dolor de codo ni descarga).",
            }),
        }),
      )
      .meta({ description: "Un elemento por ejercicio, en el orden de la rutina." }),
  })
  .meta({ id: "FitnessProgressionStatus" });
