import { z } from "zod";
import { parseDateKey, toDateKey, zonedTimeToUtc } from "@/lib/date";
import { USAGE_WINDOW_DAYS } from "@/lib/usage/phone";

// Usage time (46a). The client sends the calendar day it measured (an
// exception to "the server decides today"), accepted only from today - 7 to
// today by the server's clock.

export const MAX_DAY_SECONDS = 86_400;
const MEASURED_AT_SKEW_MS = 5 * 60_000;
const DAY_MS = 86_400_000;

export const INVALID_DATE_ERROR = "Fecha inválida";
export const DATE_OUT_OF_RANGE_ERROR = "Fecha fuera de rango";
export const INVALID_DEVICE_ERROR = "Dispositivo inválido";

export type UsageDeviceParam = "phone" | "pc";

export type ParamResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string; field: string };

// `today` is resolveToday().date (UTC midnight of the Guayaquil day). The
// keyword `today` is accepted only where the route allows it (the GET).
export function parseUsageDate(
  raw: string,
  today: Date,
  allowTodayKeyword = false
): ParamResult<Date> {
  if (allowTodayKeyword && raw === "today") return { ok: true, value: today };
  const date = parseDateKey(raw);
  if (!date) return { ok: false, error: INVALID_DATE_ERROR, field: "date" };
  const diffDays = (today.getTime() - date.getTime()) / DAY_MS;
  if (diffDays < 0 || diffDays > USAGE_WINDOW_DAYS) {
    return { ok: false, error: DATE_OUT_OF_RANGE_ERROR, field: "date" };
  }
  return { ok: true, value: date };
}

export function parseUsageDevice(raw: string): ParamResult<UsageDeviceParam> {
  return raw === "phone" || raw === "pc"
    ? { ok: true, value: raw }
    : { ok: false, error: INVALID_DEVICE_ERROR, field: "device" };
}

const seconds = z
  .int("Segundos inválidos")
  .min(0, "Segundos inválidos")
  .max(MAX_DAY_SECONDS, "Segundos inválidos");

// Shared by the day's categories and the rules.
const categoryPath = z
  .array(
    z.string("Categoría inválida").min(1, "Categoría inválida").max(100, "Categoría inválida"),
    "Categoría inválida"
  )
  .min(1, "Categoría inválida")
  .max(10, "Categoría inválida");

export const usageDayBody = z.object(
  {
    measuredAt: z.iso.datetime({ offset: true, error: "measuredAt inválido" }),
    totalSeconds: seconds,
    unlocks: z
      .int("Desbloqueos inválidos")
      .min(0, "Desbloqueos inválidos")
      .max(10_000, "Desbloqueos inválidos")
      .nullable()
      .optional(),
    apps: z
      .array(
        z.object(
          {
            name: z
              .string("Nombre de app inválido")
              .min(1, "Nombre de app inválido")
              .max(200, "Nombre de app inválido"),
            seconds,
          },
          "Nombre de app inválido"
        ),
        "Apps inválidas"
      )
      .max(500, "Demasiadas apps"),
    categories: z
      .array(z.object({ path: categoryPath, seconds }, "Categoría inválida"), "Categorías inválidas")
      .max(500, "Demasiadas categorías"),
  },
  "Cuerpo inválido"
);

export type UsageApp = { name: string; seconds: number };
export type UsageCategory = { path: string[]; seconds: number };

export type UsageDayInput = {
  measuredAt: Date;
  totalSeconds: number;
  unlocks: number | null;
  apps: UsageApp[];
  categories: UsageCategory[];
};

export type BodyResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; field: string | null };

function firstIssue(error: z.ZodError): { ok: false; error: string; field: string | null } {
  const issue = error.issues[0];
  const key = issue.path[0];
  return { ok: false, error: issue.message, field: typeof key === "string" ? key : null };
}

// The upload body for `date` (already in the window) and `device`. `nowMs` is
// the server clock, passed in so tests control it.
export function parseUsageDayBody(
  body: unknown,
  device: UsageDeviceParam,
  date: Date,
  nowMs: number
): BodyResult<UsageDayInput> {
  const parsed = usageDayBody.safeParse(body);
  if (!parsed.success) return firstIssue(parsed.error);
  const data = parsed.data;

  const measuredAt = new Date(data.measuredAt);
  const dayStart = zonedTimeToUtc(toDateKey(date), 0).getTime();
  if (measuredAt.getTime() < dayStart || measuredAt.getTime() > nowMs + MEASURED_AT_SKEW_MS) {
    return { ok: false, error: "measuredAt fuera de rango", field: "measuredAt" };
  }

  const unlocks = data.unlocks ?? null;
  if (device === "pc" && unlocks !== null) {
    return { ok: false, error: "Desbloqueos solo aplica al celular", field: "unlocks" };
  }

  return {
    ok: true,
    data: {
      measuredAt,
      totalSeconds: data.totalSeconds,
      unlocks,
      apps: data.apps.map(({ name, seconds }) => ({ name, seconds })),
      categories: data.categories.map(({ path, seconds }) => ({ path, seconds })),
    },
  };
}

export type UsageRule = { path: string[]; regex: string; ignoreCase: boolean };

const RULES_COUNT_ERROR = "Debe haber de 1 a 300 reglas";

// The server never compiles the regexes: whoever uses them skips invalid ones.
export const usageRulesBody = z.object(
  {
    rules: z
      .array(
        z.object(
          {
            path: categoryPath,
            regex: z.string("Regla inválida").min(1, "Regla inválida").max(500, "Regla inválida"),
            ignoreCase: z.boolean("Regla inválida"),
          },
          "Regla inválida"
        ),
        RULES_COUNT_ERROR
      )
      .min(1, RULES_COUNT_ERROR)
      .max(300, RULES_COUNT_ERROR),
  },
  "Cuerpo inválido"
);

export function parseUsageRulesBody(body: unknown): BodyResult<UsageRule[]> {
  const parsed = usageRulesBody.safeParse(body);
  if (!parsed.success) return firstIssue(parsed.error);
  return {
    ok: true,
    data: parsed.data.rules.map(({ path, regex, ignoreCase }) => ({ path, regex, ignoreCase })),
  };
}
