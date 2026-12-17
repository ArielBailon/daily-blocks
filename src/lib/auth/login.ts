import { prisma } from "@/lib/prisma";
import { isAuthConfigured, readAuthConfig } from "./config";
import { verifyPassword } from "./password";
import { issueSession, type IssuedSession } from "./session";
import { afterFailure, checkThrottle, type ThrottleRow } from "./throttle";

export type LoginResult =
  | { ok: true; session: IssuedSession }
  | { ok: false; code: "INVALID" }
  | { ok: false; code: "LOCKED"; retryAfterMin: number }
  | { ok: false; code: "NOT_CONFIGURED" };

// Rate-limit key: the client IP Vercel puts first in x-forwarded-for.
export function clientKey(request: Request): string {
  const first = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return first ? first.slice(0, 100) : "unknown";
}

// Stores this attempt as a failure before the password is checked, so attempts
// sent at once all count. The write only applies to the row as it was read; when
// another attempt got there first, it reads again. That ends by itself: each lost
// round is a counted attempt, and MAX_FAILURES of them lock the key.
async function countAttempt(key: string, now: Date): Promise<{ allowed: boolean; row: ThrottleRow }> {
  while (true) {
    const row = await prisma.loginThrottle.findUnique({ where: { key } });
    if (row && checkThrottle(row, now).locked) return { allowed: false, row };
    const next = afterFailure(row, now);
    const { count } = row
      ? await prisma.loginThrottle.updateMany({
          where: { key, failures: row.failures, windowStart: row.windowStart },
          data: next,
        })
      : await prisma.loginThrottle.createMany({ data: { key, ...next }, skipDuplicates: true });
    if (count === 1) return { allowed: true, row: next };
  }
}

export async function attemptLogin(
  password: string,
  key: string,
  now = new Date()
): Promise<LoginResult> {
  const config = readAuthConfig();
  if (!isAuthConfigured(config)) return { ok: false, code: "NOT_CONFIGURED" };

  const { allowed, row } = await countAttempt(key, now);
  if (allowed && (await verifyPassword(password, config.passwordHash!))) {
    await prisma.loginThrottle.deleteMany({ where: { key } });
    return {
      ok: true,
      session: issueSession(config.sessionSecret!, config.sessionVersion!, now.getTime()),
    };
  }

  const check = checkThrottle(row, now);
  return check.locked
    ? { ok: false, code: "LOCKED", retryAfterMin: check.retryAfterMin }
    : { ok: false, code: "INVALID" };
}
