"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { activeSectionTab, isPlainClick, navDirection, type SectionTab } from "@/lib/navigation";

// Underline tabs of a section (Fitness, Biblioteca), all the same width. They
// sit on top at every width; the bottom of the screen belongs to the main tab
// bar (38b).
export function SectionTabs({
  label,
  tabs,
  badges = {},
}: {
  label: string;
  tabs: ReadonlyArray<SectionTab>;
  // Shown after the tab's label, by href.
  badges?: Record<string, ReactNode>;
}) {
  const pathname = usePathname();
  // The tapped tab is marked at once and gives way to the route when it changes.
  const [tapped, setTapped] = useState<string | null>(null);
  const [seenPath, setSeenPath] = useState(pathname);
  if (pathname !== seenPath) {
    setSeenPath(pathname);
    setTapped(null);
  }
  const order = tabs.map((tab) => tab.href);
  const routeTab = activeSectionTab(tabs, pathname);
  const isActive = (href: string) => (tapped ?? routeTab) === href;

  return (
    <div className="px-4 sm:px-6">
      <nav
        aria-label={label}
        className="mx-auto grid w-full max-w-5xl auto-cols-fr grid-flow-col border-b border-muted"
      >
        {tabs.map(({ href, label }) => {
          const direction = navDirection(order, routeTab, href);
          return (
            <Link
              key={href}
              href={href}
              transitionTypes={direction ? [direction] : undefined}
              aria-current={isActive(href) ? "page" : undefined}
              onClick={(e) => {
                if (isPlainClick(e)) setTapped(href);
              }}
              className={`-mb-px flex min-h-11 active:opacity-60 items-center justify-center gap-1.5 border-b-2 text-sm font-semibold ${
                isActive(href)
                  ? "border-accent text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
              {badges[href]}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
