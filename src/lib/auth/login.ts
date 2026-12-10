import { prisma } from "@/lib/prisma";
import { isAuthConfigured, readAuthConfig } from "./config";
import { verifyPassword } from "./password";
import { issueSession, type IssuedSession } from "./session";
import { afterFailure, checkThrottle } from "./throttle";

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

export async function attemptLogin(
  password: string,
  key: string,
  now = new Date()
): Promise<LoginResult> {
  const config = readAuthConfig();
  if (!isAuthConfigured(config)) return { ok: false, code: "NOT_CONFIGURED" };

  const row = await prisma.loginThrottle.findUnique({ where: { key } });
  const check = checkThrottle(row, now);
  if (check.locked) return { ok: false, code: "LOCKED", retryAfterMin: check.retryAfterMin };

  if (await verifyPassword(password, config.passwordHash!)) {
    await prisma.loginThrottle.deleteMany({ where: { key } });
    return {
      ok: true,
      session: issueSession(config.sessionSecret!, config.sessionVersion!, now.getTime()),
    };
  }

  const next = afterFailure(row, now);
  await prisma.loginThrottle.upsert({
    where: { key },
    create: { key, ...next },
    update: next,
  });
  const after = checkThrottle(next, now);
  return after.locked
    ? { ok: false, code: "LOCKED", retryAfterMin: after.retryAfterMin }
    : { ok: false, code: "INVALID" };
}
