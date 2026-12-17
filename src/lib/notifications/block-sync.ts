// Block notifications (35b): bring one day's pending pushes in line with its
// blocks. Dependencies are injected so the logic is testable; the real ones are
// in block-sync-deps.ts. Best effort: never throws.

import type { TransitionBlock } from "./block-transitions";
import { planBlockPushes, type NotificationSettingsValues } from "./block-pushes";
import { pushPayload, type PushPayload, type PushPayloadInput } from "./payload";

export type BlockSyncDeps = {
  configured: () => boolean;
  loadDay: (date: string) => Promise<{ closed: boolean; blocks: TransitionBlock[] } | null>;
  settings: () => Promise<NotificationSettingsValues>;
  // SCHEDULED records whose key starts with the prefix. Without a
  // providerMessageId the provider never confirmed the message.
  listScheduled: (
    prefix: string
  ) => Promise<{ key: string; sendAt: Date; payload: PushPayload; providerMessageId: string | null }[]>;
  schedule: (key: string, sendAt: Date, payload: PushPayloadInput) => Promise<unknown>;
  cancel: (key: string) => Promise<unknown>;
  now: () => Date;
};

export type BlockSyncResult = { scheduled: number; unchanged: number; cancelled: number } | null;

// Order-independent JSON (Postgres jsonb does not keep key order).
const stable = (value: unknown): string =>
  JSON.stringify(value, (_k, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)))
      : v
  );

export async function syncDayBlockPushes(deps: BlockSyncDeps, date: string): Promise<BlockSyncResult> {
  try {
    if (!deps.configured()) return null;
    const prefix = `block:${date}:`;
    const [day, settings, scheduled] = await Promise.all([
      deps.loadDay(date),
      deps.settings(),
      deps.listScheduled(prefix),
    ]);
    // A closed or missing day keeps nothing pending.
    const blocks = day && !day.closed ? day.blocks : [];
    const { schedule, cancel } = planBlockPushes({
      date,
      blocks,
      settings,
      now: deps.now(),
      scheduledKeys: scheduled.map((s) => s.key),
    });

    // Before scheduling, so a failed publish cannot leave a removed block ringing.
    for (const key of cancel) await deps.cancel(key);

    const current = new Map(scheduled.map((s) => [s.key, s]));
    let unchanged = 0;
    let published = 0;
    for (const push of schedule) {
      const existing = current.get(push.key);
      if (
        existing?.providerMessageId &&
        existing.sendAt.getTime() === push.sendAt.getTime() &&
        stable(existing.payload) === stable(pushPayload.parse(push.payload))
      ) {
        unchanged++;
        continue;
      }
      await deps.schedule(push.key, push.sendAt, push.payload);
      published++;
    }
    return { scheduled: published, unchanged, cancelled: cancel.length };
  } catch (error) {
    console.warn("Could not sync block notifications", error);
    return null;
  }
}

