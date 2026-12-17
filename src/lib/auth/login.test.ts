import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ThrottleRow } from "./throttle";

// In-memory LoginThrottle. Every call yields first, so parallel logins
// interleave like separate requests; each write is atomic, as in the database.
const db = vi.hoisted(() => ({
  rows: new Map<string, { key: string } & ThrottleRow>(),
  error: null as Error | null,
}));

vi.mock("@/lib/prisma", () => {
  type Row = { key: string } & ThrottleRow;
  const turn = async () => {
    await new Promise((r) => setImmediate(r));
    if (db.error) throw db.error;
  };
  return {
    prisma: {
      loginThrottle: {
        findUnique: async ({ where }: { where: { key: string } }) => {
          await turn();
          const row = db.rows.get(where.key);
          return row ? { ...row } : null;
        },
        createMany: async ({ data }: { data: Row }) => {
          await turn();
          if (db.rows.has(data.key)) return { count: 0 };
          db.rows.set(data.key, { ...data });
          return { count: 1 };
        },
        updateMany: async ({
          where,
          data,
        }: {
          where: { key: string; failures: number; windowStart: Date };
          data: ThrottleRow;
        }) => {
          await turn();
          const row = db.rows.get(where.key);
          const same =
            row?.failures === where.failures &&
            row.windowStart.getTime() === where.windowStart.getTime();
          if (!row || !same) return { count: 0 };
          db.rows.set(where.key, { ...row, ...data });
          return { count: 1 };
        },
        deleteMany: async ({ where }: { where: { key: string } }) => {
          await turn();
          return { count: db.rows.delete(where.key) ? 1 : 0 };
        },
      },
    },
  };
});

vi.mock("./password", async (original) => ({
  ...(await original<typeof import("./password")>()),
  verifyPassword: vi.fn(async (password: string) => {
    await new Promise((r) => setTimeout(r, 5));
    return password === "right";
  }),
}));

import { attemptLogin } from "./login";
import { verifyPassword } from "./password";
import { LOCK_MS, MAX_FAILURES } from "./throttle";

const NOW = new Date(Date.UTC(2026, 11, 17, 12));
const KEY = "203.0.113.1";

const wrongAtOnce = async (n: number, now = NOW) => {
  const results = await Promise.all(Array.from({ length: n }, () => attemptLogin("wrong", KEY, now)));
  const codes = results.map((r) => (r.ok ? "OK" : r.code));
  return {
    invalid: codes.filter((c) => c === "INVALID").length,
    locked: codes.filter((c) => c === "LOCKED").length,
  };
};

const setFailures = (failures: number) =>
  db.rows.set(KEY, {
    key: KEY,
    failures,
    windowStart: NOW,
    lockedUntil: failures >= MAX_FAILURES ? new Date(NOW.getTime() + LOCK_MS) : null,
  });

beforeEach(() => {
  db.rows.clear();
  db.error = null;
  vi.mocked(verifyPassword).mockClear();
  vi.stubEnv("APP_PASSWORD_HASH", "scrypt:16384:8:1:c2FsdHNhbHQ:aGFzaGhhc2hoYXNoaGFzaA");
  vi.stubEnv("SESSION_SECRET", "s".repeat(32));
  vi.stubEnv("SESSION_VERSION", "1");
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("attemptLogin", () => {
  it("checks at most 5 of 20 wrong passwords sent at once", async () => {
    expect(await wrongAtOnce(20)).toEqual({ invalid: 4, locked: 16 });
    expect(verifyPassword).toHaveBeenCalledTimes(5);
    expect(db.rows.get(KEY)).toMatchObject({
      failures: 5,
      lockedUntil: new Date(NOW.getTime() + LOCK_MS),
    });
  });

  it("counts earlier failures: 2 checks left after 3", async () => {
    setFailures(3);
    expect(await wrongAtOnce(20)).toEqual({ invalid: 1, locked: 19 });
    expect(verifyPassword).toHaveBeenCalledTimes(2);
  });

  it("locks on the 5th wrong password in a row", async () => {
    const codes: string[] = [];
    for (let i = 0; i < 5; i++) {
      const r = await attemptLogin("wrong", KEY, NOW);
      codes.push(r.ok ? "OK" : r.code);
    }
    expect(codes).toEqual(["INVALID", "INVALID", "INVALID", "INVALID", "LOCKED"]);
  });

  it("does not check the password while locked, even the right one", async () => {
    setFailures(5);
    expect(await attemptLogin("right", KEY, NOW)).toEqual({
      ok: false,
      code: "LOCKED",
      retryAfterMin: 15,
    });
    expect(verifyPassword).not.toHaveBeenCalled();
  });

  it("lets the right password in after 4 failures and clears the count", async () => {
    setFailures(4);
    expect((await attemptLogin("right", KEY, NOW)).ok).toBe(true);
    expect(db.rows.has(KEY)).toBe(false);
  });

  it("starts a new window after the lock and counts every parallel failure", async () => {
    setFailures(5);
    const later = new Date(NOW.getTime() + LOCK_MS);
    expect(await wrongAtOnce(3, later)).toEqual({ invalid: 3, locked: 0 });
    expect(db.rows.get(KEY)).toMatchObject({ failures: 3, windowStart: later, lockedUntil: null });
  });

  it("keeps clients apart", async () => {
    setFailures(5);
    expect((await attemptLogin("right", "203.0.113.2", NOW)).ok).toBe(true);
    expect(db.rows.get(KEY)?.failures).toBe(5);
  });

  it("does not swallow a database error", async () => {
    db.error = new Error("connection lost");
    await expect(attemptLogin("right", KEY, NOW)).rejects.toThrow("connection lost");
    expect(verifyPassword).not.toHaveBeenCalled();
  });
});
