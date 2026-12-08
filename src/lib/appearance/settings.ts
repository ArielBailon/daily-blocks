import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { DEFAULT_APPEARANCE, normalizeHex, type Appearance } from "./palette";

// The single palette row (38a). Every page renders through this, so a missing
// row or a database error falls back to the default instead of failing.
// Cached per request: the viewport and the root layout share one query.
export const getAppearance = cache(async (): Promise<Appearance> => {
  try {
    const row = await prisma.appearanceSettings.findUnique({ where: { id: 1 } });
    if (!row) return { ...DEFAULT_APPEARANCE };
    const background = normalizeHex(row.background);
    const foreground = normalizeHex(row.foreground);
    const accent = normalizeHex(row.accent);
    // Stored values are validated on write; re-check because they reach a <style>.
    if (!background || !foreground || !accent) return { ...DEFAULT_APPEARANCE };
    return { background, foreground, accent };
  } catch {
    return { ...DEFAULT_APPEARANCE };
  }
});

export async function updateAppearance(values: Appearance): Promise<Appearance> {
  const row = await prisma.appearanceSettings.upsert({
    where: { id: 1 },
    create: { id: 1, ...values },
    update: values,
  });
  return { background: row.background, foreground: row.foreground, accent: row.accent };
}
