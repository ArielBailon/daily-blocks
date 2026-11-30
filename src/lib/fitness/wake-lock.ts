// Screen Wake Lock for Workout (31d). Keeps the screen on, re-acquires the lock
// when the page becomes visible again (the browser drops it when hidden) and
// fails silently: unsupported browsers or a refused request change nothing.
// navigator/document are injected so this runs in tests without a DOM.

export type WakeLockSentinelLike = {
  released: boolean;
  release: () => Promise<void>;
};

export type WakeLockNavigator = {
  wakeLock?: { request: (type: "screen") => Promise<WakeLockSentinelLike> };
};

export type WakeLockDocument = {
  visibilityState: string;
  addEventListener: (type: "visibilitychange", listener: () => void) => void;
  removeEventListener: (type: "visibilitychange", listener: () => void) => void;
};

function releaseQuietly(sentinel: WakeLockSentinelLike) {
  try {
    sentinel.release().catch(() => {});
  } catch {
    // Already released or unsupported: nothing to do.
  }
}

// Starts holding the lock; the returned function stops and releases it.
export function keepScreenOn(nav: WakeLockNavigator, doc: WakeLockDocument): () => void {
  let sentinel: WakeLockSentinelLike | null = null;
  let requesting = false;
  let stopped = false;

  async function acquire() {
    const wakeLock = nav.wakeLock;
    if (stopped || requesting || !wakeLock) return;
    if (sentinel && !sentinel.released) return;
    if (doc.visibilityState !== "visible") return;
    requesting = true;
    try {
      const next = await wakeLock.request("screen");
      // The component may have unmounted while the request was in flight.
      if (stopped) releaseQuietly(next);
      else sentinel = next;
    } catch (error) {
      console.debug("Screen wake lock unavailable", error);
    } finally {
      requesting = false;
    }
  }

  function onVisibilityChange() {
    if (doc.visibilityState === "visible") void acquire();
  }

  doc.addEventListener("visibilitychange", onVisibilityChange);
  void acquire();

  return () => {
    stopped = true;
    doc.removeEventListener("visibilitychange", onVisibilityChange);
    if (sentinel && !sentinel.released) releaseQuietly(sentinel);
    sentinel = null;
  };
}
