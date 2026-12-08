import { ScreenTransition } from "./ScreenTransition";

const ROWS = 10;

// Shown by loading.tsx while a screen renders on the server. Same frame as the
// Esencial screens (one-line header, 44 px rows with hairlines) so the real
// content replaces it without moving. Static: no animation.
export function ScreenSkeleton({ compact = false }: { compact?: boolean }) {
  return (
    <ScreenTransition skeleton>
      <main
        aria-busy="true"
        aria-label="Cargando"
        className={`flex flex-1 flex-col px-4 sm:px-6 ${compact ? "py-8" : "py-10"}`}
      >
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
          <div className="flex flex-col gap-1">
            <div className="flex h-[32.5px] items-center">
              <div className="h-6 w-32 rounded bg-muted" />
            </div>
            <div className="flex h-[19.5px] items-center">
              <div className="h-3 w-48 rounded bg-muted/60" />
            </div>
          </div>
          <ol aria-hidden="true" className="border-y border-muted">
            {Array.from({ length: ROWS }, (_, i) => (
              <li
                key={i}
                className="flex h-11 items-center gap-3 border-b border-muted px-1 last:border-b-0"
              >
                <span className="h-3 w-9 shrink-0 rounded bg-muted/70" />
                <span className="h-3 flex-1 rounded bg-muted/40" />
              </li>
            ))}
          </ol>
        </div>
      </main>
    </ScreenTransition>
  );
}
