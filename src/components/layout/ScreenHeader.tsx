import type { ReactNode } from "react";

// Shared one-line screen header (38b): title plus an optional one-line status
// and an optional right-aligned action. Long text truncates instead of wrapping.
export function ScreenHeader({
  title,
  status,
  action,
}: {
  title: ReactNode;
  status?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <header className="flex items-center gap-3">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h1 className="truncate text-[26px] leading-tight font-semibold">{title}</h1>
        {status && (
          <p className="truncate text-[13px] first-letter:uppercase text-muted-foreground tabular-nums">{status}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </header>
  );
}
