import { describe, expect, it } from "vitest";
import { appearanceInput } from "./appearance";

const valid = { background: "#101012", foreground: "#ededf0", accent: "#5b93ff" };

describe("appearanceInput", () => {
  it("accepts three hex colors", () => {
    expect(appearanceInput.parse(valid)).toEqual(valid);
  });

  it("lowercases uppercase hex", () => {
    expect(appearanceInput.parse({ ...valid, accent: "#5B93FF" }).accent).toBe("#5b93ff");
  });

  it("accepts low-contrast pairs (warn only)", () => {
    expect(appearanceInput.safeParse({ ...valid, foreground: "#101013" }).success).toBe(true);
  });

  it("requires every field and rejects extras", () => {
    expect(appearanceInput.safeParse({ background: "#101012", foreground: "#ededf0" }).success).toBe(false);
    expect(appearanceInput.safeParse({ ...valid, font: "x" }).success).toBe(false);
  });

  it("rejects malformed colors with a Spanish message", () => {
    for (const bad of ["#fff", "red", "#12345g", "", 12]) {
      const r = appearanceInput.safeParse({ ...valid, background: bad });
      expect(r.success).toBe(false);
      if (!r.success) {
        expect(r.error.issues[0].message).toBe("Color inválido: usa #rrggbb");
        expect(r.error.issues[0].path[0]).toBe("background");
      }
    }
  });
});
