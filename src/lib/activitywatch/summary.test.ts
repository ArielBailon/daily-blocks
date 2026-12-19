import { describe, expect, it } from "vitest";
import {
  distractionMinutes,
  distractionSeconds,
  shouldShowAlert,
  summarizePeriod,
  type CategoryTime,
} from "./summary";

const win = (app: string, title: string, path: unknown, duration: unknown) => ({
  timestamp: "2026-11-24T15:00:00Z",
  duration,
  data: { app, title, $category: path },
});
const page = (title: string, domain: string, duration: number) => ({
  timestamp: "2026-11-24T15:00:00Z",
  duration,
  data: { title, $domain: domain },
});
const CODE = ["Work", "Programming"];
const NONE = ["Uncategorized"];

describe("summarizePeriod", () => {
  it("adds idle time and percentages of the period", () => {
    const summary = summarizePeriod(
      {
        titles: [
          win("Code.exe", "a", CODE, 900),
          win("chrome.exe", "Video - YouTube - Google Chrome", ["Media", "Video"], 300),
        ],
      },
      1800
    );
    expect(summary.activeSeconds).toBe(1200);
    expect(summary.idleSeconds).toBe(600);
    expect(summary.categories[0].percent).toBe(50);
    expect(summary.categories[1].percent).toBeCloseTo(50 / 3);
    const total =
      summary.categories.reduce((s, c) => s + c.percent, 0) +
      (summary.idleSeconds / 1800) * 100;
    expect(total).toBeCloseTo(100);
  });

  it("scales down active time longer than the period", () => {
    const summary = summarizePeriod(
      { titles: [win("a", "one", ["Work"], 2400), win("a", "two", NONE, 1200)] },
      1800
    );
    expect(summary.activeSeconds).toBe(1800);
    expect(summary.idleSeconds).toBe(0);
    expect(summary.categories.map((c) => c.seconds)).toEqual([1200, 600]);
    expect(summary.apps).toEqual([{ app: "a", seconds: 1800 }]);
    expect(summary.appDetails.get("a")?.map((d) => d.seconds)).toEqual([1200, 600]);
  });

  it("classifies by the site of each page title and adds up to the same total", () => {
    const summary = summarizePeriod(
      {
        titles: [
          win("chrome.exe", "Inicio / X - Google Chrome", ["Media", "Social Media"], 600),
          win("chrome.exe", "Ejercicio 1 - Variables - Google Chrome", NONE, 300),
          win("chrome.exe", "(3) Mi artefacto · Tablero - Google Chrome", NONE, 200),
          win("chrome.exe", "Nueva pestaña - Google Chrome", NONE, 50),
          win("TFTClient-Win64-Shipping.exe", "TFT", NONE, 400),
        ],
        sites: [
          page("Ejercicio 1 - Variables", "w3schools.com", 0),
          page("Mi artefacto · Tablero", "claude.ai", 90),
          page("Nueva pestaña", "newtab", 50),
        ],
      },
      3600
    );
    expect(summary.categories.map((c) => [c.path.join(" > "), c.seconds])).toEqual([
      ["Media > Social Media", 600],
      ["Media > Games", 400],
      ["Work > Learning", 300],
      ["Work > Programming", 200],
      ["Uncategorized", 50],
    ]);
    const sum = (list: { seconds: number }[]) => list.reduce((s, x) => s + x.seconds, 0);
    expect(sum(summary.categories)).toBe(summary.activeSeconds);
    expect(sum(summary.apps)).toBe(summary.activeSeconds);
    expect(summary.appDetails.get("chrome.exe")).toEqual([
      { label: "X", category: "Media", seconds: 600 },
      { label: "W3Schools", category: "Work", seconds: 300 },
      { label: "Claude", category: "Work", seconds: 200 },
      { label: "Nueva pestaña", category: "Uncategorized", seconds: 50 },
    ]);
    expect(distractionSeconds(summary.categories)).toBe(1000);
  });

  it("groups a page with and without its unread counter", () => {
    const summary = summarizePeriod(
      {
        titles: [
          win("chrome.exe", "(8) WhatsApp - Google Chrome", ["Comms", "IM"], 60),
          win("chrome.exe", "WhatsApp - Google Chrome", ["Comms", "IM"], 30),
        ],
      },
      1800
    );
    expect(summary.appDetails.get("chrome.exe")).toEqual([
      { label: "WhatsApp", category: "Comms", seconds: 90 },
    ]);
  });

  it("takes the domain with more time when a title was seen on two", () => {
    const summary = summarizePeriod(
      {
        titles: [win("chrome.exe", "Docs - Google Chrome", NONE, 60)],
        sites: [page("Docs", "example.com", 5), page("Docs", "github.com", 50)],
      },
      1800
    );
    expect(summary.categories[0].path).toEqual(CODE);
  });

  it("keeps learning videos out of distraction", () => {
    const summary = summarizePeriod(
      {
        titles: [
          win("chrome.exe", "FastAPI Full Course - YouTube - Google Chrome", ["Media", "Video"], 600),
          win("chrome.exe", "Un vlog - YouTube - Google Chrome", ["Media", "Video"], 120),
        ],
      },
      1800
    );
    expect(distractionSeconds(summary.categories)).toBe(120);
  });

  it("gives each app the top-level category it spent most time in", () => {
    const summary = summarizePeriod(
      {
        titles: [
          win("chrome.exe", "a - YouTube - Google Chrome", ["Media", "Video"], 900),
          win("chrome.exe", "Inicio / X - Google Chrome", ["Media", "Social Media"], 600),
          win("chrome.exe", "Claude Code - Google Chrome", CODE, 1200),
          win("Code.exe", "b", CODE, 600),
          win("other.exe", "c", [], 60),
        ],
      },
      3600
    );
    expect(summary.appCategory.get("chrome.exe")).toBe("Media");
    expect(summary.appCategory.get("Code.exe")).toBe("Work");
    expect(summary.appCategory.get("other.exe")).toBe("Uncategorized");
  });

  it("is all idle for an empty or malformed result", () => {
    for (const result of [{ titles: [] }, null, { titles: "x", sites: 3 }]) {
      const summary = summarizePeriod(result, 1800);
      expect(summary.activeSeconds).toBe(0);
      expect(summary.idleSeconds).toBe(1800);
      expect(summary.categories).toEqual([]);
    }
  });

  it("keeps every app sorted by time and skips bad events", () => {
    const summary = summarizePeriod(
      {
        titles: [
          win("b", "", ["Work"], 10),
          win("a", "", ["Work"], 40),
          win("d", "", ["Work"], 5),
          win("c", "", ["Work"], 20),
          win("zero", "", ["Work"], 0),
          win("text", "", ["Work"], "1"),
          win("badpath", "", "Work", 5),
          { duration: 99, data: {} },
        ],
        sites: [{ duration: 1, data: { title: 3, $domain: "github.com" } }, null],
      },
      1800
    );
    expect(summary.apps.map((a) => a.app)).toEqual(["a", "c", "b", "d"]);
  });
});

describe("distraction", () => {
  const categories: CategoryTime[] = [
    { path: ["Media", "Video"], seconds: 120, percent: 0 },
    { path: ["Media", "Social Media", "Reddit"], seconds: 60, percent: 0 },
    { path: ["Work", "Video"], seconds: 600, percent: 0 },
    { path: ["Media"], seconds: 300, percent: 0 },
    { path: ["Uncategorized"], seconds: 300, percent: 0 },
  ];

  it("counts everything under Media and nothing else", () => {
    expect(distractionSeconds(categories)).toBe(480);
  });

  it("floors to whole minutes", () => {
    expect(distractionMinutes(categories)).toBe(8);
    expect(distractionMinutes([])).toBe(0);
  });
});

describe("shouldShowAlert", () => {
  it("shows only above the threshold", () => {
    expect(shouldShowAlert({ minutes: 4, key: "s1", dismissedKey: null })).toBe(false);
    expect(shouldShowAlert({ minutes: 5, key: "s1", dismissedKey: null })).toBe(false);
    expect(shouldShowAlert({ minutes: 6, key: "s1", dismissedKey: null })).toBe(true);
  });

  it("stays hidden after dismissal until the key changes", () => {
    expect(shouldShowAlert({ minutes: 9, key: "s1", dismissedKey: "s1" })).toBe(false);
    expect(shouldShowAlert({ minutes: 6, key: "s2", dismissedKey: "s1" })).toBe(true);
  });
});
