import { describe, expect, it } from "vitest";
import { summarizePeriod } from "@/lib/activitywatch/summary";
import {
  buildDayBody,
  buildRulesBody,
  emptyState,
  fingerprint,
  pruneDays,
  readState,
  shouldUpload,
} from "./pc-upload";

// A query result as ActivityWatch returns it, with the web query's titles in
// it to prove they never reach the body.
const AW_RESULT = {
  apps: [
    { duration: 3100.6, data: { app: "chrome.exe" } },
    { duration: 1200.4, data: { app: "Code.exe" } },
  ],
  cats: [
    { duration: 3100.6, data: { $category: ["Media", "Video"] } },
    { duration: 1200.4, data: { $category: ["Work", "Programming"] } },
  ],
  titles: [
    { duration: 3100.6, data: { app: "chrome.exe", title: "Secreto - YouTube - Google Chrome" } },
  ],
};

const MEASURED = new Date("2026-12-16T22:41:05.000Z");
const summary = summarizePeriod(AW_RESULT, 86_400);

describe("buildDayBody", () => {
  it("builds the 46a body: rounded seconds, full paths, unlocks null", () => {
    expect(buildDayBody(summary, MEASURED)).toEqual({
      measuredAt: "2026-12-16T22:41:05.000Z",
      totalSeconds: 4301,
      unlocks: null,
      apps: [
        { name: "chrome.exe", seconds: 3101 },
        { name: "Code.exe", seconds: 1200 },
      ],
      categories: [
        { path: ["Media", "Video"], seconds: 3101 },
        { path: ["Work", "Programming"], seconds: 1200 },
      ],
    });
  });

  it("never carries a window title", () => {
    const json = JSON.stringify(buildDayBody(summary, MEASURED));
    expect(json).not.toContain("Secreto");
    expect(json).not.toContain("title");
  });

  it("drops empty app names and cuts long ones to 200 characters", () => {
    const body = buildDayBody(
      summarizePeriod(
        {
          apps: [
            { duration: 10, data: { app: "" } },
            { duration: 5, data: { app: "a".repeat(250) } },
          ],
          cats: [{ duration: 15, data: { $category: ["Uncategorized"] } }],
        },
        86_400
      ),
      MEASURED
    );
    expect(body.apps).toEqual([{ name: "a".repeat(200), seconds: 5 }]);
  });

  it("keeps the 500 longest apps and categories", () => {
    const many = Array.from({ length: 501 }, (_, i) => i + 1);
    const body = buildDayBody(
      summarizePeriod(
        {
          apps: many.map((n) => ({ duration: n, data: { app: `app${n}` } })),
          cats: many.map((n) => ({ duration: n, data: { $category: [`C${n}`] } })),
        },
        86_400 * 10
      ),
      MEASURED
    );
    expect(body.apps).toHaveLength(500);
    expect(body.categories).toHaveLength(500);
    expect(body.apps[0]).toEqual({ name: "app501", seconds: 501 });
    expect(body.apps.some((a) => a.name === "app1")).toBe(false);
  });

  it("drops categories whose path breaks the limits", () => {
    const body = buildDayBody(
      summarizePeriod(
        {
          apps: [],
          cats: [
            { duration: 3, data: { $category: Array(11).fill("x") } },
            { duration: 2, data: { $category: ["b".repeat(101)] } },
            { duration: 1, data: { $category: ["ok"] } },
          ],
        },
        86_400
      ),
      MEASURED
    );
    expect(body.categories).toEqual([{ path: ["ok"], seconds: 1 }]);
  });
});

describe("buildRulesBody", () => {
  it("maps categorize rules to the 46a shape", () => {
    expect(
      buildRulesBody([
        [["Work"], { type: "regex", regex: "Docs" }],
        [["Media", "Music"], { type: "regex", regex: "Spotify", ignore_case: true }],
      ])
    ).toEqual({
      rules: [
        { path: ["Work"], regex: "Docs", ignoreCase: false },
        { path: ["Media", "Music"], regex: "Spotify", ignoreCase: true },
      ],
    });
  });
});

describe("fingerprint", () => {
  const body = buildDayBody(summary, MEASURED);

  it("is the same for the same day when only measuredAt changes", () => {
    const later = buildDayBody(summary, new Date("2026-12-16T22:44:05.000Z"));
    expect(fingerprint(later)).toBe(fingerprint(body));
  });

  it("changes when any second changes", () => {
    expect(fingerprint({ ...body, totalSeconds: body.totalSeconds + 1 })).not.toBe(fingerprint(body));
    const apps = [{ ...body.apps[0], seconds: body.apps[0].seconds + 1 }, body.apps[1]];
    expect(fingerprint({ ...body, apps })).not.toBe(fingerprint(body));
  });

  it("fingerprints rules too", () => {
    const rules = buildRulesBody([[["Work"], { type: "regex", regex: "Docs" }]]);
    expect(fingerprint(rules)).toMatch(/^[0-9a-f]{64}$/);
    expect(fingerprint(rules)).toBe(fingerprint(buildRulesBody([[["Work"], { type: "regex", regex: "Docs" }]])));
  });
});

describe("upload decision and state", () => {
  const URL_A = "https://kairos.example";

  it("uploads without a saved hash or with a different one, skips an equal one", () => {
    expect(shouldUpload(undefined, "h1")).toBe(true);
    expect(shouldUpload(null, "h1")).toBe(true);
    expect(shouldUpload("h0", "h1")).toBe(true);
    expect(shouldUpload("h1", "h1")).toBe(false);
  });

  it("reads a saved state for the same server", () => {
    const state = readState({ url: URL_A, days: { "2026-12-16": "h1" }, rules: "r1" }, URL_A);
    expect(state).toEqual({ url: URL_A, days: { "2026-12-16": "h1" }, rules: "r1" });
    expect(shouldUpload(state.days["2026-12-16"], "h1")).toBe(false);
  });

  it("starts empty for another server, so everything is uploaded again", () => {
    const state = readState({ url: "http://localhost:3000", days: { "2026-12-16": "h1" }, rules: "r1" }, URL_A);
    expect(state).toEqual(emptyState(URL_A));
    expect(shouldUpload(state.days["2026-12-16"], "h1")).toBe(true);
  });

  it.each([null, "corrupt", 42, { url: URL_A, days: "x", rules: 3 }])("treats %j as empty", (raw) => {
    expect(readState(raw, URL_A)).toEqual(emptyState(URL_A));
  });

  it("keeps only today and yesterday", () => {
    const state = { url: URL_A, days: { "2026-12-14": "a", "2026-12-15": "b", "2026-12-16": "c" }, rules: "r" };
    expect(pruneDays(state, ["2026-12-16", "2026-12-15"])).toEqual({
      url: URL_A,
      days: { "2026-12-16": "c", "2026-12-15": "b" },
      rules: "r",
    });
  });
});
