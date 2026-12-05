import { describe, expect, it } from "vitest";
import { activeTab, TABS } from "./navigation";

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
