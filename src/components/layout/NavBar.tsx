"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { activeTab, isPlainClick, navDirection, TABS, type TabKey } from "@/lib/navigation";

const TAB_ORDER = TABS.map((tab) => tab.key);

// 24 px line icons (DESIGN.md › Navigation), drawn like FitnessTabs.
const ICONS: Record<TabKey, ReactNode> = {
  hoy: (
    <>
      <rect x="3.5" y="4.5" width="17" height="16" rx="2" />
      <path d="M3.5 9.5h17M8 2.5v4M16 2.5v4M8.5 14.5l2.5 2.5 4.5-4.5" />
    </>
  ),
  historial: (
    <>
      <path d="M3.5 12a8.5 8.5 0 1 0 2.5-6L3.5 8.5" />
      <path d="M3.5 3.5v5h5M12 7.5V12l3 2" />
    </>
  ),
  "winter-arc": (
    <path d="M12 2.5v19M3.8 7.25l16.4 9.5M3.8 16.75l16.4-9.5M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5" />
  ),
  fitness: (
    <path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11" />
  ),
  mas: (
    <>
      <circle cx="5.5" cy="12" r="1.25" fill="currentColor" />
      <circle cx="12" cy="12" r="1.25" fill="currentColor" />
      <circle cx="18.5" cy="12" r="1.25" fill="currentColor" />
    </>
  ),
};

// Fixed bottom tab bar (38b). Height comes from --nav-h in globals.css, which
// FocusBar and RestTimerBar also use to sit on top of it.
export function NavBar() {
  const pathname = usePathname();
  // The tapped tab lights up at once, before the next screen arrives, and
  // gives way to the route as soon as it changes.
  const [tapped, setTapped] = useState<TabKey | null>(null);
  const [seenPath, setSeenPath] = useState(pathname);
  if (pathname !== seenPath) {
    setSeenPath(pathname);
    setTapped(null);
  }
  if (pathname === "/login") return null;
  const current = tapped ?? activeTab(pathname);
  // Direction is measured from the screen on display, not the tapped tab.
  const routeTab = activeTab(pathname);

  return (
    <>
      {/* Lets the last content scroll clear of the fixed bar. */}
      <div aria-hidden className="h-[calc(var(--nav-h)+24px)] shrink-0" />
      <nav
        aria-label="Principal"
        // Anchored (40): stays still above the screen that slides during a tab change.
        className="fixed inset-x-0 bottom-0 z-30 [view-transition-class:anchored] [view-transition-name:tab-bar] border-t border-muted bg-background pb-[max(22px,env(safe-area-inset-bottom))]"
      >
        <ul className="mx-auto grid h-[58px] w-full max-w-lg grid-cols-5">
          {TABS.map(({ key, href, label }) => {
            const active = key === current;
            const direction = navDirection(TAB_ORDER, routeTab, key);
            return (
              <li key={key} className="flex">
                <Link
                  href={href}
                  transitionTypes={direction ? [direction] : undefined}
                  aria-current={active ? "page" : undefined}
                  onClick={(e) => {
                    if (isPlainClick(e)) setTapped(key);
                  }}
                  className={`flex min-h-12 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-semibold leading-none active:opacity-60 ${
                    active ? "text-accent" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <svg
                    viewBox="0 0 24 24"
                    width="24"
                    height="24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    {ICONS[key]}
                  </svg>
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
