import { parseDateKey, toDateKey } from "@/lib/date";
import { prisma } from "@/lib/prisma";
import { getNotificationSettings } from "./block-settings";
import { syncDayBlockPushes, type BlockSyncDeps } from "./block-sync";
import { readVapidConfig } from "./config";
import { pushScheduler } from "./scheduler-config";

// Real dependencies of the block-notification sync (35b), like rest-push.ts.
export const blockSyncDeps: BlockSyncDeps = {
  configured: () => readVapidConfig() !== null,
  loadDay: async (date) => {
    const plan = await prisma.dailyPlan.findUnique({
      where: { date: parseDateKey(date)! },
      select: { closed: true, blocks: { select: { startTime: true, activity: true, tag: true } } },
    });
    return plan && { closed: plan.closed, blocks: plan.blocks };
  },
  settings: getNotificationSettings,
  listScheduled: (prefix) => pushScheduler.listScheduled(prefix),
  schedule: (key, sendAt, payload) => pushScheduler.schedule(key, sendAt, payload),
  cancel: (key) => pushScheduler.cancel(key),
  now: () => new Date(),
};

// After a day was generated or edited. Never throws.
export const syncBlockPushes = (date: string) => syncDayBlockPushes(blockSyncDeps, date);

// After the settings changed: today and every later day that has a plan.
export async function syncUpcomingBlockPushes(today: Date): Promise<void> {
  const plans = await prisma.dailyPlan.findMany({
    where: { date: { gte: today } },
    select: { date: true },
  });
  for (const plan of plans) await syncBlockPushes(toDateKey(plan.date));
}
