import type { Metadata } from "next";
import Link from "next/link";
import { ActivityWatchStatus } from "@/components/activitywatch/ActivityWatchStatus";
import { LogoutButton } from "@/components/layout/LogoutButton";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { ScreenTransition } from "@/components/layout/ScreenTransition";

export const metadata: Metadata = { title: "Más · Depth30" };

const ROW =
  "flex min-h-11 items-center justify-between gap-3 border-b border-muted px-1 text-[15px]";

export default function MasPage() {
  return (
    <ScreenTransition>
      <main className="flex flex-1 flex-col px-4 py-10 sm:px-6">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
          <ScreenHeader title="Más" />
          <ul className="border-t border-muted">
            <li>
              <Link href="/plantillas" className={`${ROW} hover:text-accent`}>
                Plantillas
                <span aria-hidden className="text-muted-foreground">→</span>
              </Link>
            </li>
            <li>
              <Link href="/ajustes" className={`${ROW} hover:text-accent`}>
                Ajustes
                <span aria-hidden className="text-muted-foreground">→</span>
              </Link>
            </li>
            {/* Desktop only, like the rest of the ActivityWatch integration. */}
            <li className={`${ROW} hidden md:flex`}>
              ActivityWatch
              <ActivityWatchStatus />
            </li>
            <li>
              <LogoutButton className={`${ROW} w-full text-left text-muted-foreground hover:text-foreground`} />
            </li>
          </ul>
        </div>
      </main>
    </ScreenTransition>
  );
}
