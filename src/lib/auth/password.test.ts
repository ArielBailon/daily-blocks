import { describe, expect, it } from "vitest";
import { hashPassword, parsePasswordHash, verifyPassword } from "./password";

describe("password hashing", () => {
  it("accepts the right password and rejects a wrong one", async () => {
    const stored = parsePasswordHash(await hashPassword("correct horse"));
    expect(stored).not.toBeNull();
    expect(await verifyPassword("correct horse", stored!)).toBe(true);
    expect(await verifyPassword("wrong horse", stored!)).toBe(false);
  });

  it("uses a colon format without $ and a random salt", async () => {
    const a = await hashPassword("x");
    const b = await hashPassword("x");
    expect(a).toMatch(/^scrypt:16384:8:1:[\w-]+:[\w-]+$/);
    expect(a).not.toContain("$");
    expect(a).not.toBe(b);
  });

  it.each([
    undefined,
    "",
    "bcrypt:16384:8:1:c2FsdHNhbHQ:aGFzaGhhc2hoYXNoaGFzaA",
    "scrypt:16384:8:1:c2FsdHNhbHQ",
    "scrypt:1000:8:1:c2FsdHNhbHQ:aGFzaGhhc2hoYXNoaGFzaA",
    "scrypt:16384:0:1:c2FsdHNhbHQ:aGFzaGhhc2hoYXNoaGFzaA",
    "scrypt:16384:8:1::aGFzaGhhc2hoYXNoaGFzaA",
  ])("rejects the malformed hash %s", (raw) => {
    expect(parsePasswordHash(raw)).toBeNull();
  });
});
