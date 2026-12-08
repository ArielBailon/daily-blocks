"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  activeFitnessTab,
  FITNESS_TABS,
  isPlainClick,
  navDirection,
} from "@/lib/navigation";

const TAB_ORDER = FITNESS_TABS.map((tab) => tab.href);

function RunningDot() {
  return (
    <span
      role="img"
      aria-label="Sesión en curso"
      className="inline-block h-2 w-2 rounded-full bg-status-green"
    />
  );
}

export function FitnessTabs({ sessionActive }: { sessionActive: boolean }) {
  const pathname = usePathname();
  // The tapped tab is marked at once and gives way to the route when it changes.
  const [tapped, setTapped] = useState<string | null>(null);
  const [seenPath, setSeenPath] = useState(pathname);
  if (pathname !== seenPath) {
    setSeenPath(pathname);
    setTapped(null);
  }
  const routeTab = activeFitnessTab(pathname);
  const isActive = (href: string) => (tapped ?? routeTab) === href;

  // Section tabs sit on top at every width; the bottom of the screen belongs
  // to the main tab bar (38b).
  return (
    <div className="px-4 sm:px-6">
      <nav
        aria-label="Fitness"
        className="mx-auto grid w-full max-w-5xl grid-cols-4 border-b border-muted"
      >
        {FITNESS_TABS.map(({ href, label }) => {
          const direction = navDirection(TAB_ORDER, routeTab, href);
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
              {href === "/fitness/workout" && sessionActive && <RunningDot />}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
