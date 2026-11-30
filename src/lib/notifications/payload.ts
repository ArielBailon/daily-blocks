import { z } from "zod";
import { safeNext } from "@/lib/auth/access";

// What public/sw.js reads from a push. The service worker adds the icon and
// passes `url` as notification data.
export const pushPayload = z
  .object({
    title: z.string().trim().min(1).max(100),
    body: z.string().max(300).optional(),
    url: z
      .string()
      .default("/")
      .refine((url) => safeNext(url) === url, "La URL debe ser una ruta de la app"),
    tag: z.string().min(1).max(64).optional(),
    renotify: z.boolean().optional(),
    vibrate: z.array(z.number().int().min(0).max(10_000)).max(20).optional(),
  })
  // Browsers reject renotify without a tag.
  .transform(({ renotify, ...rest }): typeof rest & { renotify?: true } =>
    rest.tag && renotify ? { ...rest, renotify: true } : rest
  );

export type PushPayloadInput = z.input<typeof pushPayload>;
export type PushPayload = z.output<typeof pushPayload>;
