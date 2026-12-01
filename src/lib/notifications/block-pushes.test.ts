import { describe, expect, it } from "vitest";
import { zonedTimeToUtc, zonedTimeToUtcIn } from "@/lib/date";
import { DEFAULT_NOTIFICATION_SETTINGS, planBlockPushes } from "./block-pushes";
import type { TransitionBlock } from "./block-transitions";

const DATE = "2026-12-01";
const b = (startTime: string, activity = "", tag: TransitionBlock["tag"] = null): TransitionBlock => ({
  startTime,
  activity,
  tag,
});
const EARLY = new Date("2026-12-01T05:00:00Z"); // 00:00 in Guayaquil
const plan = (blocks: TransitionBlock[], over: Partial<typeof DEFAULT_NOTIFICATION_SETTINGS> = {}, now = EARLY, scheduledKeys: string[] = []) =>
  planBlockPushes({ date: DATE, blocks, settings: { ...DEFAULT_NOTIFICATION_SETTINGS, ...over }, now, scheduledKeys });

describe("zonedTimeToUtcIn", () => {
  it("matches zonedTimeToUtc for America/Guayaquil", () => {
    expect(zonedTimeToUtcIn("America/Guayaquil", DATE, 450)).toEqual(zonedTimeToUtc(DATE, 450));
  });
  it("handles other zones, including daylight saving", () => {
    expect(zonedTimeToUtcIn("Europe/Madrid", DATE, 450).toISOString()).toBe("2026-12-01T06:30:00.000Z"); // CET
    expect(zonedTimeToUtcIn("Europe/Madrid", "2026-07-01", 450).toISOString()).toBe("2026-07-01T05:30:00.000Z"); // CEST
  });
});

describe("planBlockPushes", () => {
  it("lead 5: five minutes before, in the notification zone", () => {
    const { schedule } = plan([b("07:30", "Gym", "GYM")]);
    expect(schedule).toHaveLength(1);
    expect(schedule[0].key).toBe("block:2026-12-01:07:30");
    expect(schedule[0].sendAt.toISOString()).toBe("2026-12-01T12:25:00.000Z");
    expect(schedule[0].payload).toEqual({ title: "En 5 min: Gym", body: "Gym", url: "/", tag: "block", renotify: true });
  });

  it("lead 0: at the start, titled Ahora", () => {
    const { schedule } = plan([b("07:30", "Leer")], { blockLeadMin: 0 });
    expect(schedule[0].sendAt.toISOString()).toBe("2026-12-01T12:30:00.000Z");
    expect(schedule[0].payload).toEqual({ title: "Ahora: Leer", url: "/", tag: "block", renotify: true });
  });

  it("another zone shifts the instant", () => {
    const { schedule } = plan([b("07:30", "Leer")], { timeZone: "Europe/Madrid" }, new Date("2026-11-30T00:00:00Z"));
    expect(schedule[0].sendAt.toISOString()).toBe("2026-12-01T06:25:00.000Z");
  });

  it("a 00:00 block with lead 5 fires the previous evening", () => {
    const { schedule } = plan([b("00:00", "Dormir")], {}, new Date("2026-11-30T12:00:00Z"));
    expect(schedule[0].sendAt.toISOString()).toBe("2026-12-01T04:55:00.000Z"); // 23:55 on Nov 30 local
  });

  it("drops instants that already passed", () => {
    const now = new Date("2026-12-01T12:26:00Z"); // 07:26 local
    expect(plan([b("07:30", "A"), b("08:00", "B")], {}, now).schedule.map((p) => p.key)).toEqual([
      "block:2026-12-01:08:00",
    ]);
  });

  it("muted tags don't notify, but the surrounding activity still does", () => {
    const { schedule } = plan([b("07:00", "A"), b("07:30", "Foco", "DEEP"), b("08:00", "A")], { mutedTags: ["DEEP"] });
    expect(schedule.map((p) => p.key)).toEqual(["block:2026-12-01:07:00", "block:2026-12-01:08:00"]);
  });

  it("blank text uses the tag label with no body", () => {
    expect(plan([b("18:00", "", "WALK")]).schedule[0].payload).toEqual({
      title: "En 5 min: Caminata",
      url: "/",
      tag: "block",
      renotify: true,
    });
  });

  it("cancels only stale scheduled keys", () => {
    const { cancel } = plan([b("07:00", "A")], {}, EARLY, ["block:2026-12-01:07:00", "block:2026-12-01:09:00"]);
    expect(cancel).toEqual(["block:2026-12-01:09:00"]);
  });

  it("same input twice gives equal output", () => {
    const blocks = [b("07:00", "A"), b("07:30", "B", "GYM")];
    expect(plan(blocks)).toEqual(plan(blocks));
  });
});
