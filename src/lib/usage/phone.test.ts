import { describe, expect, it } from "vitest";
import { categorizeName, isUsageDay, unlocksLabel, updatedLabel } from "./phone";

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

describe("updatedLabel", () => {
  it.each([
    [-5 * MIN, "Actualizado ahora"],
    [59_999, "Actualizado ahora"],
    [MIN, "Actualizado hace 1 min"],
    [5 * MIN, "Actualizado hace 5 min"],
    [HOUR - 1, "Actualizado hace 59 min"],
    [2 * HOUR, "Actualizado hace 2 h"],
    [DAY, "Actualizado hace 1 día"],
    [2 * DAY, "Actualizado hace 2 días"],
  ])("%d ms is %s", (ms, label) => {
    expect(updatedLabel(ms)).toBe(label);
  });
});

describe("unlocksLabel", () => {
  it("counts in singular and plural", () => {
    expect(unlocksLabel(0)).toBe("0 desbloqueos");
    expect(unlocksLabel(1)).toBe("1 desbloqueo");
    expect(unlocksLabel(47)).toBe("47 desbloqueos");
  });
});

describe("isUsageDay", () => {
  it.each([
    ["2026-01-05", true],
    ["2026-01-04", true],
    ["2025-12-29", true],
    ["2025-12-28", false],
    ["2026-01-06", false],
  ])("%s on 2026-01-05 is %s", (dateKey, expected) => {
    expect(isUsageDay(dateKey, "2026-01-05")).toBe(expected);
  });
});

describe("categorizeName", () => {
  const rule = (path: string[], regex: string, ignoreCase = false) => ({ path, regex, ignoreCase });

  it("takes the deepest rule, whatever the order", () => {
    const deep = rule(["Media", "Video"], "Tube");
    const shallow = rule(["Work"], "Tube");
    expect(categorizeName("YouTube", [deep, shallow])).toEqual(["Media", "Video"]);
    expect(categorizeName("YouTube", [shallow, deep])).toEqual(["Media", "Video"]);
  });

  it("takes the later rule among equals", () => {
    const rules = [rule(["Media", "Social Media"], "LinkedIn"), rule(["Work", "Jobs"], "LinkedIn")];
    expect(categorizeName("LinkedIn", rules)).toEqual(["Work", "Jobs"]);
  });

  it("respects ignoreCase", () => {
    expect(categorizeName("SPOTIFY", [rule(["Media"], "spotify", true)])).toEqual(["Media"]);
    expect(categorizeName("SPOTIFY", [rule(["Media"], "spotify")])).toEqual(["Uncategorized"]);
  });

  it("skips a rule that does not compile", () => {
    expect(categorizeName("X", [rule(["Work"], "("), rule(["Media"], "^X$")])).toEqual(["Media"]);
    expect(categorizeName("X", [rule(["Work"], "(")])).toEqual(["Uncategorized"]);
  });
});
