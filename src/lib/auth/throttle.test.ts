import { describe, expect, it } from "vitest";
import { LOCK_MS, WINDOW_MS, afterFailure, checkThrottle, type ThrottleRow } from "./throttle";

const T0 = new Date(Date.UTC(2026, 10, 30, 12));
const at = (ms: number) => new Date(T0.getTime() + ms);

function failTimes(n: number, stepMs = 1000): ThrottleRow | null {
  let row: ThrottleRow | null = null;
  for (let i = 0; i < n; i++) row = afterFailure(row, at(i * stepMs));
  return row;
}

describe("login throttle", () => {
  it("allows up to 4 failures", () => {
    const row = failTimes(4);
    expect(row?.failures).toBe(4);
    expect(checkThrottle(row, at(5000))).toEqual({ locked: false });
  });

  it("locks on the 5th failure for 15 minutes", () => {
    const row = failTimes(5);
    expect(row?.lockedUntil?.getTime()).toBe(at(4000).getTime() + LOCK_MS);
    expect(checkThrottle(row, at(4000))).toEqual({ locked: true, retryAfterMin: 15 });
    expect(checkThrottle(row, at(4000 + LOCK_MS - 61_000))).toEqual({
      locked: true,
      retryAfterMin: 2,
    });
  });

  it("unlocks after the lock and starts a fresh window", () => {
    const row = failTimes(5);
    const after = at(4000 + LOCK_MS);
    expect(checkThrottle(row, after)).toEqual({ locked: false });
    expect(afterFailure(row, after)).toEqual({ failures: 1, windowStart: after, lockedUntil: null });
  });

  it("restarts the count when the window expires", () => {
    const row = failTimes(3);
    const later = at(WINDOW_MS + 1);
    expect(afterFailure(row, later)).toEqual({ failures: 1, windowStart: later, lockedUntil: null });
  });

  it("does not lock when there is no row (success clears it)", () => {
    expect(checkThrottle(null, T0)).toEqual({ locked: false });
  });
});
