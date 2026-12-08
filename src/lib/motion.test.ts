import { describe, expect, it } from "vitest";
import { parseCssDuration } from "./motion";

describe("parseCssDuration", () => {
  it("reads milliseconds and seconds", () => {
    expect(parseCssDuration("150ms")).toBe(150);
    expect(parseCssDuration(" 0.2s ")).toBe(200);
  });
  it("is 0 for zero, empty or unreadable values", () => {
    expect(parseCssDuration("0s")).toBe(0);
    expect(parseCssDuration("")).toBe(0);
    expect(parseCssDuration("fast")).toBe(0);
    expect(parseCssDuration("150")).toBe(0);
    expect(parseCssDuration("-5ms")).toBe(0);
  });
});
