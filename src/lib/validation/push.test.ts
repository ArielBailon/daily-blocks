import { describe, expect, it } from "vitest";
import { notificationSettingsInput } from "./push";

const ok = (v: unknown) => notificationSettingsInput.safeParse(v).success;

describe("notificationSettingsInput", () => {
  it("lead 0..60 whole minutes", () => {
    for (const v of [0, 5, 60]) expect(ok({ blockLeadMin: v })).toBe(true);
    for (const v of [-1, 61, 2.5]) expect(ok({ blockLeadMin: v })).toBe(false);
  });

  it("muted tags: known and without duplicates", () => {
    expect(ok({ mutedTags: [] })).toBe(true);
    expect(ok({ mutedTags: ["DEEP", "GYM"] })).toBe(true);
    expect(ok({ mutedTags: ["NAP"] })).toBe(false);
    expect(ok({ mutedTags: ["GYM", "GYM"] })).toBe(false);
  });

  it("time zone: IANA names only", () => {
    expect(ok({ timeZone: "Europe/Madrid" })).toBe(true);
    expect(ok({ timeZone: "America/Guayaquil" })).toBe(true);
    expect(ok({ timeZone: "Mars/Olympus" })).toBe(false);
    expect(ok({ timeZone: "" })).toBe(false);
  });

  it("rejects empty and unknown keys", () => {
    expect(ok({})).toBe(false);
    expect(ok({ foo: 1 })).toBe(false);
  });
});
