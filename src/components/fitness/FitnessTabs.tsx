"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS: { href: string; label: string }[] = [
  { href: "/fitness", label: "Dashboard" },
  { href: "/fitness/workout", label: "Workout" },
  { href: "/fitness/history", label: "History" },
  { href: "/fitness/progress", label: "Progress" },
];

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
  const isActive = (href: string) =>
    href === "/fitness" ? pathname === href : pathname.startsWith(href);

  // Section tabs sit on top at every width; the bottom of the screen belongs
  // to the main tab bar (38b).
  return (
    <div className="px-4 sm:px-6">
      <nav
        aria-label="Fitness"
        className="mx-auto flex w-full max-w-5xl gap-1 border-b border-muted"
      >
        {TABS.map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            aria-current={isActive(href) ? "page" : undefined}
            className={`-mb-px flex min-h-11 shrink-0 items-center gap-2 border-b-2 px-3 first:pl-0 ${
              isActive(href)
                ? "border-accent font-semibold text-accent"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {label}
            {href === "/fitness/workout" && sessionActive && <RunningDot />}
          </Link>
        ))}
      </nav>
    </div>
  );
}
