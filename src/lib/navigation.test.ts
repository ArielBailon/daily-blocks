import { describe, expect, it } from "vitest";
import {
  activeSectionTab,
  activeTab,
  FITNESS_TABS,
  isPlainClick,
  LIBRARY_TABS,
  navDirection,
  TABS,
} from "./navigation";

describe("activeTab", () => {
  it.each([
    ["/", "hoy"],
    ["/fitness", "fitness"],
    ["/fitness/workout", "fitness"],
    ["/fitness/history/12", "fitness"],
    ["/fitness/progress", "fitness"],
    ["/biblioteca", "biblioteca"],
    ["/biblioteca/entertainment", "biblioteca"],
    ["/biblioteca/resources", "biblioteca"],
    ["/mas", "mas"],
    ["/plantillas", "mas"],
    ["/ajustes", "mas"],
  ] as const)("%s → %s", (pathname, tab) => {
    expect(activeTab(pathname)).toBe(tab);
  });

  it("does not match a sibling that only shares the prefix", () => {
    expect(activeTab("/fitnessx")).toBeNull();
    expect(activeTab("/bibliotecax")).toBeNull();
    expect(activeTab("/ajustes-extra")).toBeNull();
  });

  it("returns null for routes outside the tabs", () => {
    expect(activeTab("/login")).toBeNull();
    expect(activeTab("/otra")).toBeNull();
    expect(activeTab("/historial")).toBeNull();
    expect(activeTab("/winter-arc")).toBeNull();
  });

  it("lists four tabs in bar order", () => {
    expect(TABS.map((t) => t.label)).toEqual([
      "Hoy",
      "Fitness",
      "Biblioteca",
      "Más",
    ]);
  });
});

describe("isPlainClick", () => {
  const plain = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false };
  it("accepts a plain primary click", () => {
    expect(isPlainClick(plain)).toBe(true);
  });
  it("rejects modified or non-primary clicks", () => {
    expect(isPlainClick({ ...plain, metaKey: true })).toBe(false);
    expect(isPlainClick({ ...plain, ctrlKey: true })).toBe(false);
    expect(isPlainClick({ ...plain, shiftKey: true })).toBe(false);
    expect(isPlainClick({ ...plain, altKey: true })).toBe(false);
    expect(isPlainClick({ ...plain, button: 1 })).toBe(false);
  });
});

describe("navDirection", () => {
  const order = TABS.map((t) => t.key);
  it("goes forward to a tab on the right", () => {
    expect(navDirection(order, "hoy", "fitness")).toBe("nav-forward");
  });
  it("goes back to a tab on the left", () => {
    expect(navDirection(order, "mas", "hoy")).toBe("nav-back");
  });
  it("has no direction for the same tab", () => {
    expect(navDirection(order, "fitness", "fitness")).toBeNull();
  });
  it("has no direction from or to an unknown tab", () => {
    expect(navDirection(order, null, "hoy")).toBeNull();
    expect(navDirection(order, "login", "hoy")).toBeNull();
    expect(navDirection(order, "hoy", "login")).toBeNull();
  });
});

describe("section tabs", () => {
  const activeFitnessTab = (pathname: string) => activeSectionTab(FITNESS_TABS, pathname);

  it("keeps the segmented order left to right", () => {
    expect(FITNESS_TABS.map((t) => t.href)).toEqual([
      "/fitness",
      "/fitness/workout",
      "/fitness/history",
      "/fitness/progress",
    ]);
  });
  it("maps each path to its tab", () => {
    expect(activeFitnessTab("/fitness")).toBe("/fitness");
    expect(activeFitnessTab("/fitness/workout")).toBe("/fitness/workout");
    expect(activeFitnessTab("/fitness/history/12")).toBe("/fitness/history");
    expect(activeFitnessTab("/fitness/progressx")).toBeNull();
    expect(activeFitnessTab("/mas")).toBeNull();
  });
  it("opens Biblioteca on Libros, next to Entertainment and Resources", () => {
    expect(LIBRARY_TABS.map((t) => t.label)).toEqual([
      "Libros",
      "Entertainment",
      "Resources",
    ]);
    expect(activeSectionTab(LIBRARY_TABS, "/biblioteca")).toBe("/biblioteca");
    expect(activeSectionTab(LIBRARY_TABS, "/biblioteca/entertainment")).toBe(
      "/biblioteca/entertainment"
    );
    expect(activeSectionTab(LIBRARY_TABS, "/biblioteca/resources")).toBe("/biblioteca/resources");
    expect(activeSectionTab(LIBRARY_TABS, "/fitness")).toBeNull();
  });
  it("moves forward from Resumen to Progreso", () => {
    const order = FITNESS_TABS.map((t) => t.href);
    expect(navDirection(order, activeFitnessTab("/fitness"), "/fitness/progress")).toBe(
      "nav-forward"
    );
  });
});
