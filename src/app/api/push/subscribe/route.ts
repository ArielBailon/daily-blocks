import { NextResponse } from "next/server";
import { jsonError, parseBody } from "@/lib/fitness/http";
import { prisma } from "@/lib/prisma";
import { subscribeInput, unsubscribeInput } from "@/lib/validation/push";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const parsed = await parseBody(request, subscribeInput);
  if ("response" in parsed) return parsed.response;
  const { endpoint, keys } = parsed.data;

  try {
    await prisma.pushSubscription.upsert({
      where: { endpoint },
      create: { endpoint, p256dh: keys.p256dh, auth: keys.auth },
      update: { p256dh: keys.p256dh, auth: keys.auth },
    });
    return NextResponse.json({ ok: true });
  } catch {
    return jsonError("No se pudo guardar la suscripción", 500);
  }
}

export async function DELETE(request: Request) {
  const parsed = await parseBody(request, unsubscribeInput);
  if ("response" in parsed) return parsed.response;

  try {
    await prisma.pushSubscription.deleteMany({ where: { endpoint: parsed.data.endpoint } });
    return NextResponse.json({ ok: true });
  } catch {
    return jsonError("No se pudo quitar la suscripción", 500);
  }
}
