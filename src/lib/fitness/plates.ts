// Plate calculator (34b). Pure: no Prisma, no I/O. Logged barbell weight is the
// total including the bar; pairs of every plate size are unlimited.

export type PlateResult =
  | { kind: "below-bar" }
  | { kind: "bar-only" }
  | { kind: "plates"; perSide: number[]; missingKg: number };

const EPS = 1e-9;
const round2 = (n: number) => Math.round(n * 100) / 100;

export function platesPerSide(totalKg: number, barKg: number, platesKg: number[]): PlateResult {
  if (totalKg < barKg - EPS) return { kind: "below-bar" };
  if (Math.abs(totalKg - barKg) < EPS) return { kind: "bar-only" };

  let left = round2((totalKg - barKg) / 2);
  const perSide: number[] = [];
  for (const plate of [...platesKg].sort((a, b) => b - a)) {
    while (plate > 0 && left >= plate - EPS) {
      perSide.push(plate);
      left = round2(left - plate);
    }
  }
  return { kind: "plates", perSide, missingKg: Math.max(0, left) };
}

const MAX_PLATES = 10;

// "/ajustes" plate list: sizes separated by spaces or ";", decimal comma or
// dot, each 0.25..50 kg in 0.25 steps; deduplicated, largest first.
export function parsePlateList(text: string): { ok: true; value: number[] } | { ok: false; error: string } {
  const tokens = text.split(/[\s;]+/).filter((t) => t !== "");
  if (tokens.length === 0) return { ok: false, error: "Escribe al menos un disco" };

  const sizes = new Set<number>();
  for (const token of tokens) {
    const kg = Number(token.replace(",", "."));
    if (!/^\d+([.,]\d+)?$/.test(token) || !Number.isFinite(kg)) {
      return { ok: false, error: `"${token}" no es un número` };
    }
    if (kg < 0.25 || kg > 50) return { ok: false, error: "Cada disco va de 0.25 a 50 kg" };
    if (!Number.isInteger(round2(kg * 4))) return { ok: false, error: "Cada disco debe ser múltiplo de 0.25 kg" };
    sizes.add(round2(kg));
  }
  if (sizes.size > MAX_PLATES) return { ok: false, error: `Máximo ${MAX_PLATES} tamaños de disco` };
  return { ok: true, value: [...sizes].sort((a, b) => b - a) };
}

const fmtKg = (kg: number) => String(round2(kg));

// Card line (34b) for a total weight.
export function describePlates(totalKg: number, barKg: number, platesKg: number[]): string {
  const r = platesPerSide(totalKg, barKg, platesKg);
  if (r.kind === "below-bar") return `Menos que la barra (${fmtKg(barKg)} kg)`;
  if (r.kind === "bar-only") return `Solo la barra (${fmtKg(barKg)} kg)`;
  const loaded = r.perSide.length > 0 ? r.perSide.map(fmtKg).join(" + ") : "nada";
  return r.missingKg > 0
    ? `Por lado: ${loaded} · faltan ${fmtKg(r.missingKg)} kg por lado`
    : `Por lado: ${loaded}`;
}
