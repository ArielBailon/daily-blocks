import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@/generated/prisma/client";

// In-memory stand-in for the two Prisma delegates the usage service uses.
type Row = {
  device: "PHONE" | "PC";
  date: Date;
  totalSeconds: number;
  unlocks: number | null;
  apps: unknown;
  categories: unknown;
  measuredAt: Date;
  updatedAt: Date;
};

const db = vi.hoisted(() => ({
  days: [] as Row[],
  rules: null as { rules: unknown; updatedAt: Date } | null,
  tick: 0,
  // Runs right before create, to simulate a concurrent upload.
  beforeCreate: null as null | (() => void),
}));

const stamp = () => new Date(Date.UTC(2026, 11, 16, 23, 0, db.tick++));
const sameKey = (row: Row, device: string, date: Date) =>
  row.device === device && row.date.getTime() === date.getTime();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    usageDay: {
      updateMany: async ({ where, data }: { where: Row & { measuredAt: { lte: Date } }; data: Partial<Row> }) => {
        const row = db.days.find(
          (r) => sameKey(r, where.device, where.date) && r.measuredAt <= where.measuredAt.lte
        );
        if (!row) return { count: 0 };
        Object.assign(row, data, { updatedAt: stamp() });
        return { count: 1 };
      },
      create: async ({ data }: { data: Row }) => {
        db.beforeCreate?.();
        if (db.days.some((r) => sameKey(r, data.device, data.date))) {
          throw new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
            code: "P2002",
            clientVersion: "test",
          });
        }
        const row = { ...data, updatedAt: stamp() };
        db.days.push(row);
        return row;
      },
      findUniqueOrThrow: async ({ where }: { where: { device_date: { device: string; date: Date } } }) => {
        const row = db.days.find((r) => sameKey(r, where.device_date.device, where.device_date.date));
        if (!row) throw new Error("not found");
        return row;
      },
      findMany: async ({ where }: { where: { date: Date } }) =>
        db.days.filter((r) => r.date.getTime() === where.date.getTime()),
    },
    usageRules: {
      findUnique: async () => db.rules,
      upsert: async ({ update }: { update: { rules: unknown } }) => {
        db.rules = { rules: update.rules, updatedAt: stamp() };
        return db.rules;
      },
    },
  },
}));

import { loadUsageDay, saveUsageDay } from "./days";
import { defaultUsageRules, getUsageRules, saveUsageRules } from "./rules";
import type { UsageDayInput } from "@/lib/validation/usage";

const DATE = new Date(Date.UTC(2026, 11, 16));
const at = (minute: number) => new Date(Date.UTC(2026, 11, 16, 22, minute));

const day = (minute: number, over: Partial<UsageDayInput> = {}): UsageDayInput => ({
  measuredAt: at(minute),
  totalSeconds: 100,
  unlocks: 5,
  apps: [
    { name: "YouTube", seconds: 60 },
    { name: "Chrome", seconds: 40 },
  ],
  categories: [{ path: ["Media", "Video"], seconds: 60 }],
  ...over,
});

beforeEach(() => {
  db.days = [];
  db.rules = null;
  db.tick = 0;
  db.beforeCreate = null;
});

describe("saveUsageDay", () => {
  it("stores the first upload of a day", async () => {
    const result = await saveUsageDay("phone", DATE, day(10));
    expect(result.stored).toBe(true);
    expect(db.days).toHaveLength(1);
    expect(db.days[0]).toMatchObject({ device: "PHONE", totalSeconds: 100, unlocks: 5 });
    expect(result.updatedAt).toEqual(db.days[0].updatedAt);
  });

  it("replaces the whole day with a newer measurement, without summing", async () => {
    await saveUsageDay("phone", DATE, day(10));
    const result = await saveUsageDay(
      "phone",
      DATE,
      day(20, { totalSeconds: 30, apps: [{ name: "Chrome", seconds: 30 }], categories: [] })
    );
    expect(result.stored).toBe(true);
    expect(db.days).toHaveLength(1);
    expect(db.days[0]).toMatchObject({
      totalSeconds: 30,
      apps: [{ name: "Chrome", seconds: 30 }],
      categories: [],
      measuredAt: at(20),
    });
  });

  it("stores again with the same measuredAt (idempotent retry)", async () => {
    await saveUsageDay("phone", DATE, day(10));
    expect((await saveUsageDay("phone", DATE, day(10, { totalSeconds: 100 }))).stored).toBe(true);
    expect(db.days).toHaveLength(1);
  });

  it("does not overwrite a newer day with an older upload", async () => {
    await saveUsageDay("phone", DATE, day(20, { totalSeconds: 500 }));
    const before = { ...db.days[0] };
    const result = await saveUsageDay("phone", DATE, day(10, { totalSeconds: 1 }));
    expect(result).toEqual({ stored: false, updatedAt: before.updatedAt });
    expect(db.days[0]).toEqual(before);
  });

  it("keeps the devices apart", async () => {
    await saveUsageDay("phone", DATE, day(10));
    await saveUsageDay("pc", DATE, day(5, { unlocks: null }));
    expect(db.days.map((r) => r.device).sort()).toEqual(["PC", "PHONE"]);
  });

  it("retries the replace when a concurrent upload created the row first", async () => {
    db.beforeCreate = () => {
      db.beforeCreate = null;
      db.days.push({ ...day(5), device: "PHONE", date: DATE, updatedAt: stamp() } as Row);
    };
    const result = await saveUsageDay("phone", DATE, day(10, { totalSeconds: 77 }));
    expect(result.stored).toBe(true);
    expect(db.days).toHaveLength(1);
    expect(db.days[0]).toMatchObject({ totalSeconds: 77, measuredAt: at(10) });
  });

  it("reports stored: false when the concurrent upload was newer", async () => {
    db.beforeCreate = () => {
      db.beforeCreate = null;
      db.days.push({ ...day(30), device: "PHONE", date: DATE, updatedAt: stamp() } as Row);
    };
    const result = await saveUsageDay("phone", DATE, day(10, { totalSeconds: 77 }));
    expect(result.stored).toBe(false);
    expect(db.days[0]).toMatchObject({ totalSeconds: 100, measuredAt: at(30) });
  });
});

describe("loadUsageDay", () => {
  const TODAY = new Date(Date.UTC(2026, 11, 17));
  const NOW = new Date("2026-12-17T15:00:00.000Z");

  it("returns both devices separately, sorted by seconds, null when absent", async () => {
    await saveUsageDay(
      "phone",
      DATE,
      day(10, {
        apps: [
          { name: "Chrome", seconds: 40 },
          { name: "YouTube", seconds: 60 },
        ],
        categories: [
          { path: ["Work"], seconds: 10 },
          { path: ["Media", "Video"], seconds: 60 },
        ],
      })
    );

    const result = await loadUsageDay(DATE, TODAY, NOW);
    expect(result).toEqual({
      date: "2026-12-16",
      today: "2026-12-17",
      serverNow: "2026-12-17T15:00:00.000Z",
      phone: {
        totalSeconds: 100,
        unlocks: 5,
        apps: [
          { name: "YouTube", seconds: 60 },
          { name: "Chrome", seconds: 40 },
        ],
        categories: [
          { path: ["Media", "Video"], seconds: 60 },
          { path: ["Work"], seconds: 10 },
        ],
        measuredAt: "2026-12-16T22:10:00.000Z",
        updatedAt: db.days[0].updatedAt.toISOString(),
      },
      pc: null,
    });
  });

  it("returns null for both devices on a day without data", async () => {
    const result = await loadUsageDay(DATE, TODAY, NOW);
    expect(result.phone).toBeNull();
    expect(result.pc).toBeNull();
  });
});

describe("usage rules", () => {
  it("returns ActivityWatch's defaults when no rules were uploaded", async () => {
    const result = await getUsageRules();
    expect(result.source).toBe("default");
    expect(result.updatedAt).toBeNull();
    expect(result.rules).toEqual(defaultUsageRules());
    expect(result.rules).toContainEqual({
      path: ["Work", "Programming", "ActivityWatch"],
      regex: "ActivityWatch|aw-",
      ignoreCase: true,
    });
    expect(result.rules).toContainEqual({
      path: ["Media", "Games"],
      regex: "Minecraft|RimWorld",
      ignoreCase: false,
    });
  });

  it("returns the uploaded rules with source pc", async () => {
    const rules = [{ path: ["Work"], regex: "Code", ignoreCase: false }];
    const saved = await saveUsageRules(rules);
    expect(saved.rules).toEqual(rules);
    expect(await getUsageRules()).toEqual({ rules, source: "pc", updatedAt: saved.updatedAt });
  });
});
