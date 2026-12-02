// Post-session walk metrics (37). Shared by the API validation and the Workout
// inputs, so both enforce the same ranges and steps.

export type WalkField = "inclinePct" | "speedKmh" | "distanceKm" | "durationMin";

export type Walk = Record<WalkField, number | null>;

type FieldSpec = { label: string; unit: string; min: number; max: number; step: number };

export const WALK_FIELDS: Record<WalkField, FieldSpec> = {
  inclinePct: { label: "La inclinación", unit: "%", min: 0, max: 30, step: 0.5 },
  speedKmh: { label: "La velocidad", unit: "km/h", min: 0.5, max: 20, step: 0.1 },
  distanceKm: { label: "La distancia", unit: "km", min: 0, max: 50, step: 0.01 },
  durationMin: { label: "La duración", unit: "min", min: 1, max: 180, step: 1 },
};

export const WALK_FIELD_KEYS = Object.keys(WALK_FIELDS) as WalkField[];

export const EMPTY_WALK: Walk = {
  inclinePct: null,
  speedKmh: null,
  distanceKm: null,
  durationMin: null,
};

// Error message for a value outside the field's range or step, else null.
export function walkValueError(field: WalkField, value: number): string | null {
  const { label, unit, min, max, step } = WALK_FIELDS[field];
  if (!Number.isFinite(value)) return `${label} debe ser un número`;
  if (value < min || value > max) return `${label} va de ${min} a ${max} ${unit}`;
  // Tolerance so 5.5 or 0.1 are not rejected by floating point.
  const perUnit = Math.round(1 / step);
  if (Math.abs(value * perUnit - Math.round(value * perUnit)) > 1e-9) {
    return step === 1 ? `${label} debe ser un entero` : `${label} va en pasos de ${step}`;
  }
  return null;
}

export type WalkParse = { ok: true; value: number | null } | { ok: false; error: string };

// Text from an input: "," or "." as decimal separator, blank = null.
export function parseWalkInput(field: WalkField, raw: string): WalkParse {
  const text = raw.trim().replace(",", ".");
  if (text === "") return { ok: true, value: null };
  // A trailing separator ("5,") is accepted so typing never flashes an error.
  const value = /^(\d+\.?\d*|\.\d+)$/.test(text) ? Number(text) : NaN;
  if (Number.isNaN(value)) return { ok: false, error: `${WALK_FIELDS[field].label} debe ser un número` };
  const error = walkValueError(field, value);
  return error ? { ok: false, error } : { ok: true, value };
}

// "10 % · 5.5 km/h · 2.1 km · 20 min", skipping empty fields; "" when none.
export function formatWalk(walk: Walk): string {
  return WALK_FIELD_KEYS.filter((f) => walk[f] !== null)
    .map((f) => `${walk[f]} ${WALK_FIELDS[f].unit}`)
    .join(" · ");
}

// Database columns (Decimal for the fractional fields) <-> Walk.
type DecimalLike = { toNumber(): number };
export type WalkColumns = {
  walkInclinePct: DecimalLike | null;
  walkSpeedKmh: DecimalLike | null;
  walkDistanceKm: DecimalLike | null;
  walkDurationMin: number | null;
};

export function walkOf(row: WalkColumns): Walk {
  return {
    inclinePct: row.walkInclinePct?.toNumber() ?? null,
    speedKmh: row.walkSpeedKmh?.toNumber() ?? null,
    distanceKm: row.walkDistanceKm?.toNumber() ?? null,
    durationMin: row.walkDurationMin,
  };
}

// Only the keys present in `walk`, so an update leaves the others unchanged.
export function walkColumns(walk: Partial<Walk>) {
  return {
    ...(walk.inclinePct !== undefined && { walkInclinePct: walk.inclinePct }),
    ...(walk.speedKmh !== undefined && { walkSpeedKmh: walk.speedKmh }),
    ...(walk.distanceKm !== undefined && { walkDistanceKm: walk.distanceKm }),
    ...(walk.durationMin !== undefined && { walkDurationMin: walk.durationMin }),
  };
}

export const WALK_SELECT = {
  walkInclinePct: true,
  walkSpeedKmh: true,
  walkDistanceKm: true,
  walkDurationMin: true,
} as const;
