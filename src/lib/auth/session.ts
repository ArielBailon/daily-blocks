import { createHash, createHmac, timingSafeEqual } from "node:crypto";

// The only module that knows how a session is represented. Swapping it for
// Auth.js later means changing these exports, not their callers.

export const SESSION_COOKIE = "db_session";
export const SESSION_MAX_AGE_S = 30 * 24 * 60 * 60;
const VERSION = 1;

// v: token format. sv: SESSION_VERSION at issue time (absent = 1, as in the
// cookies issued before feature 41).
type Payload = { v: number; sv?: number; iat: number; exp: number };

export type IssuedSession = { token: string; expiresAt: string };

function sign(data: string, secret: string): string {
  return createHmac("sha256", secret).update(data).digest("base64url");
}

// Compares fixed-length digests so neither content nor length short-circuits.
export function safeEqual(a: string, b: string): boolean {
  const da = createHash("sha256").update(a).digest();
  const db = createHash("sha256").update(b).digest();
  return timingSafeEqual(da, db);
}

// The same token is the web cookie value and the native Bearer token.
export function issueSession(secret: string, sessionVersion: number, nowMs: number): IssuedSession {
  const iat = Math.floor(nowMs / 1000);
  const payload: Payload = { v: VERSION, sv: sessionVersion, iat, exp: iat + SESSION_MAX_AGE_S };
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return {
    token: `${data}.${sign(data, secret)}`,
    expiresAt: new Date(payload.exp * 1000).toISOString(),
  };
}

export function verifySession(
  token: string | null | undefined,
  secret: string,
  sessionVersion: number,
  nowMs: number
): boolean {
  if (!token) return false;
  const dot = token.indexOf(".");
  if (dot <= 0 || dot !== token.lastIndexOf(".")) return false;
  const data = token.slice(0, dot);
  if (!safeEqual(token.slice(dot + 1), sign(data, secret))) return false;
  try {
    const payload = JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as Partial<Payload>;
    return (
      payload.v === VERSION &&
      (payload.sv ?? 1) === sessionVersion &&
      typeof payload.exp === "number" &&
      payload.exp > Math.floor(nowMs / 1000)
    );
  } catch {
    return false;
  }
}

type CookieSpec = {
  name: string;
  value: string;
  httpOnly: true;
  sameSite: "lax";
  secure: boolean;
  path: "/";
  maxAge: number;
};

const baseCookie = () => ({
  name: SESSION_COOKIE,
  httpOnly: true as const,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/" as const,
});

export function createSessionCookie(token: string): CookieSpec {
  return { ...baseCookie(), value: token, maxAge: SESSION_MAX_AGE_S };
}

export function clearSessionCookie(): CookieSpec {
  return { ...baseCookie(), value: "", maxAge: 0 };
}
