"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ActivityWatchStatus } from "@/components/activitywatch/ActivityWatchStatus";

const links = [
  { href: "/", label: "Hoy" },
  { href: "/historial", label: "Historial" },
  { href: "/winter-arc", label: "Winter Arc" },
  { href: "/fitness", label: "Fitness" },
  { href: "/plantillas", label: "Plantillas" },
  { href: "/ajustes", label: "Ajustes" },
];

export function NavBar() {
  const pathname = usePathname();
  const router = useRouter();
  if (pathname === "/login") return null;

  async function logout() {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      // Even if the request failed, the login page is the right place to land.
      router.replace("/login");
      router.refresh();
    }
  }

  return (
    <nav className="flex flex-wrap justify-center gap-x-6 gap-y-2 border-b border-muted px-4 py-4">
      {links.map(({ href, label }) => {
        const active =
          href === "/" ? pathname === "/" : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={
              active
                ? "text-accent font-semibold"
                : "text-muted-foreground hover:text-foreground"
            }
          >
            {label}
          </Link>
        );
      })}
      <ActivityWatchStatus />
      <button
        type="button"
        onClick={logout}
        className="text-muted-foreground hover:text-foreground"
      >
        Salir
      </button>
    </nav>
  );
}
