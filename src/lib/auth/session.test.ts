import { describe, expect, it } from "vitest";
import { SESSION_MAX_AGE_S, safeEqual, signSession, verifySession } from "./session";

const SECRET = "a".repeat(32);
const NOW = Date.UTC(2026, 10, 30, 12);

describe("session token", () => {
  it("verifies a fresh token", () => {
    expect(verifySession(signSession(SECRET, NOW), SECRET, NOW + 1000)).toBe(true);
  });

  it("expires after 30 days", () => {
    const token = signSession(SECRET, NOW);
    expect(verifySession(token, SECRET, NOW + (SESSION_MAX_AGE_S - 1) * 1000)).toBe(true);
    expect(verifySession(token, SECRET, NOW + SESSION_MAX_AGE_S * 1000)).toBe(false);
  });

  it("rejects a token signed with another secret", () => {
    expect(verifySession(signSession("b".repeat(32), NOW), SECRET, NOW)).toBe(false);
  });

  it("rejects a tampered payload", () => {
    const [, sig] = signSession(SECRET, NOW).split(".");
    const forged = Buffer.from(
      JSON.stringify({ v: 1, iat: 0, exp: 9_999_999_999 })
    ).toString("base64url");
    expect(verifySession(`${forged}.${sig}`, SECRET, NOW)).toBe(false);
  });

  it.each([undefined, "", "abc", "a.b.c", ".sig"])("rejects the malformed token %s", (t) => {
    expect(verifySession(t, SECRET, NOW)).toBe(false);
  });

  it("compares strings of any length safely", () => {
    expect(safeEqual("token", "token")).toBe(true);
    expect(safeEqual("token", "tokens")).toBe(false);
  });
});
