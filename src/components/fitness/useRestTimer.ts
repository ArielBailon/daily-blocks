"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { notifyPhaseEnd, unlockAudio } from "@/lib/focus/feedback";
import { restAfterDone, restTimerKey, type RestExercise } from "@/lib/fitness/rest";
import { restPushPayload, type RestOp, type RestOpResponse, type RestTimerDto } from "@/lib/fitness/rest-timer";

// A local end is only announced when it is fresh and visible: if the app was in
// the background, the push already rang.
const MAX_LATE_ALERT_MS = 3000;

type Timer = { endsAtMs: number; version: number };

const toTimer = (dto: RestTimerDto): Timer | null =>
  dto ? { endsAtMs: new Date(dto.endsAt).getTime(), version: dto.version } : null;

function pushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

async function registration(): Promise<ServiceWorkerRegistration | null> {
  if (!pushSupported()) return null;
  return (await navigator.serviceWorker.getRegistration()) ?? null;
}

// Closes the previous rest notification so the next one alerts again.
async function closeRestNotifications(sessionId: number) {
  try {
    const reg = await registration();
    const open = (await reg?.getNotifications({ tag: restTimerKey(sessionId) })) ?? [];
    open.forEach((n) => n.close());
  } catch {
    // Nothing to close.
  }
}

async function showRestNotification(sessionId: number) {
  try {
    if (Notification.permission !== "granted") return;
    const reg = await registration();
    const { title, body, url, tag, vibrate } = restPushPayload(sessionId);
    await reg?.showNotification(title, {
      body,
      tag,
      icon: "/icon/192.png",
      badge: "/icon/192.png",
      data: { url },
      ...(vibrate && { vibrate }),
    } as NotificationOptions);
  } catch {
    // The beep and vibration still happened.
  }
}

// Whether this device will receive the rest push with the screen locked.
function usePushReady(): boolean | null {
  const [ready, setReady] = useState<boolean | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!pushSupported() || Notification.permission !== "granted") return false;
      const reg = await registration();
      return Boolean(await reg?.pushManager.getSubscription());
    })()
      .then((value) => !cancelled && setReady(value))
      .catch(() => !cancelled && setReady(false));
    return () => {
      cancelled = true;
    };
  }, []);
  return ready;
}

export function useRestTimer({
  sessionId,
  initial,
  exercises,
}: {
  sessionId: number;
  initial: RestTimerDto;
  exercises: RestExercise[];
}) {
  const [timer, setTimer] = useState<Timer | null>(() => toTimer(initial));
  // Server clock minus device clock. Starts at 0 (a server-rendered timestamp
  // would be skewed by the time until hydration) and is measured on every
  // answer against the midpoint of its request.
  const [offsetMs, setOffsetMs] = useState(0);
  const [serverPush, setServerPush] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);
  const pushReady = usePushReady();
  const latestRequest = useRef(0);
  const alerted = useRef<number | null>(null);

  const send = useCallback(
    async (op: RestOp) => {
      const seq = ++latestRequest.current;
      void closeRestNotifications(sessionId);
      const sentAt = Date.now();
      try {
        const res = await fetch(`/api/fitness/sessions/${sessionId}/rest-timer`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(op),
        });
        const body = await res.json().catch(() => null);
        if (!res.ok) {
          if (seq === latestRequest.current) {
            setSyncError(
              body?.error ??
                "No se pudo sincronizar el descanso; el aviso con la pantalla bloqueada puede fallar."
            );
          }
          return;
        }
        const data = body as RestOpResponse;
        setOffsetMs(new Date(data.serverNow).getTime() - (sentAt + Date.now()) / 2);
        // A newer tap already changed the bar; its own answer will settle it.
        if (seq !== latestRequest.current) return;
        setTimer(toTimer(data.restTimer));
        setServerPush(data.push);
        setSyncError(null);
      } catch {
        if (seq === latestRequest.current) {
          setSyncError(
            "No se pudo sincronizar el descanso; el aviso con la pantalla bloqueada puede fallar."
          );
        }
      }
    },
    [sessionId]
  );

  // Called on a ✓ (a set going from not completed to completed).
  const done = useCallback(
    (sessionExerciseId: number, setNumber: number) => {
      unlockAudio();
      const rest = restAfterDone(exercises, sessionExerciseId);
      // Start at once with the local rule; the server's answer replaces it.
      setTimer((prev) =>
        rest
          ? { endsAtMs: Date.now() + offsetMs + rest.restSec * 1000, version: prev?.version ?? 0 }
          : null
      );
      void send({ op: "done", sessionExerciseId, setNumber });
    },
    [exercises, offsetMs, send]
  );

  const adjust = useCallback(
    (deltaSec: 30 | -30) => {
      setTimer((prev) => {
        if (!prev) return prev;
        const endsAtMs = prev.endsAtMs + deltaSec * 1000;
        return endsAtMs <= Date.now() + offsetMs ? null : { ...prev, endsAtMs };
      });
      void send({ op: "adjust", deltaSec });
    },
    [offsetMs, send]
  );

  const skip = useCallback(() => {
    setTimer(null);
    void send({ op: "skip" });
  }, [send]);

  // Only detects the end; RestTimerBar repaints the countdown itself, so the
  // workout screen does not re-render while resting. The remaining time is
  // always derived from endsAt, so it stays exact after a reload or a pause.
  useEffect(() => {
    if (!timer) return;
    let id: ReturnType<typeof setTimeout> | undefined;
    const check = () => {
      const remaining = timer.endsAtMs - (Date.now() + offsetMs);
      if (remaining > 0) {
        // Timeouts can fire a little early: check again until it is over.
        id = setTimeout(check, remaining);
        return;
      }
      if (alerted.current !== timer.endsAtMs) {
        alerted.current = timer.endsAtMs;
        if (-remaining <= MAX_LATE_ALERT_MS && document.visibilityState === "visible") {
          notifyPhaseEnd();
          void showRestNotification(sessionId);
        }
      }
      setTimer((current) => (current === timer ? null : current));
    };
    check();
    return () => clearTimeout(id);
  }, [timer, offsetMs, sessionId]);

  return {
    active: timer !== null,
    endsAtMs: timer?.endsAtMs ?? 0,
    offsetMs,
    // Unknown (still checking) counts as ready, so the notice does not flash.
    pushOff: pushReady === false || !serverPush,
    syncError,
    done,
    adjust,
    skip,
  };
}
