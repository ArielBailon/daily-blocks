import { pushPayload, type PushPayload, type PushPayloadInput } from "./payload";
import { DEFAULT_TTL_SEC } from "./push";

// Deferred pushes. Every schedule/cancel of a key bumps its version; a message
// carries the version it was published with, and delivery atomically claims
// the record only when that version is still current and SCHEDULED. A stale
// message (failed cancel, QStash retry, old reschedule) therefore never rings.

export type DeliveryBody = { key: string; version: number };

export type ScheduledRecord = {
  id: number;
  key: string;
  payload: PushPayload;
  ttlSec: number;
  providerMessageId: string | null;
  status: "SCHEDULED" | "SENT" | "CANCELLED";
  version: number;
};

export type SchedulerStore = {
  find: (key: string) => Promise<ScheduledRecord | null>;
  // Creates the key with version 1 or bumps its version; status SCHEDULED,
  // providerMessageId cleared. Returns the id and the new version.
  upsertScheduled: (
    key: string,
    data: { sendAt: Date; payload: PushPayload; ttlSec: number }
  ) => Promise<{ id: number; version: number }>;
  setMessageId: (key: string, version: number, messageId: string) => Promise<void>;
  // Bumps the version and sets CANCELLED.
  markCancelled: (key: string) => Promise<void>;
  // SCHEDULED -> SENT only where key and version match; null when nothing matched.
  claim: (key: string, version: number) => Promise<ScheduledRecord | null>;
};

// The swappable part (QStash today, an internal worker for Docker later).
export type PushTransport = {
  publish: (body: DeliveryBody, notBefore: Date) => Promise<string>;
  remove: (messageId: string) => Promise<void>;
};

export type SchedulerDeps = {
  store: SchedulerStore;
  transport: PushTransport | null;
  send: (payload: PushPayload, options: { ttlSec: number }) => Promise<unknown>;
  onPublish?: () => Promise<void>;
};

export type ScheduleResult =
  | { status: "scheduled"; id: number; sendAt: Date }
  | { status: "not_configured" };

async function removeQuietly(transport: PushTransport, messageId: string | null) {
  if (!messageId) return;
  try {
    await transport.remove(messageId);
  } catch {
    // Harmless: delivery checks the version, so the old message cannot ring.
    console.warn("Could not remove a scheduled push message");
  }
}

export async function schedulePush(
  deps: SchedulerDeps,
  key: string,
  sendAt: Date,
  input: PushPayloadInput,
  options: { ttlSec?: number } = {}
): Promise<ScheduleResult> {
  const { store, transport } = deps;
  if (!transport) return { status: "not_configured" };
  const payload = pushPayload.parse(input);

  const previous = await store.find(key);
  const { id, version } = await store.upsertScheduled(key, {
    sendAt,
    payload,
    ttlSec: options.ttlSec ?? DEFAULT_TTL_SEC,
  });
  if (previous?.status === "SCHEDULED") await removeQuietly(transport, previous.providerMessageId);

  const messageId = await transport.publish({ key, version }, sendAt);
  await store.setMessageId(key, version, messageId);
  await deps.onPublish?.();
  return { status: "scheduled", id, sendAt };
}

export async function cancelPush(deps: SchedulerDeps, key: string): Promise<void> {
  const record = await deps.store.find(key);
  if (!record || record.status !== "SCHEDULED") return;
  await deps.store.markCancelled(key);
  if (deps.transport) await removeQuietly(deps.transport, record.providerMessageId);
}

export async function deliverPush(
  deps: SchedulerDeps,
  body: DeliveryBody
): Promise<{ delivered: boolean }> {
  const record = await deps.store.claim(body.key, body.version);
  if (!record) return { delivered: false };
  await deps.send(record.payload, { ttlSec: record.ttlSec });
  return { delivered: true };
}
