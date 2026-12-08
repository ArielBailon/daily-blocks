// Motion timings (40) live as CSS variables in globals.css (zeroed under
// reduced motion). Scripts that must wait for an exit read them from there.

// "150ms" -> 150, "0.2s" -> 200, "0s" -> 0; anything unreadable -> 0, so a
// missing value never keeps something on screen.
export function parseCssDuration(raw: string): number {
  const value = raw.trim();
  const amount = Number.parseFloat(value);
  if (!Number.isFinite(amount) || amount < 0) return 0;
  if (value.endsWith("ms")) return amount;
  if (value.endsWith("s")) return amount * 1000;
  return 0;
}

// Current exit duration in ms (0 under reduced motion or outside a browser).
export function motionExitMs(): number {
  if (typeof window === "undefined") return 0;
  return parseCssDuration(
    getComputedStyle(document.documentElement).getPropertyValue("--motion-exit")
  );
}
