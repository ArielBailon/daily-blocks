// ActivityWatch runs on the user's PC, so only the browser there can reach it.
export const AW_URL = (
  process.env.NEXT_PUBLIC_AW_URL || "http://localhost:5600"
).replace(/\/+$/, "");

// Full category paths, with everything under them.
export const DISTRACTION_CATEGORIES: readonly (readonly string[])[] = [["Media"]];

export const DISTRACTION_ALERT_MINUTES = 5;

export const AW_TIMEOUT_MS = 2_000;
export const STATUS_POLL_MS = 10_000;
export const SUMMARY_POLL_MS = 60_000;
// Slower while unavailable: every failed request logs a CORS or network error
// in the console.
export const UNAVAILABLE_RETRY_MS = 60_000;
