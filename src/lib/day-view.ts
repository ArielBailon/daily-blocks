// The Hoy screen's day (42): shared by the page and GET /api/days/[date].
// Pure: no database access, so it can be tested without a client.

import { parseDateKey, toDateKey } from "@/lib/date";
import type { BlockTag } from "@/lib/block-tags";
import { DEFAULT_END, DEFAULT_START } from "@/lib/default-blocks";

export const INVALID_DATE_ERROR = "Fecha inválida";
export const PAST_DAY_ERROR = "Los días pasados se leen en /api/days?from=&to=";

export type DayParam = { ok: true; date: Date } | { ok: false; error: string };

// `today` or a real YYYY-MM-DD on or after today. The server decides what today is.
export function parseDayParam(raw: string, today: Date): DayParam {
  if (raw === "today") return { ok: true, date: today };
  const date = parseDateKey(raw);
  if (!date) return { ok: false, error: INVALID_DATE_ERROR };
  if (date.getTime() < today.getTime()) return { ok: false, error: PAST_DAY_ERROR };
  return { ok: true, date };
}

type BlockRow = {
  id: number;
  startTime: string;
  activity: string;
  completed: boolean;
  tag: BlockTag | null;
};

type PlanRow = {
  closed: boolean;
  startTime: string;
  endTime: string;
  blocks: BlockRow[];
};

export type DayBlockDto = BlockRow;

export type DayDto = {
  date: string;
  today: string;
  isToday: boolean;
  generated: boolean;
  closed: boolean;
  startTime: string;
  endTime: string;
  blocks: DayBlockDto[];
};

// Blocks keep the plan's order (getDayPlan sorts them by startTime).
export function toDayDto(date: Date, today: Date, plan: PlanRow | null): DayDto {
  return {
    date: toDateKey(date),
    today: toDateKey(today),
    isToday: date.getTime() === today.getTime(),
    generated: plan !== null,
    closed: plan?.closed ?? false,
    startTime: plan?.startTime ?? DEFAULT_START,
    endTime: plan?.endTime ?? DEFAULT_END,
    blocks: (plan?.blocks ?? []).map(({ id, startTime, activity, completed, tag }) => ({
      id,
      startTime,
      activity,
      completed,
      tag,
    })),
  };
}
