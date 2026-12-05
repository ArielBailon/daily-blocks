"use client";

import { useEffect, useState } from "react";

type State = "checking" | "unsupported" | "not_configured" | "denied" | "off" | "on";

const BUTTON =
  "min-h-11 rounded-lg bg-accent px-5 font-semibold text-accent-foreground transition-colors enabled:hover:bg-accent/85 disabled:opacity-50";
const SECONDARY =
  "min-h-11 rounded-lg border border-muted px-5 transition-colors enabled:hover:border-accent disabled:opacity-50";

function keyToBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const base64 = (base64url + "=".repeat((4 - (base64url.length % 4)) % 4))
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  const raw = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

function isSupported() {
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error("timeout")), ms)),
  ]);
}

const registration = () => withTimeout(navigator.serviceWorker.ready, 10_000);

async function saveSubscription(sub: PushSubscription) {
  const res = await fetch("/api/push/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(sub.toJSON()),
  });
  if (!res.ok) throw new Error("save");
}

export function NotificationsCard({ publicKey }: { publicKey: string | null }) {
  const [state, setState] = useState<State>("checking");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function detect(): Promise<State> {
      if (!isSupported()) return "unsupported";
      if (!publicKey) return "not_configured";
      if (Notification.permission === "denied") return "denied";
      const sub = await (await registration()).pushManager.getSubscription();
      if (!sub) return "off";
      // Re-send so the server keeps it even if its row was removed.
      saveSubscription(sub).catch(() => {});
      return "on";
    }
    detect()
      .then((next) => !cancelled && setState(next))
      .catch(() => {
        if (cancelled) return;
        setState("off");
        setError("No se pudo leer el estado de las notificaciones en este dispositivo.");
      });
    return () => {
      cancelled = true;
    };
  }, [publicKey]);

  async function run(action: () => Promise<void>) {
    setPending(true);
    setError(null);
    setInfo(null);
    try {
      await action();
    } catch {
      setError("Algo salió mal. Intenta de nuevo.");
    }
    setPending(false);
  }

  const enable = () =>
    run(async () => {
      const permission = await Notification.requestPermission();
      if (permission === "denied") return setState("denied");
      if (permission !== "granted") {
        setInfo("No se concedió el permiso.");
        return;
      }
      const reg = await registration();
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: keyToBytes(publicKey!),
      });
      try {
        await saveSubscription(sub);
      } catch (err) {
        await sub.unsubscribe().catch(() => {});
        throw err;
      }
      setState("on");
    });

  const disable = () =>
    run(async () => {
      const sub = await (await registration()).pushManager.getSubscription();
      if (sub) {
        const res = await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        if (!res.ok) throw new Error("delete");
        await sub.unsubscribe();
      }
      setState("off");
    });

  const sendTest = () =>
    run(async () => {
      const res = await fetch("/api/push/test", { method: "POST" });
      const body = (await res.json().catch(() => ({}))) as { sent?: number; error?: string };
      if (!res.ok) {
        setError(body.error ?? "No se pudo enviar la notificación.");
        return;
      }
      const sent = body.sent ?? 0;
      setInfo(
        sent === 0
          ? "No hay dispositivos suscritos que la reciban."
          : `Enviada a ${sent} ${sent === 1 ? "dispositivo" : "dispositivos"}.`
      );
    });

  const scheduleTest = () =>
    run(async () => {
      const res = await fetch("/api/push/test-scheduled", { method: "POST" });
      const body = (await res.json().catch(() => ({}))) as { sendAt?: string; error?: string };
      if (!res.ok || !body.sendAt) {
        setError(body.error ?? "No se pudo programar la notificación.");
        return;
      }
      const time = new Date(body.sendAt).toLocaleTimeString("es", { hour12: false });
      setInfo(`Programada para las ${time}.`);
    });

  return (
    <section className="flex flex-col gap-4 rounded-xl border border-muted bg-surface p-4">
      <h2 className="text-xl font-semibold">Notificaciones</h2>

      {state === "checking" && <p className="text-muted-foreground">Revisando este dispositivo…</p>}

      {state === "unsupported" && (
        <p className="text-muted-foreground">
          Este navegador no puede recibir notificaciones. En iPhone, primero instala la app en la
          pantalla de inicio y ábrela desde ahí.
        </p>
      )}

      {state === "not_configured" && (
        <p className="text-muted-foreground">
          Las notificaciones no están configuradas en el servidor: faltan VAPID_PUBLIC_KEY,
          VAPID_PRIVATE_KEY o VAPID_SUBJECT.
        </p>
      )}

      {state === "denied" && (
        <p className="text-muted-foreground">
          Bloqueaste las notificaciones para esta app. Para activarlas, permítelas en los ajustes
          del sitio de tu navegador y recarga la página.
        </p>
      )}

      {state === "off" && (
        <>
          <p className="text-muted-foreground">
            Este dispositivo no recibe notificaciones. El navegador te pedirá permiso al activarlas.
          </p>
          <div>
            <button type="button" onClick={enable} disabled={pending} className={BUTTON}>
              {pending ? "Activando" : "Activar notificaciones"}
            </button>
          </div>
        </>
      )}

      {state === "on" && (
        <>
          <p className="text-muted-foreground">Este dispositivo recibe notificaciones.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={sendTest} disabled={pending} className={BUTTON}>
              Enviar notificación de prueba
            </button>
            <button type="button" onClick={scheduleTest} disabled={pending} className={SECONDARY}>
              Notificación de prueba en 60 s
            </button>
            <button type="button" onClick={disable} disabled={pending} className={SECONDARY}>
              Desactivar en este dispositivo
            </button>
          </div>
        </>
      )}

      {info && (
        <p role="status" className="text-sm text-muted-foreground">
          {info}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-status-red">
          {error}
        </p>
      )}
    </section>
  );
}
