import { describe, expect, it } from "vitest";
import { describePlates, parsePlateList, platesPerSide } from "./plates";

const STANDARD = [25, 20, 15, 10, 5, 2.5, 1.25];
const NO_25_15 = [20, 10, 5, 2.5, 1.25];

describe("platesPerSide", () => {
  it("fills each side greedily from the largest plate", () => {
    expect(platesPerSide(60, 20, STANDARD)).toEqual({ kind: "plates", perSide: [20], missingKg: 0 });
    expect(platesPerSide(100, 20, STANDARD)).toEqual({ kind: "plates", perSide: [25, 15], missingKg: 0 });
    expect(platesPerSide(62.5, 20, STANDARD)).toEqual({ kind: "plates", perSide: [20, 1.25], missingKg: 0 });
  });

  it("reports what is left per side", () => {
    expect(platesPerSide(61, 20, STANDARD)).toEqual({ kind: "plates", perSide: [20], missingKg: 0.5 });
  });

  it("bar only and below the bar", () => {
    expect(platesPerSide(20, 20, STANDARD)).toEqual({ kind: "bar-only" });
    expect(platesPerSide(15, 20, STANDARD)).toEqual({ kind: "below-bar" });
  });

  it("uses the configured plates", () => {
    expect(platesPerSide(100, 20, NO_25_15)).toEqual({ kind: "plates", perSide: [20, 20], missingKg: 0 });
    expect(platesPerSide(70, 20, NO_25_15)).toEqual({ kind: "plates", perSide: [20, 5], missingKg: 0 });
  });
});

describe("parsePlateList", () => {
  it("reads spaces, semicolons and decimal commas, largest first", () => {
    expect(parsePlateList("25 20 2,5 1.25")).toEqual({ ok: true, value: [25, 20, 2.5, 1.25] });
    expect(parsePlateList("10;5")).toEqual({ ok: true, value: [10, 5] });
    expect(parsePlateList(" 5  10 5 ")).toEqual({ ok: true, value: [10, 5] });
  });

  it("rejects empty, out of range, off-step, junk and too many sizes", () => {
    for (const text of ["", "   ", "0", "0.3", "60", "abc", "5kg", "1 2 3 4 5 6 7 8 9 10 11"]) {
      expect(parsePlateList(text).ok).toBe(false);
    }
  });
});

describe("describePlates", () => {
  it("formats every case", () => {
    expect(describePlates(62.5, 20, STANDARD)).toBe("Por lado: 20 + 1.25");
    expect(describePlates(61, 20, STANDARD)).toBe("Por lado: 20 · faltan 0.5 kg por lado");
    expect(describePlates(20, 20, STANDARD)).toBe("Solo la barra (20 kg)");
    expect(describePlates(15, 20, STANDARD)).toBe("Menos que la barra (20 kg)");
    expect(describePlates(21, 20, STANDARD)).toBe("Por lado: nada · faltan 0.5 kg por lado");
  });
});
