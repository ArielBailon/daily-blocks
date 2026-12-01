import { describe, expect, it, vi } from "vitest";
import { DEFAULT_NOTIFICATION_SETTINGS } from "./block-pushes";
import { syncDayBlockPushes, type BlockSyncDeps } from "./block-sync";
import type { TransitionBlock } from "./block-transitions";
import { pushPayload } from "./payload";

const DATE = "2026-12-01";
const NOW = new Date("2026-12-01T05:00:00Z"); // 00:00 local
const b = (startTime: string, activity: string): TransitionBlock => ({ startTime, activity, tag: null });

function fakeDeps(over: Partial<BlockSyncDeps> = {}) {
  const schedule = vi.fn(async () => undefined);
  const cancel = vi.fn(async () => undefined);
  const deps: BlockSyncDeps = {
    configured: () => true,
    loadDay: async () => ({ closed: false, blocks: [b("07:00", "A"), b("08:00", "B")] }),
    settings: async () => DEFAULT_NOTIFICATION_SETTINGS,
    listScheduled: async () => [],
    schedule,
    cancel,
    now: () => NOW,
    ...over,
  };
  return { deps, schedule, cancel };
}

describe("syncDayBlockPushes", () => {
  it("schedules new keys", async () => {
    const { deps, schedule } = fakeDeps();
    expect(await syncDayBlockPushes(deps, DATE)).toEqual({ scheduled: 2, unchanged: 0, cancelled: 0 });
    expect(schedule.mock.calls.map((c) => (c as unknown[])[0])).toEqual([
      "block:2026-12-01:07:00",
      "block:2026-12-01:08:00",
    ]);
  });

  it("skips keys already scheduled with the same time and message", async () => {
    const existing = {
      key: "block:2026-12-01:07:00",
      sendAt: new Date("2026-12-01T11:55:00Z"),
      // jsonb may return keys in another order
      payload: { renotify: true as const, tag: "block", url: "/", title: "En 5 min: A" },
    };
    expect(pushPayload.parse({ title: "En 5 min: A", url: "/", tag: "block", renotify: true })).toEqual(existing.payload);
    const { deps, schedule } = fakeDeps({ listScheduled: async () => [existing] });
    expect(await syncDayBlockPushes(deps, DATE)).toEqual({ scheduled: 1, unchanged: 1, cancelled: 0 });
    expect(schedule).toHaveBeenCalledTimes(1);
  });

  it("reschedules a key whose message changed and cancels removed ones", async () => {
    const stale = [
      { key: "block:2026-12-01:07:00", sendAt: new Date("2026-12-01T11:55:00Z"), payload: pushPayload.parse({ title: "En 5 min: Old" }) },
      { key: "block:2026-12-01:09:00", sendAt: new Date("2026-12-01T13:55:00Z"), payload: pushPayload.parse({ title: "En 5 min: C" }) },
    ];
    const { deps, schedule, cancel } = fakeDeps({ listScheduled: async () => stale });
    expect(await syncDayBlockPushes(deps, DATE)).toEqual({ scheduled: 2, unchanged: 0, cancelled: 1 });
    expect(schedule).toHaveBeenCalledTimes(2);
    expect(cancel).toHaveBeenCalledWith("block:2026-12-01:09:00");
  });

  it("a closed or missing day cancels everything pending", async () => {
    const pending = [{ key: "block:2026-12-01:07:00", sendAt: NOW, payload: pushPayload.parse({ title: "x" }) }];
    for (const loadDay of [async () => null, async () => ({ closed: true, blocks: [b("07:00", "A")] })]) {
      const { deps, schedule, cancel } = fakeDeps({ loadDay, listScheduled: async () => pending });
      expect(await syncDayBlockPushes(deps, DATE)).toEqual({ scheduled: 0, unchanged: 0, cancelled: 1 });
      expect(schedule).not.toHaveBeenCalled();
      expect(cancel).toHaveBeenCalledWith("block:2026-12-01:07:00");
    }
  });

  it("does nothing when push is not configured", async () => {
    const { deps, schedule } = fakeDeps({ configured: () => false });
    expect(await syncDayBlockPushes(deps, DATE)).toBeNull();
    expect(schedule).not.toHaveBeenCalled();
  });

  it("swallows a transport error", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { deps } = fakeDeps({ schedule: async () => Promise.reject(new Error("QStash down")) });
    await expect(syncDayBlockPushes(deps, DATE)).resolves.toBeNull();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
