import { describe, expect, it, vi } from "vitest";
import { readVapidConfig } from "./config";
import { pushPayload } from "./payload";
import { DEFAULT_TTL_SEC, sendPushWith, type PushDeps, type StoredSubscription } from "./push";

const VAPID = { publicKey: "pub", privateKey: "priv", subject: "mailto:me@example.com" };
const NOW = new Date(Date.UTC(2026, 10, 30, 12));
const sub = (id: number): StoredSubscription => ({
  id,
  endpoint: `https://push.example/${id}`,
  p256dh: "k",
  auth: "a",
});
const statusError = (statusCode: number) => Object.assign(new Error("push"), { statusCode });

function deps(subs: StoredSubscription[], send: PushDeps["send"]): PushDeps {
  return {
    vapid: VAPID,
    list: async () => subs,
    markSuccess: vi.fn(async () => {}),
    remove: vi.fn(async () => {}),
    send,
    now: () => NOW,
  };
}

describe("pushPayload", () => {
  it("defaults the url and keeps a same-origin path", () => {
    expect(pushPayload.parse({ title: "Hola" }).url).toBe("/");
    expect(pushPayload.parse({ title: "Hola", url: "/fitness/workout" }).url).toBe(
      "/fitness/workout"
    );
  });

  it.each(["https://evil.com", "//evil.com", "fitness"])("rejects the url %s", (url) => {
    expect(pushPayload.safeParse({ title: "Hola", url }).success).toBe(false);
  });

  it("requires a title and enforces lengths", () => {
    expect(pushPayload.safeParse({ title: "" }).success).toBe(false);
    expect(pushPayload.safeParse({ title: "x".repeat(101) }).success).toBe(false);
    expect(pushPayload.safeParse({ title: "x", body: "y".repeat(301) }).success).toBe(false);
  });

  it("drops renotify without a tag", () => {
    expect(pushPayload.parse({ title: "x", renotify: true })).not.toHaveProperty("renotify");
    expect(pushPayload.parse({ title: "x", tag: "t", renotify: true }).renotify).toBe(true);
  });
});

describe("readVapidConfig", () => {
  it("needs all three values and a mailto/https subject", () => {
    const env = { VAPID_PUBLIC_KEY: "p", VAPID_PRIVATE_KEY: "k", VAPID_SUBJECT: "mailto:a@b.c" };
    expect(readVapidConfig(env)).toEqual({ publicKey: "p", privateKey: "k", subject: "mailto:a@b.c" });
    expect(readVapidConfig({ ...env, VAPID_PRIVATE_KEY: "" })).toBeNull();
    expect(readVapidConfig({ ...env, VAPID_SUBJECT: "me@b.c" })).toBeNull();
  });
});

describe("sendPushWith", () => {
  it("returns not configured without VAPID and sends nothing", async () => {
    const send = vi.fn();
    const d = { ...deps([sub(1)], send), vapid: null };
    expect(await sendPushWith(d, { title: "x" })).toEqual({ status: "not_configured" });
    expect(send).not.toHaveBeenCalled();
  });

  it("sends with high urgency and the default TTL, marking success", async () => {
    const send = vi.fn(async () => {});
    const d = deps([sub(1), sub(2)], send);
    const result = await sendPushWith(d, { title: "Hola", url: "/ajustes" });
    expect(result).toEqual({ status: "done", sent: 2, removed: 0, failed: 0 });
    expect(send).toHaveBeenCalledWith(sub(1), expect.stringContaining('"title":"Hola"'), {
      TTL: DEFAULT_TTL_SEC,
      urgency: "high",
      vapid: VAPID,
    });
    expect(d.markSuccess).toHaveBeenCalledWith(1, NOW);
    expect(d.markSuccess).toHaveBeenCalledWith(2, NOW);
  });

  it("honors a custom TTL", async () => {
    const send = vi.fn(async () => {});
    await sendPushWith(deps([sub(1)], send), { title: "x" }, { ttlSec: 30 });
    expect(send).toHaveBeenCalledWith(sub(1), expect.any(String), expect.objectContaining({ TTL: 30 }));
  });

  it("deletes subscriptions answered with 404 or 410 and counts other failures", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const send = vi.fn(async (s: StoredSubscription) => {
      if (s.id === 1) throw statusError(410);
      if (s.id === 2) throw statusError(404);
      if (s.id === 3) throw statusError(500);
    });
    const d = deps([sub(1), sub(2), sub(3), sub(4)], send);
    expect(await sendPushWith(d, { title: "x" })).toEqual({
      status: "done",
      sent: 1,
      removed: 2,
      failed: 1,
    });
    expect(d.remove).toHaveBeenCalledWith(1);
    expect(d.remove).toHaveBeenCalledWith(2);
    expect(d.remove).not.toHaveBeenCalledWith(3);
    expect(warn).toHaveBeenCalledWith("Push failed with status 500");
    expect(String(warn.mock.calls)).not.toContain("push.example");
    warn.mockRestore();
  });
});
