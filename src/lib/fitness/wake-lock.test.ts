import { describe, expect, it, vi } from "vitest";
import { keepScreenOn, type WakeLockDocument, type WakeLockSentinelLike } from "./wake-lock";

function fakeSentinel(release = vi.fn(async () => {})) {
  const s: WakeLockSentinelLike & { release: typeof release } = {
    released: false,
    release: vi.fn(async () => {
      s.released = true;
      await release();
    }),
  };
  return s;
}

function fakeDocument(visibilityState = "visible") {
  const listeners = new Set<() => void>();
  const doc: WakeLockDocument & { fire: (state: string) => void; listeners: Set<() => void> } = {
    visibilityState,
    addEventListener: (_type, l) => listeners.add(l),
    removeEventListener: (_type, l) => listeners.delete(l),
    listeners,
    fire(state) {
      doc.visibilityState = state;
      listeners.forEach((l) => l());
    },
  };
  return doc;
}

const flush = () => new Promise((r) => setTimeout(r, 0));

describe("keepScreenOn", () => {
  it("requests a screen lock on start and releases it on stop", async () => {
    const sentinel = fakeSentinel();
    const request = vi.fn(async () => sentinel);
    const doc = fakeDocument();
    const stop = keepScreenOn({ wakeLock: { request } }, doc);
    await flush();
    expect(request).toHaveBeenCalledWith("screen");
    stop();
    expect(sentinel.release).toHaveBeenCalledTimes(1);
    expect(doc.listeners.size).toBe(0);
  });

  it("does nothing without the Wake Lock API", async () => {
    const doc = fakeDocument();
    const stop = keepScreenOn({}, doc);
    await flush();
    doc.fire("visible");
    expect(() => stop()).not.toThrow();
  });

  it("swallows a refused request", async () => {
    const debug = vi.spyOn(console, "debug").mockImplementation(() => {});
    const request = vi.fn(async () => {
      throw new DOMException("denied", "NotAllowedError");
    });
    const stop = keepScreenOn({ wakeLock: { request } }, fakeDocument());
    await flush();
    expect(request).toHaveBeenCalledTimes(1);
    stop();
    debug.mockRestore();
  });

  it("requests again when the page is visible after the lock was dropped", async () => {
    const first = fakeSentinel();
    const second = fakeSentinel();
    const request = vi.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(second);
    const doc = fakeDocument();
    keepScreenOn({ wakeLock: { request } }, doc);
    await flush();
    // The browser releases the lock when the page is hidden.
    first.released = true;
    doc.fire("hidden");
    expect(request).toHaveBeenCalledTimes(1);
    doc.fire("visible");
    await flush();
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("does not request twice while a lock is held or a request is in flight", async () => {
    let resolve: (s: WakeLockSentinelLike) => void = () => {};
    const request = vi.fn(() => new Promise<WakeLockSentinelLike>((r) => (resolve = r)));
    const doc = fakeDocument();
    keepScreenOn({ wakeLock: { request } }, doc);
    doc.fire("visible");
    expect(request).toHaveBeenCalledTimes(1);
    resolve(fakeSentinel());
    await flush();
    doc.fire("visible");
    await flush();
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("does not request while the page is hidden", async () => {
    const request = vi.fn(async () => fakeSentinel());
    keepScreenOn({ wakeLock: { request } }, fakeDocument("hidden"));
    await flush();
    expect(request).not.toHaveBeenCalled();
  });

  it("releases at once a lock that arrives after stop", async () => {
    let resolve: (s: WakeLockSentinelLike) => void = () => {};
    const request = vi.fn(() => new Promise<WakeLockSentinelLike>((r) => (resolve = r)));
    const stop = keepScreenOn({ wakeLock: { request } }, fakeDocument());
    stop();
    const late = fakeSentinel();
    resolve(late);
    await flush();
    expect(late.release).toHaveBeenCalledTimes(1);
  });

  it("swallows a failing release", async () => {
    const sentinel = fakeSentinel(
      vi.fn(async () => {
        throw new Error("already released");
      })
    );
    const stop = keepScreenOn({ wakeLock: { request: async () => sentinel } }, fakeDocument());
    await flush();
    expect(() => stop()).not.toThrow();
    await flush();
  });
});
