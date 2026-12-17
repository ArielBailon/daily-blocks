import { describe, expect, it } from "vitest";
import { formatWalk, parseWalkInput, walkColumns } from "./walk";

describe("parseWalkInput", () => {
  it("reads dot or comma decimals", () => {
    expect(parseWalkInput("speedKmh", "5,5")).toEqual({ ok: true, value: 5.5 });
    expect(parseWalkInput("speedKmh", " 5.5 ")).toEqual({ ok: true, value: 5.5 });
    expect(parseWalkInput("distanceKm", ",5")).toEqual({ ok: true, value: 0.5 });
    expect(parseWalkInput("speedKmh", "5,")).toEqual({ ok: true, value: 5 });
  });

  it("treats blank as null", () => {
    expect(parseWalkInput("inclinePct", "")).toEqual({ ok: true, value: null });
    expect(parseWalkInput("inclinePct", "  ")).toEqual({ ok: true, value: null });
  });

  it("rejects text that is not a number", () => {
    for (const raw of ["abc", "5..5", "1e2", "-3", "5,5,5"]) {
      expect(parseWalkInput("inclinePct", raw)).toEqual({
        ok: false,
        error: "La inclinación debe ser un número",
      });
    }
  });

  it("rejects out of range and off-step values", () => {
    expect(parseWalkInput("inclinePct", "35")).toEqual({
      ok: false,
      error: "La inclinación va de 0 a 30 %",
    });
    expect(parseWalkInput("durationMin", "20,5")).toEqual({
      ok: false,
      error: "La duración debe ser un entero",
    });
  });
});

const noWalk = { inclinePct: null, speedKmh: null, distanceKm: null, durationMin: null };

describe("formatWalk", () => {
  it("joins the present values with their units", () => {
    expect(formatWalk({ inclinePct: 10, speedKmh: 5.5, distanceKm: 2.1, durationMin: 20 })).toBe(
      "10 % · 5.5 km/h · 2.1 km · 20 min"
    );
    expect(formatWalk({ ...noWalk, speedKmh: 6 })).toBe("6 km/h");
    expect(formatWalk(noWalk)).toBe("");
  });
});

describe("walkColumns", () => {
  it("maps only the keys present, keeping nulls", () => {
    expect(walkColumns({ inclinePct: 10, durationMin: null })).toEqual({
      walkInclinePct: 10,
      walkDurationMin: null,
    });
    expect(walkColumns({})).toEqual({});
  });
});
