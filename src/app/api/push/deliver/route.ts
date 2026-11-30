import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/fitness/http";
import { readQStashConfig, verifyQStashSignature } from "@/lib/notifications/qstash";
import { pushScheduler } from "@/lib/notifications/scheduler-config";

export const dynamic = "force-dynamic";

const deliveryBody = z.object({
  key: z.string().min(1).max(100),
  version: z.number().int().positive(),
});

// Called by QStash at the scheduled time. Public in the proxy; trust comes from
// the Upstash-Signature over the exact raw body and this endpoint's URL.
export async function POST(request: Request) {
  const config = readQStashConfig();
  if (!config) return jsonError("No encontrado", 404);

  const raw = await request.text();
  if (!(await verifyQStashSignature(config, request.headers.get("upstash-signature"), raw))) {
    return jsonError("Firma inválida", 401);
  }

  let parsed;
  try {
    parsed = deliveryBody.safeParse(JSON.parse(raw));
  } catch {
    return jsonError("JSON inválido", 400);
  }
  if (!parsed.success) return jsonError("Mensaje inválido", 400);

  try {
    // 200 also for stale or repeated messages, so QStash does not retry them.
    return NextResponse.json(await pushScheduler.deliver(parsed.data));
  } catch {
    return jsonError("No se pudo entregar la notificación", 500);
  }
}
