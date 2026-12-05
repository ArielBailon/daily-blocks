import { describe, expect, it } from "vitest";
import {
  PRESETS,
  colorScheme,
  contrastLabel,
  contrastRatio,
  deriveTokens,
  mix,
  normalizeHex,
  rootCss,
} from "./palette";

describe("contrastRatio", () => {
  it("black on white is 21, identical colors are 1", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#5b93ff", "#5b93ff")).toBeCloseTo(1, 5);
  });

  it("is symmetric", () => {
    expect(contrastRatio("#101012", "#ededf0")).toBeCloseTo(contrastRatio("#ededf0", "#101012"), 10);
  });
});

describe("contrastLabel", () => {
  it("uses the AA thresholds", () => {
    expect(contrastLabel(2.99)).toBe("falla");
    expect(contrastLabel(3)).toBe("solo grande");
    expect(contrastLabel(4.49)).toBe("solo grande");
    expect(contrastLabel(4.5)).toBe("AA");
  });
});

describe("mix", () => {
  it("returns the endpoints at 0 and 1", () => {
    expect(mix("#000000", "#ffffff", 0)).toBe("#000000");
    expect(mix("#000000", "#ffffff", 1)).toBe("#ffffff");
    expect(mix("#000000", "#ffffff", 0.5)).toBe("#808080");
  });
});

describe("normalizeHex", () => {
  it("accepts 6-digit hex in any case and lowercases it", () => {
    expect(normalizeHex("#5B93FF")).toBe("#5b93ff");
    expect(normalizeHex(" #101012 ")).toBe("#101012");
  });

  it("rejects anything else", () => {
    for (const v of ["#fff", "red", "#12345g", "", "101012", "#1010121"]) expect(normalizeHex(v)).toBeNull();
  });
});

describe("deriveTokens", () => {
  it("keeps the three chosen colors", () => {
    const t = deriveTokens(PRESETS[0]);
    expect(t["--background"]).toBe("#101012");
    expect(t["--foreground"]).toBe("#ededf0");
    expect(t["--accent"]).toBe("#5b93ff");
  });

  it("secondary text reaches 4.5:1 on every preset", () => {
    for (const p of PRESETS) {
      const t = deriveTokens(p);
      expect(contrastRatio(t["--muted-foreground"], p.background)).toBeGreaterThanOrEqual(4.5);
      expect(t["--muted-foreground"]).not.toBe(p.foreground);
    }
  });

  it("falls back to the text color when text itself is low contrast", () => {
    const t = deriveTokens({ background: "#777777", foreground: "#888888", accent: "#ff0000" });
    expect(t["--muted-foreground"]).toBe("#888888");
  });

  it("picks black or white on the accent, whichever reads better", () => {
    expect(deriveTokens({ ...PRESETS[0], accent: "#ffcc00" })["--accent-foreground"]).toBe("#000000");
    expect(deriveTokens({ ...PRESETS[0], accent: "#1f3a93" })["--accent-foreground"]).toBe("#ffffff");
  });
});

describe("arc tokens", () => {
  it("derives parcial and no cumplido as accent intensities for every preset", () => {
    for (const p of PRESETS) {
      const t = deriveTokens(p);
      expect(t["--arc-partial"]).toBe(mix(p.background, p.accent, 0.5));
      expect(t["--arc-missed"]).toBe(mix(p.background, p.accent, 0.15));
    }
  });

  it("puts black or white on parcial, whichever reads better", () => {
    for (const p of PRESETS) {
      const t = deriveTokens(p);
      const on = t["--arc-partial-foreground"];
      const other = on === "#000000" ? "#ffffff" : "#000000";
      expect(["#000000", "#ffffff"]).toContain(on);
      expect(contrastRatio(on, t["--arc-partial"])).toBeGreaterThanOrEqual(
        contrastRatio(other, t["--arc-partial"])
      );
    }
  });
});

describe("rootCss", () => {
  it("emits every token and the color scheme", () => {
    const css = rootCss(PRESETS[1]);
    expect(css.startsWith(":root{")).toBe(true);
    expect(css).toContain("--background:#fbfbf9");
    expect(css).toContain("--muted-foreground:");
    expect(css).toContain("color-scheme:light");
    expect(colorScheme("#101012")).toBe("dark");
  });

  it("includes the arc tokens", () => {
    const css = rootCss(PRESETS[0]);
    expect(css).toContain("--arc-partial:");
    expect(css).toContain("--arc-partial-foreground:");
    expect(css).toContain("--arc-missed:");
  });
});
