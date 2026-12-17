import { DEFAULT_CATEGORIES } from "@/lib/activitywatch/categories";
import { prisma } from "@/lib/prisma";
import type { UsageRule } from "@/lib/validation/usage";

// The PC's ActivityWatch category rules (46a), so the phone classifies with
// the same rules. A single row; without it, ActivityWatch's defaults.

export type UsageRulesDto = {
  rules: UsageRule[];
  source: "pc" | "default";
  updatedAt: string | null;
};

export function defaultUsageRules(): UsageRule[] {
  return DEFAULT_CATEGORIES.map(([path, rule]) => ({
    path: [...path],
    regex: rule.regex,
    ignoreCase: rule.ignore_case ?? false,
  }));
}

export async function getUsageRules(): Promise<UsageRulesDto> {
  const row = await prisma.usageRules.findUnique({ where: { id: 1 } });
  if (!row) return { rules: defaultUsageRules(), source: "default", updatedAt: null };
  // Validated on write (src/lib/validation/usage.ts).
  return { rules: row.rules as UsageRule[], source: "pc", updatedAt: row.updatedAt.toISOString() };
}

export async function saveUsageRules(
  rules: UsageRule[]
): Promise<{ rules: UsageRule[]; updatedAt: string }> {
  const row = await prisma.usageRules.upsert({
    where: { id: 1 },
    create: { id: 1, rules },
    update: { rules },
  });
  return { rules: row.rules as UsageRule[], updatedAt: row.updatedAt.toISOString() };
}
