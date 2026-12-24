// Bottom tab bar (38b). Kept free of React so the active-tab rule is testable.

export type TabKey = "hoy" | "fitness" | "biblioteca" | "mas";

export const TABS: ReadonlyArray<{ key: TabKey; href: string; label: string }> = [
  { key: "hoy", href: "/", label: "Hoy" },
  { key: "fitness", href: "/fitness", label: "Fitness" },
  { key: "biblioteca", href: "/biblioteca", label: "Biblioteca" },
  { key: "mas", href: "/mas", label: "Más" },
];

// True for the section root and anything below it, never for a sibling
// that only shares the prefix ("/fitnessx").
const within = (pathname: string, root: string) =>
  pathname === root || pathname.startsWith(`${root}/`);

export function activeTab(pathname: string): TabKey | null {
  if (pathname === "/") return "hoy";
  if (within(pathname, "/fitness")) return "fitness";
  if (within(pathname, "/biblioteca")) return "biblioteca";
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

export type SectionTab = { href: string; label: string };

// Fitness segmented control (38e), left to right.
export const FITNESS_TABS: ReadonlyArray<SectionTab> = [
  { href: "/fitness", label: "Resumen" },
  { href: "/fitness/workout", label: "Rutina" },
  { href: "/fitness/history", label: "Historial" },
  { href: "/fitness/progress", label: "Progreso" },
];

// Biblioteca (54), left to right.
export const LIBRARY_TABS: ReadonlyArray<SectionTab> = [
  { href: "/biblioteca", label: "Libros" },
  { href: "/biblioteca/entertainment", label: "Entertainment" },
  { href: "/biblioteca/resources", label: "Resources" },
];

// The section tab that owns a path. The first tab is the section root and owns
// only itself; the others own their whole subtree. Null outside the section.
export function activeSectionTab(
  tabs: ReadonlyArray<SectionTab>,
  pathname: string
): string | null {
  const tab = tabs.find(({ href }, i) => (i === 0 ? pathname === href : within(pathname, href)));
  return tab?.href ?? null;
}

export type NavDirection = "nav-forward" | "nav-back";

// Which way the content moves when going from one tab to another in a
// left-to-right tab order (40): forward to a tab on the right, back to one on
// the left, none for the same tab or a tab outside the order.
export function navDirection(
  order: ReadonlyArray<string>,
  from: string | null,
  to: string
): NavDirection | null {
  if (from === null) return null;
  const a = order.indexOf(from);
  const b = order.indexOf(to);
  if (a === -1 || b === -1 || a === b) return null;
  return b > a ? "nav-forward" : "nav-back";
}
