import { describe, expect, it } from "vitest";
import { acceptClientTime, CLIENT_TIME_MARGIN_MS } from "./client-time";

const START = new Date("2026-12-10T17:00:00.000Z");
const NOW = new Date("2026-12-10T19:00:00.000Z");
const ms = (offset: number, from = NOW) => new Date(from.getTime() + offset);

describe("acceptClientTime", () => {
  it("accepts a time between the start and now", () => {
    const t = new Date("2026-12-10T18:12:30.000Z");
    expect(acceptClientTime(t, START, NOW)).toEqual(t);
  });

  it("accepts the session start itself", () => {
    expect(acceptClientTime(START, START, NOW)).toEqual(START);
  });

  it("rejects a time before the start", () => {
    expect(acceptClientTime(ms(-1, START), START, NOW)).toBeNull();
  });

  it("caps a time within the future margin at now", () => {
    expect(acceptClientTime(ms(30_000), START, NOW)).toEqual(NOW);
    expect(acceptClientTime(ms(CLIENT_TIME_MARGIN_MS), START, NOW)).toEqual(NOW);
  });

  it("rejects a time past the margin", () => {
    expect(acceptClientTime(ms(CLIENT_TIME_MARGIN_MS + 1), START, NOW)).toBeNull();
  });

  it("returns null without a value", () => {
    expect(acceptClientTime(undefined, START, NOW)).toBeNull();
    expect(acceptClientTime(null, START, NOW)).toBeNull();
  });
});
