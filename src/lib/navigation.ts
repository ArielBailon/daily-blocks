// Bottom tab bar (38b). Kept free of React so the active-tab rule is testable.

export type TabKey = "hoy" | "historial" | "winter-arc" | "fitness" | "mas";

export const TABS: ReadonlyArray<{ key: TabKey; href: string; label: string }> = [
  { key: "hoy", href: "/", label: "Hoy" },
  { key: "historial", href: "/historial", label: "Historial" },
  { key: "winter-arc", href: "/winter-arc", label: "Winter Arc" },
  { key: "fitness", href: "/fitness", label: "Fitness" },
  { key: "mas", href: "/mas", label: "Más" },
];

// True for the section root and anything below it, never for a sibling
// that only shares the prefix ("/historialx").
const within = (pathname: string, root: string) =>
  pathname === root || pathname.startsWith(`${root}/`);

export function activeTab(pathname: string): TabKey | null {
  if (pathname === "/") return "hoy";
  if (within(pathname, "/historial")) return "historial";
  if (within(pathname, "/winter-arc")) return "winter-arc";
  if (within(pathname, "/fitness")) return "fitness";
  if (["/mas", "/plantillas", "/ajustes"].some((root) => within(pathname, root))) {
    return "mas";
  }
  return null;
}

// True for a plain primary click, which navigates in place. Clicks with a
// modifier key open the link elsewhere, so the current tab must not change.
export function isPlainClick(e: {
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}): boolean {
  return e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
}
