import { describe, expect, it } from "vitest";
import { parseDateKey } from "@/lib/date";
import { INVALID_DATE_ERROR, PAST_DAY_ERROR, parseDayParam, toDayDto } from "@/lib/day-view";

const today = parseDateKey("2026-12-10")!;

describe("parseDayParam", () => {
  it("reads `today` as the server's today", () => {
    expect(parseDayParam("today", today)).toEqual({ ok: true, date: today });
  });

  it("accepts today's date", () => {
    expect(parseDayParam("2026-12-10", today)).toEqual({ ok: true, date: today });
  });

  it("accepts a future date", () => {
    expect(parseDayParam("2026-12-11", today)).toEqual({
      ok: true,
      date: parseDateKey("2026-12-11"),
    });
  });

  it("rejects a past date", () => {
    expect(parseDayParam("2026-12-09", today)).toEqual({ ok: false, error: PAST_DAY_ERROR });
  });

  it.each(["", "Today", "2026-12-1", "10-12-2026", "2026-02-30"])("rejects %j", (raw) => {
    expect(parseDayParam(raw, today)).toEqual({ ok: false, error: INVALID_DATE_ERROR });
  });
});

describe("toDayDto", () => {
  const plan = {
    closed: false,
    startTime: "07:00",
    endTime: "22:00",
    blocks: [
      { id: 1, startTime: "07:00", activity: "Wake up", completed: true, tag: null },
      { id: 2, startTime: "07:30", activity: "Gym", completed: false, tag: "GYM" as const },
    ],
  };

  it("maps a plan with its blocks", () => {
    expect(toDayDto(today, today, plan)).toEqual({
      date: "2026-12-10",
      today: "2026-12-10",
      isToday: true,
      generated: true,
      closed: false,
      startTime: "07:00",
      endTime: "22:00",
      blocks: plan.blocks,
    });
  });

  it("uses the default range and no blocks without a plan", () => {
    const future = parseDateKey("2026-12-12")!;
    expect(toDayDto(future, today, null)).toEqual({
      date: "2026-12-12",
      today: "2026-12-10",
      isToday: false,
      generated: false,
      closed: false,
      startTime: "06:30",
      endTime: "23:30",
      blocks: [],
    });
  });

  it("reports a closed day", () => {
    expect(toDayDto(today, today, { ...plan, closed: true }).closed).toBe(true);
  });
});
