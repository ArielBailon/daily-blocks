import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { readAuthConfig } from "./config";

// The only module that knows how a session is represented. Swapping it for
// Auth.js later means changing these exports, not their callers.

export const SESSION_COOKIE = "db_session";
export const SESSION_MAX_AGE_S = 30 * 24 * 60 * 60;
const VERSION = 1;

type Payload = { v: number; iat: number; exp: number };

function sign(data: string, secret: string): string {
  return createHmac("sha256", secret).update(data).digest("base64url");
}

// Compares fixed-length digests so neither content nor length short-circuits.
export function safeEqual(a: string, b: string): boolean {
  const da = createHash("sha256").update(a).digest();
  const db = createHash("sha256").update(b).digest();
  return timingSafeEqual(da, db);
}

export function signSession(secret: string, nowMs: number): string {
  const iat = Math.floor(nowMs / 1000);
  const payload: Payload = { v: VERSION, iat, exp: iat + SESSION_MAX_AGE_S };
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${data}.${sign(data, secret)}`;
}

export function verifySession(token: string | undefined, secret: string, nowMs: number): boolean {
  if (!token) return false;
  const dot = token.indexOf(".");
  if (dot <= 0 || dot !== token.lastIndexOf(".")) return false;
  const data = token.slice(0, dot);
  if (!safeEqual(token.slice(dot + 1), sign(data, secret))) return false;
  try {
    const payload = JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as Partial<Payload>;
    return (
      payload.v === VERSION &&
      typeof payload.exp === "number" &&
      payload.exp > Math.floor(nowMs / 1000)
    );
  } catch {
    return false;
  }
}

// True when the cookie value is a valid, unexpired session. Fails closed when
// SESSION_SECRET is missing.
export function readSession(cookieValue: string | undefined, nowMs = Date.now()): boolean {
  const { sessionSecret } = readAuthConfig();
  return sessionSecret !== null && verifySession(cookieValue, sessionSecret, nowMs);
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

export function createSessionCookie(secret: string, nowMs = Date.now()): CookieSpec {
  return { ...baseCookie(), value: signSession(secret, nowMs), maxAge: SESSION_MAX_AGE_S };
}

export function clearSessionCookie(): CookieSpec {
  return { ...baseCookie(), value: "", maxAge: 0 };
}
