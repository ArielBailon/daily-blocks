import { z } from "zod";
import type { ZodOpenApiPathsObject } from "zod-openapi";
import { fitnessSettingsInput } from "@/lib/validation/fitness";
import { json, jsonBody, operation } from "./common";

const tag = "Fitness: ajustes";

const seconds = z.number().meta({ description: "Segundos de descanso." });
const step = z.number().meta({ description: "Escalón de carga, en kg." });

export const settingsResponse = z
  .object({
    restCompoundMainSec: seconds,
    restCompoundSecondarySec: seconds,
    restIsolationSec: seconds,
    restSmallSec: seconds,
    loadStepBarbellKg: step,
    loadStepDumbbellKg: step,
    loadStepMachineKg: step,
    loadStepCableKg: step,
    returnAfterDays: z.number().meta({
      description: "Días sin entrenar a partir de los que la sesión es de retorno.",
    }),
    barWeightKg: z.number(),
    plateSizesKg: z.array(z.number()).meta({ description: "De mayor a menor." }),
    sessionWarnMin: z.number().meta({ description: "Minutos de sesión para avisar." }),
  })
  .meta({ id: "FitnessSettings" });

export const settingsPaths: ZodOpenApiPathsObject = {
  "/api/fitness/settings": {
    get: operation({
      tag,
      access: "session",
      summary: "Leer los ajustes",
      responses: { "200": json("OK", settingsResponse), "500": "Error inesperado" },
    }),
    put: operation({
      tag,
      access: "session",
      writes: true,
      summary: "Cambiar los ajustes",
      description:
        "Manda al menos un campo; los demás no cambian. Un campo desconocido es un error. Los escalones, la barra y los discos van en múltiplos de 0.25 kg, y los discos sin repetir.",
      requestBody: jsonBody(fitnessSettingsInput, { restIsolationSec: 90 }),
      responses: {
        "200": json("Todos los ajustes", settingsResponse),
        "400": json(
          "Cuerpo inválido o sin cambios",
          z.object({
            error: z.string(),
            field: z.string().nullable().optional().meta({
              description: "El campo rechazado. No viene si el cuerpo no es JSON.",
            }),
          }),
        ),
        "500": "Error inesperado",
      },
    }),
  },
};
