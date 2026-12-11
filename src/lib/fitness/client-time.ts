// Times sent by an offline client (43): a set's ✓ or the session's end,
// recorded on the phone and synced later. Pure, so it is tested directly.

// Allowance for a phone clock that runs slightly ahead of the server.
export const CLIENT_TIME_MARGIN_MS = 2 * 60_000;

// The client's time when it falls between the session start and now (+ margin),
// capped at now; otherwise null and the caller uses the server's own time.
export function acceptClientTime(
  value: Date | null | undefined,
  startedAt: Date,
  now: Date
): Date | null {
  if (!value) return null;
  const t = value.getTime();
  if (t < startedAt.getTime() || t > now.getTime() + CLIENT_TIME_MARGIN_MS) return null;
  return t > now.getTime() ? now : value;
}
