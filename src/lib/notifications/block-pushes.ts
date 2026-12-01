// Block notifications (35b): what to schedule and cancel for one day. Pure: the
// caller passes the clock, the settings and the currently scheduled keys.

import { BLOCK_TAG_LABELS, type BlockTag } from "@/lib/block-tags";
import { toMinutes } from "@/lib/blocks";
import { zonedTimeToUtcIn } from "@/lib/date";
import type { PushPayloadInput } from "./payload";
import { blockTransitions, type BlockTransition, type TransitionBlock } from "./block-transitions";

export type NotificationSettingsValues = {
  blockLeadMin: number; // 0..60; 0 = at the start
  mutedTags: BlockTag[];
  timeZone: string; // IANA; only notifications use it
};

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettingsValues = {
  blockLeadMin: 5,
  mutedTags: [],
  timeZone: "America/Guayaquil",
};

export type PlannedPush = { key: string; sendAt: Date; payload: PushPayloadInput };

// "En 5 min: Gym" / "Ahora: Gym"; the tag label when the text is blank, and the
// tag label as the body when the block has both.
export function blockMessage(t: BlockTransition, leadMin: number): PushPayloadInput {
  const label = t.tag ? BLOCK_TAG_LABELS[t.tag] : null;
  const what = t.activity !== "" ? t.activity : (label ?? "");
  const title = leadMin === 0 ? `Ahora: ${what}` : `En ${leadMin} min: ${what}`;
  return {
    title: title.slice(0, 100),
    ...(label && t.activity !== "" && { body: label }),
    url: "/",
    tag: "block",
    renotify: true,
  };
}

export function planBlockPushes(input: {
  date: string;
  blocks: TransitionBlock[];
  settings: NotificationSettingsValues;
  now: Date;
  scheduledKeys: string[];
}): { schedule: PlannedPush[]; cancel: string[] } {
  const { date, blocks, settings, now, scheduledKeys } = input;
  const muted = new Set(settings.mutedTags);
  const schedule = blockTransitions(date, blocks)
    .filter((t) => t.tag === null || !muted.has(t.tag))
    .map((t) => ({
      key: t.key,
      sendAt: zonedTimeToUtcIn(settings.timeZone, date, toMinutes(t.startTime) - settings.blockLeadMin),
      payload: blockMessage(t, settings.blockLeadMin),
    }))
    .filter((p) => p.sendAt.getTime() > now.getTime());
  const wanted = new Set(schedule.map((p) => p.key));
  return { schedule, cancel: scheduledKeys.filter((key) => !wanted.has(key)) };
}
