import { z } from "zod";
import type { ZodOpenApiPathsObject } from "zod-openapi";
import { date, json, operation } from "./common";

const daily = z.object({
  applicable: z.boolean(),
  passed: z.boolean(),
  value: z.number(),
  target: z.number(),
});
const weekly = z.object({
  count: z.number(),
  target: z.number(),
  passed: z.boolean().nullable().meta({
    description: "`null` mientras la semana no se puede evaluar.",
  }),
});
const total = z.object({ passed: z.number(), total: z.number() });

export const arcResponse = z
  .object({
    today: date("Hoy, según el servidor."),
    progress: z.union([
      z.object({ kind: z.literal("before") }),
      z.object({ kind: z.literal("during"), day: z.number() }),
      z.object({ kind: z.literal("after") }),
    ]),
    summary: z.object({
      days: z
        .array(
          z.object({
            date: date("Fecha del día."),
            dayNumber: z.number(),
            status: z.enum(["green", "yellow", "red", "gray"]).meta({
              description: "`gray` es hoy o un día futuro.",
            }),
            hasPlan: z.boolean(),
            rules: z.object({ DEEP: daily, SCREENS_OFF: daily }),
          }),
        )
        .meta({ description: "Los 90 días del arco." }),
      weeks: z.array(
        z.object({
          weekStart: date("Lunes de la semana."),
          evaluable: z.boolean(),
          rules: z.object({ GYM: weekly, WALK: weekly, JOB_HUNTING: weekly }),
        }),
      ),
      streak: z.object({ current: z.number(), best: z.number() }),
      rules: z.object({
        DEEP: total,
        SCREENS_OFF: total,
        GYM: total,
        WALK: total,
        JOB_HUNTING: total,
      }),
    }),
  })
  .meta({ id: "ArcStats" });

export const arcPaths: ZodOpenApiPathsObject = {
  "/api/arc/stats": {
    get: operation({
      tag: "Winter Arc",
      access: "read",
      summary: "Estado del Winter Arc",
      description: "Días, semanas, racha y cumplimiento de cada regla.",
      responses: { "200": json("OK", arcResponse), "500": "Error inesperado" },
    }),
  },
};
