"use client";

import { useCallback, useEffect, useState } from "react";
import { createAutosave, type SaveStatus } from "@/lib/fitness/autosave";
import type { SessionDto } from "@/lib/fitness/sessions";

type SaveResponse = Partial<Pick<SessionDto, "exercises" | "returnSession" | "readiness">>;

// Saves for one workout session. The queue lives as long as the screen, which
// remounts per session.
export function useSessionAutosave(sessionId: number) {
  const url = `/api/fitness/sessions/${sessionId}`;
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [error, setError] = useState<string | null>(null);

  const send = useCallback(
    async (
      body: object,
      keepalive = false,
      signal?: AbortSignal
    ): Promise<SaveResponse | null> => {
      try {
        const res = await fetch(url, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
          keepalive,
          signal,
        });
        if (!res.ok) {
          const data = await res.json().catch(() => null);
          const message: string = data?.error ?? "Error al guardar la sesión";
          setError(
            res.status === 404 || res.status === 409
              ? `${message} Recarga la página.`
              : message
          );
          return null;
        }
        // An answer cut halfway is a lost connection too.
        const data = await res.json();
        setError(null);
        return data;
      } catch {
        setError("Sin conexión. Los cambios se guardarán al reintentar.");
        return null;
      }
    },
    [url]
  );

  const [autosave] = useState(() =>
    createAutosave(
      async (body, keepalive, signal) => (await send(body, keepalive, signal)) !== null,
      (next) => {
        setStatus(next);
        // Everything is saved, even if the copy sent on exit failed.
        if (next === "idle") setError(null);
      }
    )
  );
  const { flush, queue, dropExercise } = autosave;

  // Structural changes need the new ids back, so they wait for pending edits first.
  const structural = useCallback(
    async (body: object): Promise<SaveResponse | null> => {
      if (!(await flush())) return null;
      setStatus("saving");
      const result = await send(body);
      setStatus(result ? "idle" : "error");
      return result;
    },
    [flush, send]
  );

  // Save on tab close or when the app goes to the background, and send what is
  // left when it comes back.
  useEffect(() => {
    const { saveOnExit, retry } = autosave;
    function onVisibility() {
      if (document.visibilityState === "hidden") saveOnExit();
      else retry();
    }
    window.addEventListener("pagehide", saveOnExit);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", saveOnExit);
      document.removeEventListener("visibilitychange", onVisibility);
      saveOnExit();
    };
  }, [autosave]);

  return { status, error, queue, flush, structural, dropExercise };
}
