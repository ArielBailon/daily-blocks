import type { VapidConfig } from "./config";
import { pushPayload, type PushPayloadInput } from "./payload";

export const DEFAULT_TTL_SEC = 60;

export type StoredSubscription = { id: number; endpoint: string; p256dh: string; auth: string };

export type SendOptions = { ttlSec?: number };

export type SendResult =
  | { status: "not_configured" }
  | { status: "done"; sent: number; removed: number; failed: number };

export type PushDeps = {
  vapid: VapidConfig | null;
  list: () => Promise<StoredSubscription[]>;
  markSuccess: (id: number, at: Date) => Promise<void>;
  remove: (id: number) => Promise<void>;
  send: (
    sub: StoredSubscription,
    body: string,
    options: { TTL: number; urgency: "high"; vapid: VapidConfig }
  ) => Promise<void>;
  now?: () => Date;
};

function statusCodeOf(error: unknown): number | null {
  const code = (error as { statusCode?: unknown } | null)?.statusCode;
  return typeof code === "number" ? code : null;
}

// Sends one payload to every stored subscription. 404/410 mean the browser
// dropped the subscription, so the row is deleted. Logs only status codes.
export async function sendPushWith(
  deps: PushDeps,
  input: PushPayloadInput,
  options: SendOptions = {}
): Promise<SendResult> {
  if (!deps.vapid) return { status: "not_configured" };
  const vapid = deps.vapid;
  const body = JSON.stringify(pushPayload.parse(input));
  const TTL = options.ttlSec ?? DEFAULT_TTL_SEC;
  const now = deps.now ?? (() => new Date());

  const outcomes = await Promise.all(
    (await deps.list()).map(async (sub) => {
      try {
        await deps.send(sub, body, { TTL, urgency: "high", vapid });
        await deps.markSuccess(sub.id, now());
        return "sent" as const;
      } catch (error) {
        const code = statusCodeOf(error);
        if (code === 404 || code === 410) {
          await deps.remove(sub.id);
          return "removed" as const;
        }
        console.warn(`Push failed with status ${code ?? "unknown"}`);
        return "failed" as const;
      }
    })
  );

  const count = (k: string) => outcomes.filter((o) => o === k).length;
  return { status: "done", sent: count("sent"), removed: count("removed"), failed: count("failed") };
}

// Production wiring (Prisma + web-push), loaded lazily so tests of
// sendPushWith never touch the database or the network.
export async function sendPush(input: PushPayloadInput, options: SendOptions = {}) {
  const { defaultPushDeps } = await import("./push-deps");
  return sendPushWith(defaultPushDeps(), input, options);
}
