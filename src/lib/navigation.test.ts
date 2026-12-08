import { describe, expect, it } from "vitest";
import { activeTab, isPlainClick, TABS } from "./navigation";

describe("activeTab", () => {
  it.each([
    ["/", "hoy"],
    ["/historial", "historial"],
    ["/winter-arc", "winter-arc"],
    ["/fitness", "fitness"],
    ["/fitness/workout", "fitness"],
    ["/fitness/history/12", "fitness"],
    ["/fitness/progress", "fitness"],
    ["/mas", "mas"],
    ["/plantillas", "mas"],
    ["/ajustes", "mas"],
  ] as const)("%s → %s", (pathname, tab) => {
    expect(activeTab(pathname)).toBe(tab);
  });

  it("does not match a sibling that only shares the prefix", () => {
    expect(activeTab("/historialx")).toBeNull();
    expect(activeTab("/fitnessx")).toBeNull();
    expect(activeTab("/ajustes-extra")).toBeNull();
  });

  it("returns null for routes outside the tabs", () => {
    expect(activeTab("/login")).toBeNull();
    expect(activeTab("/otra")).toBeNull();
  });

  it("lists five tabs in bar order", () => {
    expect(TABS.map((t) => t.label)).toEqual([
      "Hoy",
      "Historial",
      "Winter Arc",
      "Fitness",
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
