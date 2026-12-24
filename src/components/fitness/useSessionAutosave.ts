"use client";

import { useCallback, useEffect, useState } from "react";
import { createAutosave, SAVE_TIMEOUT_MS, type Card, type SaveStatus } from "@/lib/fitness/autosave";
import type { SessionDto } from "@/lib/fitness/sessions";

type SaveResponse = Partial<Pick<SessionDto, "exercises" | "returnSession" | "readiness">>;

// "not-done": the server does not have the change. "unknown": it may have it.
export type SaveFailure = "not-done" | "unknown";
const NOT_DONE_STATUS = [400, 404, 409];

// Saves for one workout session. The queue lives as long as the screen, which
// remounts per session.
export function useSessionAutosave(sessionId: number, cards: Card[]) {
  const url = `/api/fitness/sessions/${sessionId}`;
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [error, setError] = useState<string | null>(null);

  const send = useCallback(
    async (
      body: object,
      keepalive = false,
      signal?: AbortSignal,
      // The caller shows the failure itself: only what a retry cannot fix goes here.
      ownError = false
    ): Promise<SaveResponse | SaveFailure> => {
      try {
        const res = await fetch(url, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
          keepalive,
          signal,
        });
        if (!res.ok) {
          if (ownError && res.status >= 500) return "unknown";
          const data = await res.json().catch(() => null);
          const message: string = data?.error ?? "Error al guardar la sesión";
          setError(
            res.status === 404 || res.status === 409
              ? `${message} Recarga la página.`
              : message
          );
          return NOT_DONE_STATUS.includes(res.status) ? "not-done" : "unknown";
        }
        // An answer cut halfway is a lost connection too.
        const data = await res.json();
        setError(null);
        return data;
      } catch {
        if (!ownError) setError("Sin conexión. Los cambios se guardarán al reintentar.");
        return "unknown";
      }
    },
    [url]
  );

  const [autosave] = useState(() =>
    createAutosave(
      async (body, keepalive, signal) => typeof (await send(body, keepalive, signal)) !== "string",
      (next) => {
        setStatus(next);
        // Everything is saved, even if the copy sent on exit failed.
        if (next === "idle") setError(null);
      }
    )
  );
  const { flush, queue, watchNotes } = autosave;

  useEffect(() => autosave.setCards(cards), [autosave, cards]);

  // Structural changes need the new ids back, so they wait for pending edits first.
  // `repeatable`: sending it twice is harmless, so it can have a time limit.
  const structural = useCallback(
    async (body: object, repeatable = false): Promise<SaveResponse | null> => {
      if (!(await flush())) return null;
      setStatus("saving");
      const result = await send(body, false, repeatable ? AbortSignal.timeout(SAVE_TIMEOUT_MS) : undefined);
      const saved = typeof result !== "string";
      setStatus(saved ? "idle" : "error");
      return saved ? result : null;
    },
    [flush, send]
  );

  // Not `structural`: it must not wait for pending edits. Repeating a removal is
  // harmless, so it can have a time limit.
  const removeExercise = useCallback(
    (id: number) =>
      autosave.removeExercise(
        id,
        async () =>
          typeof (await send({ removeExercise: { id } }, false, AbortSignal.timeout(SAVE_TIMEOUT_MS), true)) !==
          "string"
      ),
    [autosave, send]
  );

  // The first attempt waits for pending edits: the server rejects it while it has a
  // completed set, and rejects a note of the old exercise once it is gone. A repeat goes
  // straight out: nothing of that card was queued since, and a failing save must not hold
  // it. Both have a time limit, because repeating a substitution is harmless.
  const replaceExercise = useCallback(
    async (id: number, exerciseId: number, repeat: boolean): Promise<SaveResponse | SaveFailure> => {
      if (!repeat && (!(await flush()) || !navigator.onLine)) return "not-done";
      autosave.startReplace(id);
      const result = await send(
        { replaceExercise: { id, exerciseId } },
        false,
        AbortSignal.timeout(SAVE_TIMEOUT_MS),
        true
      );
      // It sends what is still unsaved: a good answer cleared the shown error.
      if (result !== "unknown") autosave.endReplace(id, result === "not-done" ? null : exerciseId);
      return result;
    },
    [autosave, flush, send]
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

  return { status, error, queue, flush, watchNotes, structural, replaceExercise, removeExercise };
}
