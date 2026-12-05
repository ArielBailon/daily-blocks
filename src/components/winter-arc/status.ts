import type { DayStatus } from "@/lib/arc/summary";

// The colors are accent intensities (38d), so the names describe the state,
// not a hue. DayStatus values themselves stay green/yellow/red/gray.
export const STATUS_LABELS: Record<DayStatus, string> = {
  green: "cumplido",
  yellow: "parcial",
  red: "no cumplido",
  gray: "pendiente",
};

// Accent at 100 / 50 / 15 %, each with a readable text color; pending days
// are outlined only.
export const STATUS_CLASSES: Record<DayStatus, string> = {
  green: "bg-accent text-accent-foreground",
  yellow: "bg-arc-partial text-arc-partial-foreground",
  red: "bg-arc-missed text-foreground",
  gray: "border border-muted text-muted-foreground",
};

export const STATUS_ORDER: DayStatus[] = ["green", "yellow", "red", "gray"];
