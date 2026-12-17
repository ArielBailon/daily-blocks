import { prisma } from "@/lib/prisma";
import { crossedWarnThreshold, DAILY_LIMIT, utcDay } from "./budget";
import { localTransport } from "./local";
import type { PushPayload, PushPayloadInput } from "./payload";
import { sendPush } from "./push";
import { qstashTransport, readQStashConfig } from "./qstash";
import {
  cancelPush,
  deliverPush,
  schedulePush,
  type DeliveryBody,
  type ScheduledRecord,
  type SchedulerDeps,
  type SchedulerStore,
} from "./scheduler";

const store: SchedulerStore = {
  find: async (key) => {
    const row = await prisma.scheduledPush.findUnique({ where: { key } });
    return row && toRecord(row);
  },
  upsertScheduled: async (key, { sendAt, payload, ttlSec }) => {
    const data = { sendAt, payload, ttlSec, status: "SCHEDULED" as const, providerMessageId: null };
    const row = await prisma.scheduledPush.upsert({
      where: { key },
      create: { key, ...data },
      update: { ...data, version: { increment: 1 } },
      select: { id: true, version: true },
    });
    return row;
  },
  setMessageId: async (key, version, messageId) => {
    await prisma.scheduledPush.updateMany({ where: { key, version }, data: { providerMessageId: messageId } });
  },
  markCancelled: async (key) => {
    await prisma.scheduledPush.update({
      where: { key },
      data: { status: "CANCELLED", version: { increment: 1 } },
    });
  },
  claim: async (key, version) => {
    const { count } = await prisma.scheduledPush.updateMany({
      where: { key, version, status: "SCHEDULED" },
      data: { status: "SENT" },
    });
    if (count !== 1) return null;
    const row = await prisma.scheduledPush.findUnique({ where: { key } });
    return row && toRecord(row);
  },
};

function toRecord(row: {
  id: number;
  key: string;
  payload: unknown;
  ttlSec: number;
  providerMessageId: string | null;
  status: ScheduledRecord["status"];
  version: number;
}): ScheduledRecord {
  return { ...row, payload: row.payload as PushPayload };
}

async function countPublish() {
  const { count } = await prisma.pushDailyCount.upsert({
    where: { day: utcDay(new Date()) },
    create: { day: utcDay(new Date()), count: 1 },
    update: { count: { increment: 1 } },
  });
  if (crossedWarnThreshold(count)) {
    console.warn(`QStash: ${count} mensajes hoy (límite gratuito ${DAILY_LIMIT})`);
  }
}

// QStash when configured; the in-process timer only outside production.
function deps(): SchedulerDeps {
  const send = (payload: PushPayload, options: { ttlSec: number }) => sendPush(payload, options);
  const qstash = readQStashConfig();
  if (qstash) {
    return {
      store,
      send,
      transport: qstashTransport(qstash),
      onPublish: () => countPublish().catch(() => console.warn("Could not count a QStash publish")),
    };
  }
  const base: SchedulerDeps = { store, send, transport: null };
  if (process.env.NODE_ENV !== "production") {
    base.transport = localTransport((body) => deliverPush(base, body));
  }
  return base;
}

export const pushScheduler = {
  schedule: (key: string, sendAt: Date, payload: PushPayloadInput, options?: { ttlSec?: number }) =>
    schedulePush(deps(), key, sendAt, payload, options),
  cancel: (key: string) => cancelPush(deps(), key),
  deliver: (body: DeliveryBody) => deliverPush(deps(), body),
  // Pending pushes whose key starts with the prefix (35b: one day's blocks).
  listScheduled: async (prefix: string) => {
    const rows = await prisma.scheduledPush.findMany({
      where: { key: { startsWith: prefix }, status: "SCHEDULED" },
      select: { key: true, sendAt: true, payload: true, providerMessageId: true },
    });
    return rows.map((r) => ({ ...r, payload: r.payload as PushPayload }));
  },
};
