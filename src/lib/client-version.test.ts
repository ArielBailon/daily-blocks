import { describe, expect, it } from "vitest";
import { isOutdatedClient, parseMinVersion, upgradeRequiredBody } from "./client-version";

describe("parseMinVersion", () => {
  it("is null without a value", () => {
    expect(parseMinVersion(undefined)).toBeNull();
    expect(parseMinVersion("")).toBeNull();
    expect(parseMinVersion("   ")).toBeNull();
  });

  it("reads a positive integer, trimmed", () => {
    expect(parseMinVersion("12")).toBe(12);
    expect(parseMinVersion(" 3 ")).toBe(3);
  });

  it.each(["0", "abc", "1.5", "-2", "12a"])("is null for %j", (raw) => {
    expect(parseMinVersion(raw)).toBeNull();
  });
});

describe("isOutdatedClient", () => {
  it("is false without a header or without a minimum", () => {
    expect(isOutdatedClient(null, 12)).toBe(false);
    expect(isOutdatedClient("android/3", null)).toBe(false);
  });

  it("is true below the minimum", () => {
    expect(isOutdatedClient("android/11", 12)).toBe(true);
  });

  it("is false at or above the minimum", () => {
    expect(isOutdatedClient("android/12", 12)).toBe(false);
    expect(isOutdatedClient("android/40", 12)).toBe(false);
  });

  it.each(["ios/3", "android/abc", "android/", "android/3 ", " android/3", "Android/3", "android/3.1"])(
    "ignores the header %j",
    (header) => {
      expect(isOutdatedClient(header, 12)).toBe(false);
    }
  );
});

describe("upgradeRequiredBody", () => {
  it("carries the code and the minimum", () => {
    expect(upgradeRequiredBody(12)).toEqual({
      error: "Esta versión de Kairos ya no es compatible. Instala la última versión.",
      code: "UPGRADE_REQUIRED",
      minVersion: 12,
    });
  });
});
