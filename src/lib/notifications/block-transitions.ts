// Block notifications (35a): which blocks of a day deserve a notification.
// Pure: no Prisma, no clock, no I/O. Scheduling is 35b.

import type { BlockTag } from "@/lib/block-tags";
import { toMinutes } from "@/lib/blocks";

export type TransitionBlock = { startTime: string; activity: string; tag: BlockTag | null };
export type BlockTransition = { key: string; startTime: string; activity: string; tag: BlockTag | null };

// Stable per day and start time (block ids change when the day is regenerated).
export const blockNotificationKey = (date: string, startTime: string) => `block:${date}:${startTime}`;

const normalizeText = (text: string) => text.trim().replace(/\s+/g, " ").toLowerCase();

// What counts as "the same activity": the tag when there is one, else the text.
// Null = an empty block (no tag, blank text).
function identity(block: TransitionBlock): string | null {
  if (block.tag !== null) return `tag:${block.tag}`;
  const text = normalizeText(block.activity);
  return text === "" ? null : `text:${text}`;
}

// One transition for the first non-empty block of the day and for every later
// non-empty block whose activity differs from the previous non-empty one.
// Empty blocks are skipped and do not break a run.
export function blockTransitions(date: string, blocks: TransitionBlock[]): BlockTransition[] {
  const ordered = [...blocks].sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime));
  const out: BlockTransition[] = [];
  let previous: string | null = null;
  for (const block of ordered) {
    const id = identity(block);
    if (id === null || id === previous) continue;
    previous = id;
    out.push({
      key: blockNotificationKey(date, block.startTime),
      startTime: block.startTime,
      activity: block.activity.trim(),
      tag: block.tag,
    });
  }
  return out;
}
