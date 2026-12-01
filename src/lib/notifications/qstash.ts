import { Client, Receiver } from "@upstash/qstash";
import type { PushTransport } from "./scheduler";

export const DELIVER_PATH = "/api/push/deliver";

export type QStashConfig = {
  token: string;
  currentSigningKey: string;
  nextSigningKey: string;
  // Public https origin QStash calls back, e.g. https://depth30.arielbailon.dev
  appBaseUrl: string;
  // Optional regional endpoint shown in the Upstash console.
  qstashUrl: string | null;
};

export function readQStashConfig(
  env: Record<string, string | undefined> = process.env
): QStashConfig | null {
  const token = env.QSTASH_TOKEN?.trim();
  const currentSigningKey = env.QSTASH_CURRENT_SIGNING_KEY?.trim();
  const nextSigningKey = env.QSTASH_NEXT_SIGNING_KEY?.trim();
  const appBaseUrl = env.APP_BASE_URL?.trim().replace(/\/+$/, "");
  if (!token || !currentSigningKey || !nextSigningKey || !appBaseUrl) return null;
  // QStash cannot reach localhost or plain http.
  if (!appBaseUrl.startsWith("https://")) return null;
  return { token, currentSigningKey, nextSigningKey, appBaseUrl, qstashUrl: env.QSTASH_URL?.trim() || null };
}

export const deliverUrl = (config: QStashConfig) => `${config.appBaseUrl}${DELIVER_PATH}`;

export function qstashTransport(config: QStashConfig): PushTransport {
  const client = new Client({ token: config.token, ...(config.qstashUrl && { baseUrl: config.qstashUrl }) });
  return {
    publish: async (body, notBefore) => {
      const { messageId } = await client.publishJSON({
        url: deliverUrl(config),
        body,
        // Unix seconds; a past time is delivered right away.
        notBefore: Math.floor(notBefore.getTime() / 1000),
      });
      return messageId;
    },
    remove: async (messageId) => {
      await client.messages.cancel(messageId);
    },
  };
}

// True only for a genuine QStash call to this exact endpoint.
export async function verifyQStashSignature(
  config: QStashConfig,
  signature: string | null,
  body: string
): Promise<boolean> {
  if (!signature) return false;
  const receiver = new Receiver({
    currentSigningKey: config.currentSigningKey,
    nextSigningKey: config.nextSigningKey,
  });
  try {
    return await receiver.verify({ signature, body, url: deliverUrl(config), clockTolerance: 5 });
  } catch {
    return false;
  }
}
