import { describe, expect, it } from "vitest";
import {
  parseUsageDate,
  parseUsageDayBody,
  parseUsageDevice,
  parseUsageRulesBody,
  type UsageDeviceParam,
} from "./usage";

const TODAY = new Date(Date.UTC(2026, 11, 16));
// 17:43 in Guayaquil (UTC-5).
const NOW = Date.UTC(2026, 11, 16, 22, 43);

describe("parseUsageDate", () => {
  it.each(["2026-12-09", "2026-12-12", "2026-12-16"])("accepts %s (today - 7 to today)", (raw) => {
    const result = parseUsageDate(raw, TODAY);
    expect(result).toEqual({ ok: true, value: new Date(`${raw}T00:00:00.000Z`) });
  });

  it.each(["2026-12-17", "2026-12-08", "2025-12-16"])("rejects %s as out of range", (raw) => {
    expect(parseUsageDate(raw, TODAY)).toEqual({
      ok: false,
      error: "Fecha fuera de rango",
      field: "date",
    });
  });

  it.each(["16-12-2026", "2026-02-30", "2026-12-1", "today", ""])("rejects %s as invalid", (raw) => {
    expect(parseUsageDate(raw, TODAY)).toEqual({ ok: false, error: "Fecha inválida", field: "date" });
  });

  it("accepts the keyword today only when allowed", () => {
    expect(parseUsageDate("today", TODAY, true)).toEqual({ ok: true, value: TODAY });
  });
});

describe("parseUsageDevice", () => {
  it.each(["phone", "pc"])("accepts %s", (raw) => {
    expect(parseUsageDevice(raw)).toEqual({ ok: true, value: raw });
  });

  it.each(["PC", "PHONE", "tablet", ""])("rejects %s", (raw) => {
    expect(parseUsageDevice(raw)).toEqual({ ok: false, error: "Dispositivo inválido", field: "device" });
  });
});

const body = (over: Record<string, unknown> = {}) => ({
  measuredAt: "2026-12-16T22:41:05.000Z",
  totalSeconds: 8521,
  unlocks: 47,
  apps: [{ name: "YouTube", seconds: 3100 }],
  categories: [{ path: ["Media", "Video"], seconds: 3100 }],
  ...over,
});

const parse = (over: Record<string, unknown> = {}, device: UsageDeviceParam = "phone") =>
  parseUsageDayBody(body(over), device, TODAY, NOW);

const error = (over: Record<string, unknown>, device: UsageDeviceParam = "phone") => {
  const result = parse(over, device);
  return result.ok ? null : { error: result.error, field: result.field };
};

describe("parseUsageDayBody", () => {
  it("accepts the documented example", () => {
    expect(parse()).toEqual({
      ok: true,
      data: {
        measuredAt: new Date("2026-12-16T22:41:05.000Z"),
        totalSeconds: 8521,
        unlocks: 47,
        apps: [{ name: "YouTube", seconds: 3100 }],
        categories: [{ path: ["Media", "Video"], seconds: 3100 }],
      },
    });
  });

  it("strips unknown keys", () => {
    const result = parseUsageDayBody(
      { ...body(), extra: 1, apps: [{ name: "A", seconds: 1, title: "secret" }] },
      "phone",
      TODAY,
      NOW
    );
    expect(result.ok && result.data.apps).toEqual([{ name: "A", seconds: 1 }]);
    expect(result.ok && "extra" in result.data).toBe(false);
  });

  it("rejects a body that is not an object", () => {
    expect(parseUsageDayBody([], "phone", TODAY, NOW)).toEqual({
      ok: false,
      error: "Cuerpo inválido",
      field: null,
    });
  });

  describe("measuredAt", () => {
    it.each(["2026-12-16T22:41:05.000Z", "2026-12-16T17:41:05-05:00", "2026-12-16T22:41:05Z"])(
      "accepts %s",
      (measuredAt) => {
        expect(parse({ measuredAt }).ok).toBe(true);
      }
    );

    it.each(["2026-12-16T22:41:05", "2026-12-16", "ayer", 1734389000000, null])(
      "rejects %s as invalid",
      (measuredAt) => {
        expect(error({ measuredAt })).toEqual({ error: "measuredAt inválido", field: "measuredAt" });
      }
    );

    it("accepts the Guayaquil midnight of the date and rejects one ms before", () => {
      expect(parse({ measuredAt: "2026-12-16T05:00:00.000Z" }).ok).toBe(true);
      expect(error({ measuredAt: "2026-12-16T04:59:59.999Z" })).toEqual({
        error: "measuredAt fuera de rango",
        field: "measuredAt",
      });
    });

    it("accepts now + 5 min and rejects one ms later", () => {
      expect(parse({ measuredAt: new Date(NOW + 300_000).toISOString() }).ok).toBe(true);
      expect(error({ measuredAt: new Date(NOW + 300_001).toISOString() })).toEqual({
        error: "measuredAt fuera de rango",
        field: "measuredAt",
      });
    });

    it("allows a measurement of a past day taken after that day ended", () => {
      const result = parseUsageDayBody(body(), "phone", new Date(Date.UTC(2026, 11, 15)), NOW);
      expect(result.ok).toBe(true);
    });
  });

  describe("seconds", () => {
    it.each([0, 86_400])("accepts %s", (value) => {
      expect(parse({ totalSeconds: value }).ok).toBe(true);
      expect(parse({ apps: [{ name: "A", seconds: value }] }).ok).toBe(true);
      expect(parse({ categories: [{ path: ["A"], seconds: value }] }).ok).toBe(true);
    });

    it.each([-1, 86_401, 1.5, "10"])("rejects %s", (value) => {
      expect(error({ totalSeconds: value })).toEqual({ error: "Segundos inválidos", field: "totalSeconds" });
      expect(error({ apps: [{ name: "A", seconds: value }] })).toEqual({
        error: "Segundos inválidos",
        field: "apps",
      });
      expect(error({ categories: [{ path: ["A"], seconds: value }] })).toEqual({
        error: "Segundos inválidos",
        field: "categories",
      });
    });
  });

  describe("apps", () => {
    const apps = (n: number) => Array.from({ length: n }, (_, i) => ({ name: `App ${i}`, seconds: 1 }));

    it("accepts an empty list and 500 apps, rejects 501", () => {
      expect(parse({ apps: [] }).ok).toBe(true);
      expect(parse({ apps: apps(500) }).ok).toBe(true);
      expect(error({ apps: apps(501) })).toEqual({ error: "Demasiadas apps", field: "apps" });
    });

    it("accepts a name of 1 and 200 characters, rejects 0 and 201", () => {
      expect(parse({ apps: [{ name: "a", seconds: 1 }] }).ok).toBe(true);
      expect(parse({ apps: [{ name: "a".repeat(200), seconds: 1 }] }).ok).toBe(true);
      for (const name of ["", "a".repeat(201), 3]) {
        expect(error({ apps: [{ name, seconds: 1 }] })).toEqual({
          error: "Nombre de app inválido",
          field: "apps",
        });
      }
    });

    it("rejects a missing list", () => {
      expect(error({ apps: undefined })).toEqual({ error: "Apps inválidas", field: "apps" });
    });
  });

  describe("categories", () => {
    const categories = (n: number) => Array.from({ length: n }, (_, i) => ({ path: [`C${i}`], seconds: 1 }));
    const pathError = (path: unknown) => error({ categories: [{ path, seconds: 1 }] });

    it("accepts 500 categories, rejects 501", () => {
      expect(parse({ categories: categories(500) }).ok).toBe(true);
      expect(error({ categories: categories(501) })).toEqual({
        error: "Demasiadas categorías",
        field: "categories",
      });
    });

    it("accepts paths of 1 and 10 parts, rejects 0 and 11", () => {
      expect(parse({ categories: [{ path: ["a"], seconds: 1 }] }).ok).toBe(true);
      expect(parse({ categories: [{ path: Array(10).fill("a"), seconds: 1 }] }).ok).toBe(true);
      expect(pathError([])).toEqual({ error: "Categoría inválida", field: "categories" });
      expect(pathError(Array(11).fill("a"))).toEqual({ error: "Categoría inválida", field: "categories" });
    });

    it("accepts parts of 1 and 100 characters, rejects 0 and 101", () => {
      expect(parse({ categories: [{ path: ["a".repeat(100)], seconds: 1 }] }).ok).toBe(true);
      expect(pathError([""])).toEqual({ error: "Categoría inválida", field: "categories" });
      expect(pathError(["a".repeat(101)])).toEqual({ error: "Categoría inválida", field: "categories" });
    });
  });

  describe("unlocks", () => {
    it.each([0, 10_000, null])("accepts %s for the phone", (unlocks) => {
      const result = parse({ unlocks });
      expect(result.ok && result.data.unlocks).toBe(unlocks);
    });

    it.each([10_001, -1, 2.5])("rejects %s", (unlocks) => {
      expect(error({ unlocks })).toEqual({ error: "Desbloqueos inválidos", field: "unlocks" });
    });

    it("rejects a number for the PC", () => {
      expect(error({ unlocks: 0 }, "pc")).toEqual({
        error: "Desbloqueos solo aplica al celular",
        field: "unlocks",
      });
    });

    it("accepts null or an omitted value for the PC, stored as null", () => {
      const withNull = parse({ unlocks: null }, "pc");
      expect(withNull.ok && withNull.data.unlocks).toBeNull();
      const omitted = parse({ unlocks: undefined }, "pc");
      expect(omitted.ok && omitted.data.unlocks).toBeNull();
    });
  });
});

describe("parseUsageRulesBody", () => {
  const rule = { path: ["Work", "Programming"], regex: "GitHub|Stack Overflow", ignoreCase: true };
  const rules = (n: number) => Array.from({ length: n }, () => rule);
  const rulesError = (value: unknown) => {
    const result = parseUsageRulesBody({ rules: value });
    return result.ok ? null : { error: result.error, field: result.field };
  };

  it("accepts the documented example", () => {
    expect(parseUsageRulesBody({ rules: [rule] })).toEqual({ ok: true, data: [rule] });
  });

  it("accepts 1 and 300 rules, rejects 0 and 301", () => {
    expect(parseUsageRulesBody({ rules: rules(300) }).ok).toBe(true);
    for (const value of [[], rules(301), undefined]) {
      expect(rulesError(value)).toEqual({ error: "Debe haber de 1 a 300 reglas", field: "rules" });
    }
  });

  it("accepts a regex of 500 characters, rejects 0 and 501", () => {
    expect(parseUsageRulesBody({ rules: [{ ...rule, regex: "a".repeat(500) }] }).ok).toBe(true);
    for (const regex of ["", "a".repeat(501)]) {
      expect(rulesError([{ ...rule, regex }])).toEqual({ error: "Regla inválida", field: "rules" });
    }
  });

  it("does not compile the regex", () => {
    expect(parseUsageRulesBody({ rules: [{ ...rule, regex: "(" }] }).ok).toBe(true);
  });

  it("validates the path like the categories", () => {
    expect(rulesError([{ ...rule, path: [] }])).toEqual({ error: "Categoría inválida", field: "rules" });
    expect(rulesError([{ ...rule, path: ["a".repeat(101)] }])).toEqual({
      error: "Categoría inválida",
      field: "rules",
    });
  });

  it("requires ignoreCase as a boolean", () => {
    expect(rulesError([{ path: ["A"], regex: "a" }])).toEqual({ error: "Regla inválida", field: "rules" });
    expect(rulesError([{ ...rule, ignoreCase: "true" }])).toEqual({ error: "Regla inválida", field: "rules" });
  });
});
