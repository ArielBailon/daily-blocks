// Esencial section pattern (38d): a 13 px label over a list of 44 px rows
// separated by hairlines. Flat: no card, no shadow.
export const SECTION = "flex flex-col gap-2";
export const SECTION_LABEL = "text-[13px] font-bold text-muted-foreground";
export const ROW_LIST = "border-y border-muted";
export const ROW =
  "flex min-h-11 items-center justify-between gap-3 border-b border-muted py-2 text-[15px] last:border-b-0";

// DESIGN Buttons and Inputs (38e): primary 48 px accent, secondary 44 px with
// a 1 px line, fields 48 px on the background with a 1 px line.
export const PRIMARY_BUTTON =
  "min-h-12 rounded-md bg-accent px-5 text-[15px] font-bold text-accent-foreground transition-colors enabled:hover:bg-accent/85 enabled:active:bg-accent/70 disabled:opacity-50";
export const SECONDARY_BUTTON =
  "min-h-11 rounded-md border border-muted px-4 text-sm font-semibold transition-colors enabled:hover:border-accent enabled:active:bg-muted disabled:opacity-50";
export const FIELD =
  "min-h-12 w-full rounded-md border border-muted bg-background px-3 text-base tabular-nums outline-none focus:border-accent";
