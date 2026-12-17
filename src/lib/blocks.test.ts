import { describe, expect, it } from "vitest";
import {
  buildBlockTimes,
  findCurrentAndNext,
  foldCount,
  blockRowKey,
  isValidRange,
} from "@/lib/blocks";

describe("buildBlockTimes", () => {
  it("includes both ends of the range in 30-minute steps", () => {
    expect(buildBlockTimes("06:30", "08:00")).toEqual([
      "06:30",
      "07:00",
      "07:30",
      "08:00",
    ]);
  });
});

describe("isValidRange", () => {
  it("rejects a start that is not before the end", () => {
    expect(isValidRange("09:00", "09:00")).toBe(false);
    expect(isValidRange("10:00", "09:00")).toBe(false);
  });

  it("rejects times that are not on :00 or :30", () => {
    expect(isValidRange("06:15", "09:00")).toBe(false);
  });
});

describe("findCurrentAndNext", () => {
  const blocks = buildBlockTimes("06:30", "08:00").map((startTime, i) => ({
    startTime,
    i,
  }));
  const at = (h: number, m: number) => h * 60 + m;

  it("finds the block at its exact start and one minute before the next", () => {
    expect(findCurrentAndNext(blocks, at(7, 0)).current?.startTime).toBe("07:00");
    expect(findCurrentAndNext(blocks, at(7, 29)).current?.startTime).toBe("07:00");
    expect(findCurrentAndNext(blocks, at(7, 30)).current?.startTime).toBe("07:30");
  });

  it("returns the following block as next", () => {
    expect(findCurrentAndNext(blocks, at(7, 10)).next?.startTime).toBe("07:30");
  });

  it("has no next on the last block, which ends 30 minutes after its start", () => {
    const result = findCurrentAndNext(blocks, at(8, 20));
    expect(result.current?.startTime).toBe("08:00");
    expect(result.next).toBeNull();
    expect(findCurrentAndNext(blocks, at(8, 30)).current).toBeNull();
  });

  it("before the first block, next is the first one", () => {
    const result = findCurrentAndNext(blocks, at(5, 0));
    expect(result.current).toBeNull();
    expect(result.next?.startTime).toBe("06:30");
  });

  it("after the last block there is nothing", () => {
    expect(findCurrentAndNext(blocks, at(12, 0))).toEqual({
      current: null,
      next: null,
    });
  });

  it("handles a gap: next is the first later block", () => {
    const gapped = [{ startTime: "09:00" }, { startTime: "11:00" }];
    const result = findCurrentAndNext(gapped, at(10, 0));
    expect(result.current).toBeNull();
    expect(result.next?.startTime).toBe("11:00");
    expect(findCurrentAndNext(gapped, at(9, 10)).next?.startTime).toBe("11:00");
  });

  it("handles an empty list", () => {
    expect(findCurrentAndNext([], at(10, 0))).toEqual({
      current: null,
      next: null,
    });
  });
});

describe("foldCount", () => {
  const day = ["07:00", "07:30", "08:00", "08:30", "09:00", "09:30", "10:00"].map(
    (startTime) => ({ startTime })
  );
  const at = (h: number, m: number) => h * 60 + m;

  it("keeps the block before the current one visible", () => {
    expect(foldCount(day, at(9, 40))).toBe(4); // 09:30 current, 09:00 first visible
  });

  it("treats a block boundary as the start of the later block", () => {
    expect(foldCount(day, at(9, 30))).toBe(4);
    expect(foldCount(day, at(9, 29))).toBe(3);
  });

  it("anchors on the next block inside a gap", () => {
    const gappy = ["07:00", "07:30", "10:00", "10:30"].map((startTime) => ({ startTime }));
    expect(foldCount(gappy, at(9, 0))).toBe(1); // next is 10:00, 07:30 stays
  });

  it("folds nothing before the day starts or in its first two blocks", () => {
    expect(foldCount(day, at(6, 0))).toBe(0);
    expect(foldCount(day, at(7, 10))).toBe(0);
    expect(foldCount(day, at(7, 45))).toBe(0);
  });

  it("keeps only the last block once the day is over", () => {
    expect(foldCount(day, at(22, 0))).toBe(day.length - 1);
  });

  it("folds nothing on an empty list", () => {
    expect(foldCount([], at(9, 0))).toBe(0);
  });
});

describe("blockRowKey", () => {
  const block = { id: 7, activity: "", tag: null };

  it("stays the same while the server content is the same", () => {
    expect(blockRowKey(block)).toBe(blockRowKey({ ...block }));
  });

  it("changes when generating fills the text or the tag of the same block", () => {
    expect(blockRowKey({ ...block, activity: "Leer" })).not.toBe(blockRowKey(block));
    expect(blockRowKey({ ...block, tag: "DEEP" })).not.toBe(blockRowKey(block));
  });

  it("differs between blocks with the same content", () => {
    expect(blockRowKey({ ...block, id: 8 })).not.toBe(blockRowKey(block));
  });

  it("does not mix up text and id boundaries", () => {
    expect(blockRowKey({ id: 1, activity: "2:", tag: null })).not.toBe(
      blockRowKey({ id: 12, activity: ":", tag: null })
    );
  });
});