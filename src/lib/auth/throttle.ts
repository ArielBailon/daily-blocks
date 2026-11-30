// Login rate limiting, as pure decisions over the stored LoginThrottle row.
export const MAX_FAILURES = 5;
export const WINDOW_MS = 15 * 60 * 1000;
export const LOCK_MS = 15 * 60 * 1000;

export type ThrottleRow = {
  failures: number;
  windowStart: Date;
  lockedUntil: Date | null;
};

export type ThrottleCheck = { locked: false } | { locked: true; retryAfterMin: number };

export function checkThrottle(row: ThrottleRow | null, now: Date): ThrottleCheck {
  if (row?.lockedUntil && row.lockedUntil.getTime() > now.getTime()) {
    const ms = row.lockedUntil.getTime() - now.getTime();
    return { locked: true, retryAfterMin: Math.max(1, Math.ceil(ms / 60000)) };
  }
  return { locked: false };
}

// The row to store after a wrong password. A new window starts when there is
// no row, the window expired, or a past lock already ran out.
export function afterFailure(row: ThrottleRow | null, now: Date): ThrottleRow {
  const t = now.getTime();
  const fresh =
    !row ||
    t - row.windowStart.getTime() >= WINDOW_MS ||
    (row.lockedUntil !== null && row.lockedUntil.getTime() <= t);
  const failures = fresh ? 1 : row.failures + 1;
  return {
    failures,
    windowStart: fresh ? now : row.windowStart,
    lockedUntil: failures >= MAX_FAILURES ? new Date(t + LOCK_MS) : null,
  };
}
