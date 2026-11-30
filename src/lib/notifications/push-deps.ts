import { sendNotification } from "web-push";
import { prisma } from "@/lib/prisma";
import { readVapidConfig } from "./config";
import type { PushDeps } from "./push";

export function defaultPushDeps(): PushDeps {
  return {
    vapid: readVapidConfig(),
    list: () =>
      prisma.pushSubscription.findMany({
        select: { id: true, endpoint: true, p256dh: true, auth: true },
      }),
    markSuccess: async (id, at) => {
      await prisma.pushSubscription.updateMany({ where: { id }, data: { lastSuccessAt: at } });
    },
    remove: async (id) => {
      await prisma.pushSubscription.deleteMany({ where: { id } });
    },
    send: async (sub, body, { TTL, urgency, vapid }) => {
      await sendNotification(
        { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
        body,
        {
          TTL,
          urgency,
          vapidDetails: {
            subject: vapid.subject,
            publicKey: vapid.publicKey,
            privateKey: vapid.privateKey,
          },
        }
      );
    },
  };
}
