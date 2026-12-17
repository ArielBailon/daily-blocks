import { describe, expect, it } from "vitest";
import { blockBounds, periodOf, periodSeconds } from "./period";

describe("blockBounds", () => {
  it("covers 30 minutes from the Guayaquil start time, in UTC", () => {
    const { startMs, endMs } = blockBounds("2026-11-24", "07:30");
    expect(periodOf(startMs, endMs)).toBe(
      "2026-11-24T12:30:00.000Z/2026-11-24T13:00:00.000Z"
    );
  });

  it("ends at local midnight for the 23:30 block", () => {
    const { startMs, endMs } = blockBounds("2026-11-24", "23:30");
    expect(periodOf(startMs, endMs)).toBe(
      "2026-11-25T04:30:00.000Z/2026-11-25T05:00:00.000Z"
    );
  });
});

describe("periodSeconds", () => {
  it("is the length of a timeperiod", () => {
    const start = Date.parse("2026-11-24T15:00:00.000Z");
    expect(periodSeconds(periodOf(start, start + 1_800_000))).toBe(1800);
  });
});
