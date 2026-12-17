import { describe, expect, it } from "vitest";
import { isAuthConfigured, parseSessionVersion, readAuthConfig } from "./config";

describe("readAuthConfig: USAGE_PC_TOKEN (46a)", () => {
  const env = (value: string | undefined) =>
    ({ USAGE_PC_TOKEN: value }) as unknown as NodeJS.ProcessEnv;

  it("keeps a token of 32 or more characters, trimmed", () => {
    expect(readAuthConfig(env("t".repeat(32))).usageToken).toBe("t".repeat(32));
    expect(readAuthConfig(env(` ${"t".repeat(40)} `)).usageToken).toBe("t".repeat(40));
  });

  it.each([undefined, "", "   ", "t".repeat(31)])("is off for %s", (value) => {
    expect(readAuthConfig(env(value)).usageToken).toBeNull();
  });
});

describe("parseSessionVersion", () => {
  it.each([undefined, "", "  "])("defaults %s to 1", (raw) => {
    expect(parseSessionVersion(raw)).toBe(1);
  });

  it.each([
    ["1", 1],
    ["2", 2],
    [" 17 ", 17],
  ])("reads %s", (raw, expected) => {
    expect(parseSessionVersion(raw)).toBe(expected);
  });

  it.each(["0", "-1", "1.5", "abc", "1e3", "2x", "9999999999"])("rejects %s", (raw) => {
    expect(parseSessionVersion(raw)).toBeNull();
  });
});

describe("isAuthConfigured", () => {
  const env = {
    APP_PASSWORD_HASH: "scrypt:16384:8:1:c2FsdHNhbHQ:aGFzaGhhc2hoYXNoaGFzaA",
    SESSION_SECRET: "s".repeat(32),
  } as unknown as NodeJS.ProcessEnv;

  it("is configured with SESSION_VERSION unset (defaults to 1)", () => {
    const config = readAuthConfig(env);
    expect(config.sessionVersion).toBe(1);
    expect(isAuthConfigured(config)).toBe(true);
  });

  it("fails closed when SESSION_VERSION is invalid", () => {
    expect(readAuthConfig({ ...env, SESSION_VERSION: "abc" }).sessionVersion).toBeNull();
    expect(isAuthConfigured(readAuthConfig({ ...env, SESSION_VERSION: "abc" }))).toBe(false);
  });
});
