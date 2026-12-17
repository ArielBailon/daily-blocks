// Pure helpers for splitting a day into 30-minute blocks. Times are "HH:MM" (24h).

export const BLOCK_MINUTES = 30;

// Range boundaries must fall on :00 or :30.
export const TIME_PATTERN = /^([01]\d|2[0-3]):(00|30)$/;

export function toMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

export function fromMinutes(total: number): string {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

// Block start times covering [start, end]: both ends are included, so the last
// block starts at the end time.
export function buildBlockTimes(start: string, end: string): string[] {
  const times: string[] = [];
  const last = toMinutes(end);
  for (let t = toMinutes(start); t <= last; t += BLOCK_MINUTES) {
    times.push(fromMinutes(t));
  }
  return times;
}

export function isValidRange(start: string, end: string): boolean {
  return (
    TIME_PATTERN.test(start) &&
    TIME_PATTERN.test(end) &&
    toMinutes(start) < toMinutes(end)
  );
}

export function isOnTheHour(time: string): boolean {
  return time.endsWith(":00");
}

// Block `start` covers [start, start + 30 min). `next` follows the current
// block, or is the first later block when none is current (a gap, before the
// first block). Blocks must be ordered by start time.
export function findCurrentAndNext<T extends { startTime: string }>(
  blocks: T[],
  minutes: number
): { current: T | null; next: T | null } {
  const index = blocks.findIndex((b) => {
    const start = toMinutes(b.startTime);
    return start <= minutes && minutes < start + BLOCK_MINUTES;
  });
  if (index !== -1) {
    return { current: blocks[index], next: blocks[index + 1] ?? null };
  }
  const next = blocks.find((b) => toMinutes(b.startTime) > minutes);
  return { current: null, next: next ?? null };
}

// Start-at-Now rule (38c): how many leading blocks fold away on today's list
// so the first visible row is the block just before the current one. With no
// current block it anchors on the next one; after the last block only the last
// stays. Blocks must be ordered by start time.
export function foldCount<T extends { startTime: string }>(
  blocks: T[],
  minutes: number
): number {
  const { current, next } = findCurrentAndNext(blocks, minutes);
  const anchor = current ?? next;
  const index = anchor ? blocks.indexOf(anchor) : blocks.length;
  return Math.max(0, index - 1);
}

// React key for a Hoy row: the block id plus the text and tag the server sent.
// Generating a day again fills empty blocks in place (same id), so only those
// rows get a new key and remount with the new content; the rest keep their
// local state (13b).
export function blockRowKey(block: {
  id: number;
  activity: string;
  tag: string | null;
}): string {
  return JSON.stringify([block.id, block.activity, block.tag]);
}
