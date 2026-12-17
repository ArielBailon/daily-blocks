import { Prisma, type UsageDevice } from "@/generated/prisma/client";
import { toDateKey } from "@/lib/date";
import { prisma } from "@/lib/prisma";
import type {
  UsageApp,
  UsageCategory,
  UsageDayInput,
  UsageDeviceParam,
} from "@/lib/validation/usage";

// Usage time (46a): one row per device and calendar day. Each upload replaces
// the whole day; the newest measuredAt wins, so a late upload (the phone's
// offline queue) never leaves older totals.

const DEVICE: Record<UsageDeviceParam, UsageDevice> = { phone: "PHONE", pc: "PC" };

export type SaveUsageResult = { stored: boolean; updatedAt: Date };

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

export async function saveUsageDay(
  device: UsageDeviceParam,
  date: Date,
  input: UsageDayInput
): Promise<SaveUsageResult> {
  const key = { device: DEVICE[device], date };
  const data = {
    totalSeconds: input.totalSeconds,
    unlocks: input.unlocks,
    apps: input.apps,
    categories: input.categories,
    measuredAt: input.measuredAt,
  };
  // One conditional statement: the stored row is replaced only when it is not
  // newer than this measurement.
  const replaceIfNotNewer = async () =>
    (
      await prisma.usageDay.updateMany({
        where: { ...key, measuredAt: { lte: input.measuredAt } },
        data,
      })
    ).count > 0;

  let stored = await replaceIfNotNewer();
  if (!stored) {
    try {
      await prisma.usageDay.create({ data: { ...key, ...data } });
      stored = true;
    } catch (error) {
      // The row exists (newer), or a concurrent upload created it first.
      if (!isUniqueViolation(error)) throw error;
      stored = await replaceIfNotNewer();
    }
  }

  const row = await prisma.usageDay.findUniqueOrThrow({
    where: { device_date: key },
    select: { updatedAt: true },
  });
  return { stored, updatedAt: row.updatedAt };
}

export type UsageDeviceDto = {
  totalSeconds: number;
  unlocks: number | null;
  apps: UsageApp[];
  categories: UsageCategory[];
  measuredAt: string;
  updatedAt: string;
};

export type UsageDayDto = {
  date: string;
  today: string;
  serverNow: string;
  phone: UsageDeviceDto | null;
  pc: UsageDeviceDto | null;
};

const bySecondsDesc = <T extends { seconds: number }>(list: T[]) =>
  [...list].sort((a, b) => b.seconds - a.seconds);

// One calendar day of both devices, each null when it has no data.
export async function loadUsageDay(date: Date, today: Date, now: Date): Promise<UsageDayDto> {
  const rows = await prisma.usageDay.findMany({ where: { date } });
  const toDto = (device: UsageDevice): UsageDeviceDto | null => {
    const row = rows.find((r) => r.device === device);
    if (!row) return null;
    return {
      totalSeconds: row.totalSeconds,
      unlocks: row.unlocks,
      // Validated on write (src/lib/validation/usage.ts).
      apps: bySecondsDesc(row.apps as UsageApp[]),
      categories: bySecondsDesc(row.categories as UsageCategory[]),
      measuredAt: row.measuredAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  };
  return {
    date: toDateKey(date),
    today: toDateKey(today),
    serverNow: now.toISOString(),
    phone: toDto("PHONE"),
    pc: toDto("PC"),
  };
}
