import type { DeliveryBody, PushTransport } from "./scheduler";

// Development-only transport: QStash cannot call localhost, so the dev server
// fires its own timer. Pending timers are lost on a restart or hot reload.
// Timers live on globalThis so every route bundle shares them.
const globalTimers = globalThis as unknown as {
  __pushTimers?: Map<string, ReturnType<typeof setTimeout>>;
  __pushTimerSeq?: number;
};

export function localTransport(onDue: (body: DeliveryBody) => Promise<unknown>): PushTransport {
  const timers = (globalTimers.__pushTimers ??= new Map());
  return {
    publish: async (body, notBefore) => {
      const id = `local-${(globalTimers.__pushTimerSeq = (globalTimers.__pushTimerSeq ?? 0) + 1)}`;
      const delay = Math.max(0, notBefore.getTime() - Date.now());
      timers.set(
        id,
        setTimeout(() => {
          timers.delete(id);
          onDue(body).catch(() => console.warn("Local scheduled push failed"));
        }, delay)
      );
      return id;
    },
    remove: async (messageId) => {
      clearTimeout(timers.get(messageId));
      timers.delete(messageId);
    },
  };
}
