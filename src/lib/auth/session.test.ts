import { describe, expect, it } from "vitest";
import { createHmac } from "node:crypto";
import {
  SESSION_MAX_AGE_S,
  issueSession,
  safeEqual,
  verifySession,
} from "./session";

const SECRET = "a".repeat(32);
const NOW = Date.UTC(2026, 10, 30, 12);

describe("session token", () => {
  it("verifies a fresh token", () => {
    expect(verifySession(issueSession(SECRET, 1, NOW).token, SECRET, 1, NOW + 1000)).toBe(true);
  });

  it("expires after 30 days", () => {
    const token = issueSession(SECRET, 1, NOW).token;
    expect(verifySession(token, SECRET, 1, NOW + (SESSION_MAX_AGE_S - 1) * 1000)).toBe(true);
    expect(verifySession(token, SECRET, 1, NOW + SESSION_MAX_AGE_S * 1000)).toBe(false);
  });

  it("rejects a token signed with another secret", () => {
    expect(verifySession(issueSession("b".repeat(32), 1, NOW).token, SECRET, 1, NOW)).toBe(false);
  });

  it("rejects a tampered payload", () => {
    const [, sig] = issueSession(SECRET, 1, NOW).token.split(".");
    const forged = Buffer.from(
      JSON.stringify({ v: 1, iat: 0, exp: 9_999_999_999 })
    ).toString("base64url");
    expect(verifySession(`${forged}.${sig}`, SECRET, 1, NOW)).toBe(false);
  });

  it.each([undefined, "", "abc", "a.b.c", ".sig"])("rejects the malformed token %s", (t) => {
    expect(verifySession(t, SECRET, 1, NOW)).toBe(false);
  });

  it("compares strings of any length safely", () => {
    expect(safeEqual("token", "token")).toBe(true);
    expect(safeEqual("token", "tokens")).toBe(false);
  });
});

// Signs an arbitrary payload the way session.ts does, to build legacy tokens.
function signPayload(payload: object, secret = SECRET): string {
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${data}.${createHmac("sha256", secret).update(data).digest("base64url")}`;
}

describe("session version", () => {
  it("accepts a token issued with the current version", () => {
    expect(verifySession(issueSession(SECRET, 3, NOW).token, SECRET, 3, NOW)).toBe(true);
  });

  it("rejects a token issued with another version (revoked)", () => {
    const token = issueSession(SECRET, 1, NOW).token;
    expect(verifySession(token, SECRET, 2, NOW)).toBe(false);
  });

  it("treats a token without sv (pre-41 cookie) as version 1", () => {
    const iat = Math.floor(NOW / 1000);
    const legacy = signPayload({ v: 1, iat, exp: iat + SESSION_MAX_AGE_S });
    expect(verifySession(legacy, SECRET, 1, NOW)).toBe(true);
    expect(verifySession(legacy, SECRET, 2, NOW)).toBe(false);
  });
});

describe("issueSession", () => {
  it("returns the token and its expiry as UTC ISO 8601, 30 days later", () => {
    const now = Date.UTC(2026, 11, 10, 15, 0, 0, 750);
    const { token, expiresAt } = issueSession(SECRET, 1, now);
    expect(expiresAt).toBe("2027-01-09T15:00:00.000Z");
    expect(verifySession(token, SECRET, 1, now)).toBe(true);
    const expMs = Date.parse(expiresAt);
    expect(verifySession(token, SECRET, 1, expMs - 1000)).toBe(true);
    expect(verifySession(token, SECRET, 1, expMs)).toBe(false);
  });
});
