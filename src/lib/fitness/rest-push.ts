import { readVapidConfig } from "@/lib/notifications/config";
import { pushScheduler } from "@/lib/notifications/scheduler-config";
import { syncRestPush, type PushAction, type RestOpDeps, type RestPushDeps } from "./rest-timer";
import { applyRestOp } from "./sessions";

// Real dependencies of the rest timer: VAPID + the 30c push scheduler + Prisma.
export const restPushDeps: RestPushDeps = {
  configured: () => readVapidConfig() !== null,
  schedule: (key, at, payload, options) => pushScheduler.schedule(key, at, payload, options),
  cancel: (key) => pushScheduler.cancel(key),
};

export const restOpDeps: RestOpDeps = {
  apply: applyRestOp,
  push: restPushDeps,
  now: () => new Date(),
};

// After finish/discard cleared the timer: best effort, never throws.
export function cancelRestPush(sessionId: number): Promise<boolean> {
  const cancel: PushAction = { kind: "cancel" };
  return syncRestPush(restPushDeps, sessionId, cancel);
}
