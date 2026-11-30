// QStash free tier: 1,000 messages per day. Warn once per day past this mark.
export const DAILY_WARN_THRESHOLD = 500;
export const DAILY_LIMIT = 1000;

// True only on the publish that crosses the threshold, so the log warns once.
export function crossedWarnThreshold(newCount: number, threshold = DAILY_WARN_THRESHOLD): boolean {
  return newCount === threshold + 1;
}

// UTC calendar day (midnight) for the counter row.
export function utcDay(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}
