import type { BlockTag } from "@/lib/block-tags";
import { prisma } from "@/lib/prisma";
import { DEFAULT_NOTIFICATION_SETTINGS, type NotificationSettingsValues } from "./block-pushes";

type Row = { blockLeadMin: number; mutedTags: BlockTag[]; timeZone: string };
const toValues = (row: Row): NotificationSettingsValues => ({
  blockLeadMin: row.blockLeadMin,
  mutedTags: [...row.mutedTags],
  timeZone: row.timeZone,
});

// The single settings row (35b); the defaults when it does not exist yet.
export async function getNotificationSettings(): Promise<NotificationSettingsValues> {
  const row = await prisma.notificationSettings.findUnique({ where: { id: 1 } });
  return row ? toValues(row) : { ...DEFAULT_NOTIFICATION_SETTINGS, mutedTags: [] };
}

export async function updateNotificationSettings(
  changes: Partial<NotificationSettingsValues>
): Promise<NotificationSettingsValues> {
  const row = await prisma.notificationSettings.upsert({
    where: { id: 1 },
    create: { id: 1, ...changes },
    update: changes,
  });
  return toValues(row);
}
