import { describe, expect, it } from "vitest";
import { blockNotificationKey, blockTransitions, type TransitionBlock } from "./block-transitions";

const DATE = "2026-12-01";
const b = (startTime: string, activity = "", tag: TransitionBlock["tag"] = null): TransitionBlock => ({
  startTime,
  activity,
  tag,
});
const times = (blocks: TransitionBlock[]) => blockTransitions(DATE, blocks).map((t) => t.startTime);

describe("blockNotificationKey", () => {
  it("is block:<date>:<startTime>", () => {
    expect(blockNotificationKey("2026-12-01", "07:30")).toBe("block:2026-12-01:07:30");
  });
});

describe("blockTransitions", () => {
  it("an empty day gives nothing", () => {
    expect(blockTransitions(DATE, [])).toEqual([]);
    expect(blockTransitions(DATE, [b("07:00"), b("07:30", "   ")])).toEqual([]);
  });

  it("one activity: one transition at its first block", () => {
    expect(blockTransitions(DATE, [b("07:00", "Leer"), b("07:30", "Leer")])).toEqual([
      { key: "block:2026-12-01:07:00", startTime: "07:00", activity: "Leer", tag: null },
    ]);
  });

  it("A, B, A gives three", () => {
    expect(times([b("07:00", "A"), b("07:30", "B"), b("08:00", "A")])).toEqual(["07:00", "07:30", "08:00"]);
  });

  it("same tag with different text is the same activity", () => {
    expect(times([b("09:00", "Proyecto A", "DEEP"), b("09:30", "Proyecto B", "DEEP")])).toEqual(["09:00"]);
  });

  it("tagged vs untagged with the same text are different", () => {
    expect(times([b("09:00", "Gym", "GYM"), b("09:30", "Gym")])).toEqual(["09:00", "09:30"]);
  });

  it("text ignores case and extra spaces", () => {
    expect(times([b("07:00", "Leer libro"), b("07:30", "  leer   LIBRO ")])).toEqual(["07:00"]);
  });

  it("a tagged block with blank text still counts, with empty activity", () => {
    expect(blockTransitions(DATE, [b("18:00", "", "WALK")])).toEqual([
      { key: "block:2026-12-01:18:00", startTime: "18:00", activity: "", tag: "WALK" },
    ]);
  });

  it("empty blocks don't break a run and never notify", () => {
    expect(times([b("07:00", "Gym", "GYM"), b("07:30"), b("08:00", "Gym", "GYM")])).toEqual(["07:00"]);
    expect(times([b("07:00", "A"), b("07:30"), b("08:00", "B")])).toEqual(["07:00", "08:00"]);
    expect(times([b("07:00", "A"), b("07:30"), b("08:00")])).toEqual(["07:00"]);
  });

  it("the first non-empty block after an empty morning is the start", () => {
    expect(times([b("06:30"), b("07:00"), b("07:30", "Desayuno")])).toEqual(["07:30"]);
  });

  it("input order does not matter", () => {
    const sorted = [b("07:00", "A"), b("07:30", "B"), b("10:00", "C")];
    expect(blockTransitions(DATE, [sorted[2], sorted[0], sorted[1]])).toEqual(blockTransitions(DATE, sorted));
  });

  it("is idempotent with unique keys", () => {
    const blocks = [b("07:00", "A"), b("07:30", "B"), b("08:00", "A"), b("08:30", "", "DEEP")];
    const first = blockTransitions(DATE, blocks);
    expect(blockTransitions(DATE, blocks)).toEqual(first);
    expect(new Set(first.map((t) => t.key)).size).toBe(first.length);
  });

  it("trims the activity text it returns", () => {
    expect(blockTransitions(DATE, [b("07:00", "  Leer  ")])[0].activity).toBe("Leer");
  });
});
