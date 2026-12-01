import type { SuggestionStatus } from "./progression";

// Suggestion status chips (32b), shared by Workout and the session summary (34c).
export const STATUS_CHIP: Record<SuggestionStatus, { label: string; className: string }> = {
  UP_WEIGHT: { label: "Subir peso", className: "border-status-green text-status-green" },
  ADD_REP: { label: "+1 rep", className: "border-status-green text-status-green" },
  HOLD: { label: "Mantener", className: "border-status-yellow text-status-yellow" },
  DELOAD_LOAD: { label: "Descarga", className: "border-status-red text-status-red" },
  STALLED: { label: "Estancado", className: "border-status-red text-status-red" },
};
