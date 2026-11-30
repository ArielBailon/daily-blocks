import { describe, expect, it, vi } from "vitest";
import { crossedWarnThreshold, utcDay } from "./budget";
import type { PushPayload } from "./payload";
import {
  cancelPush,
  deliverPush,
  schedulePush,
  type PushTransport,
  type ScheduledRecord,
  type SchedulerDeps,
  type SchedulerStore,
} from "./scheduler";

function memoryStore(): SchedulerStore & { rows: Map<string, ScheduledRecord> } {
  const rows = new Map<string, ScheduledRecord>();
  let nextId = 1;
  return {
    rows,
    find: async (key) => (rows.has(key) ? { ...rows.get(key)! } : null),
    upsertScheduled: async (key, { payload, ttlSec }) => {
      const prev = rows.get(key);
      const row: ScheduledRecord = {
        id: prev?.id ?? nextId++,
        key,
        payload,
        ttlSec,
        providerMessageId: null,
        status: "SCHEDULED",
        version: prev ? prev.version + 1 : 1,
      };
      rows.set(key, row);
      return { id: row.id, version: row.version };
    },
    setMessageId: async (key, version, messageId) => {
      const row = rows.get(key);
      if (row && row.version === version) row.providerMessageId = messageId;
    },
    markCancelled: async (key) => {
      const row = rows.get(key)!;
      row.version += 1;
      row.status = "CANCELLED";
    },
    claim: async (key, version) => {
      const row = rows.get(key);
      if (!row || row.version !== version || row.status !== "SCHEDULED") return null;
      row.status = "SENT";
      return { ...row };
    },
  };
}

function setup() {
  const store = memoryStore();
  let n = 0;
  const transport = {
    publish: vi.fn(async () => `msg-${++n}`),
    remove: vi.fn(async () => {}),
  } satisfies PushTransport;
  const send = vi.fn(async () => {});
  const onPublish = vi.fn(async () => {});
  const deps: SchedulerDeps = { store, transport, send, onPublish };
  return { store, transport, send, onPublish, deps };
}

const AT = new Date(Date.UTC(2026, 10, 30, 18));
const payload = { title: "Descanso terminado", url: "/fitness/workout" };

describe("schedulePush", () => {
  it("creates a key with version 1 and publishes once", async () => {
    const { deps, transport, store, onPublish } = setup();
    const result = await schedulePush(deps, "test", AT, payload);
    expect(result).toEqual({ status: "scheduled", id: 1, sendAt: AT });
    expect(transport.publish).toHaveBeenCalledWith({ key: "test", version: 1 }, AT);
    expect(store.rows.get("test")).toMatchObject({ version: 1, status: "SCHEDULED", providerMessageId: "msg-1", ttlSec: 60 });
    expect(onPublish).toHaveBeenCalledTimes(1);
  });

  it("reschedules with version 2, removing the old message", async () => {
    const { deps, transport, store } = setup();
    await schedulePush(deps, "test", AT, payload);
    await schedulePush(deps, "test", AT, payload, { ttlSec: 30 });
    expect(transport.remove).toHaveBeenCalledWith("msg-1");
    expect(transport.publish).toHaveBeenLastCalledWith({ key: "test", version: 2 }, AT);
    expect(store.rows.get("test")).toMatchObject({ version: 2, providerMessageId: "msg-2", ttlSec: 30 });
  });

  it("still reschedules when removing the old message fails", async () => {
    const { deps, transport, store } = setup();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await schedulePush(deps, "test", AT, payload);
    transport.remove.mockRejectedValueOnce(new Error("network"));
    await schedulePush(deps, "test", AT, payload);
    expect(store.rows.get("test")).toMatchObject({ version: 2, status: "SCHEDULED" });
    warn.mockRestore();
  });

  it("returns not configured without a transport", async () => {
    const { deps } = setup();
    expect(await schedulePush({ ...deps, transport: null }, "test", AT, payload)).toEqual({
      status: "not_configured",
    });
  });

  it("rejects an invalid payload", async () => {
    const { deps } = setup();
    await expect(schedulePush(deps, "test", AT, { title: "", url: "/" })).rejects.toThrow();
  });
});

describe("cancelPush", () => {
  it("cancels, bumps the version and removes the message", async () => {
    const { deps, transport, store } = setup();
    await schedulePush(deps, "test", AT, payload);
    await cancelPush(deps, "test");
    expect(store.rows.get("test")).toMatchObject({ status: "CANCELLED", version: 2 });
    expect(transport.remove).toHaveBeenCalledWith("msg-1");
  });

  it("does nothing for an unknown or finished key", async () => {
    const { deps, transport, store } = setup();
    await cancelPush(deps, "nope");
    await schedulePush(deps, "test", AT, payload);
    await deliverPush(deps, { key: "test", version: 1 });
    await cancelPush(deps, "test");
    expect(store.rows.get("test")?.status).toBe("SENT");
    expect(transport.remove).not.toHaveBeenCalled();
  });
});

describe("deliverPush", () => {
  it("sends the current version once, even when retried", async () => {
    const { deps, send } = setup();
    await schedulePush(deps, "test", AT, payload, { ttlSec: 45 });
    expect(await deliverPush(deps, { key: "test", version: 1 })).toEqual({ delivered: true });
    expect(await deliverPush(deps, { key: "test", version: 1 })).toEqual({ delivered: false });
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Descanso terminado", url: "/fitness/workout" } satisfies Partial<PushPayload>),
      { ttlSec: 45 }
    );
  });

  it("ignores a stale version after a reschedule", async () => {
    const { deps, send } = setup();
    await schedulePush(deps, "test", AT, payload);
    await schedulePush(deps, "test", AT, payload);
    expect(await deliverPush(deps, { key: "test", version: 1 })).toEqual({ delivered: false });
    expect(await deliverPush(deps, { key: "test", version: 2 })).toEqual({ delivered: true });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("ignores a message after cancel and an unknown key", async () => {
    const { deps, send } = setup();
    await schedulePush(deps, "test", AT, payload);
    await cancelPush(deps, "test");
    expect(await deliverPush(deps, { key: "test", version: 1 })).toEqual({ delivered: false });
    expect(await deliverPush(deps, { key: "test", version: 2 })).toEqual({ delivered: false });
    expect(await deliverPush(deps, { key: "nope", version: 1 })).toEqual({ delivered: false });
    expect(send).not.toHaveBeenCalled();
  });
});

describe("budget", () => {
  it("warns only on the publish that passes 500", () => {
    expect(crossedWarnThreshold(500)).toBe(false);
    expect(crossedWarnThreshold(501)).toBe(true);
    expect(crossedWarnThreshold(502)).toBe(false);
  });

  it("uses the UTC calendar day", () => {
    expect(utcDay(new Date("2026-12-01T03:30:00Z")).toISOString()).toBe("2026-12-01T00:00:00.000Z");
    expect(utcDay(new Date("2026-11-30T23:59:00-05:00")).toISOString()).toBe("2026-12-01T00:00:00.000Z");
  });
});
