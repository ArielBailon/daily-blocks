// User palette (38a): three free colors in, every theme token out.
// Pure so the server <style> and the client live preview derive the same values.

export type Appearance = { background: string; foreground: string; accent: string };

export const HEX_RE = /^#[0-9a-f]{6}$/;

/** Lowercase `#rrggbb`, or null when the value is not a 6-digit hex color. */
export function normalizeHex(value: string): string | null {
  const v = value.trim().toLowerCase();
  return HEX_RE.test(v) ? v : null;
}

const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** Linear blend: t = 0 gives a, t = 1 gives b. */
export function mix(a: string, b: string, t: number): string {
  const p = rgb(a);
  const q = rgb(b);
  return "#" + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, "0")).join("");
}

export function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2.x contrast ratio, 1 to 21. */
export function contrastRatio(a: string, b: string): number {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

export type ContrastLabel = "AA" | "solo grande" | "falla";

export function contrastLabel(ratio: number): ContrastLabel {
  if (ratio >= 4.5) return "AA";
  if (ratio >= 3) return "solo grande";
  return "falla";
}

// Kairos first (45): the brand palette, same colors as the app icon, and the default.
export const PRESETS: ReadonlyArray<{ name: string } & Appearance> = [
  { name: "Kairos", background: "#0a0a0c", foreground: "#f8fafc", accent: "#38bdf8" },
  { name: "Grafito", background: "#101012", foreground: "#ededf0", accent: "#5b93ff" },
  { name: "Papel", background: "#fbfbf9", foreground: "#18181b", accent: "#2558c9" },
  { name: "Bosque", background: "#0f1712", foreground: "#e5efe8", accent: "#4ade80" },
  { name: "Ámbar", background: "#14110c", foreground: "#f3ece0", accent: "#f59e0b" },
  { name: "Rosa", background: "#fff5f7", foreground: "#2a1a20", accent: "#d6336c" },
];

export const DEFAULT_APPEARANCE: Appearance = {
  background: PRESETS[0].background,
  foreground: PRESETS[0].foreground,
  accent: PRESETS[0].accent,
};

/** Secondary text: as quiet as possible while staying at 4.5:1 on the background. */
function mutedForeground(bg: string, fg: string): string {
  if (contrastRatio(fg, bg) < 4.5) return fg;
  for (let k = 0.38; k > 0; k -= 0.04) {
    const candidate = mix(fg, bg, k);
    if (contrastRatio(candidate, bg) >= 4.5) return candidate;
  }
  return fg;
}

export type ThemeTokens = Record<
  | "--background"
  | "--surface"
  | "--foreground"
  | "--muted"
  | "--muted-foreground"
  | "--accent"
  | "--accent-foreground"
  | "--arc-partial"
  | "--arc-partial-foreground"
  | "--arc-missed",
  string
>;

/** Black or white, whichever reads better on `fill`. */
const onColor = (fill: string) =>
  contrastRatio(fill, "#000000") >= contrastRatio(fill, "#ffffff") ? "#000000" : "#ffffff";

export function deriveTokens({ background: bg, foreground: fg, accent: ac }: Appearance): ThemeTokens {
  return {
    "--background": bg,
    "--surface": mix(bg, fg, 0.04),
    "--foreground": fg,
    "--muted": mix(bg, fg, 0.14),
    "--muted-foreground": mutedForeground(bg, fg),
    "--accent": ac,
    "--accent-foreground": onColor(ac),
    // Winter Arc day states as accent intensities (38d): cumplido is the
    // accent itself, parcial 50 %, no cumplido 15 %.
    "--arc-partial": mix(bg, ac, 0.5),
    "--arc-partial-foreground": onColor(mix(bg, ac, 0.5)),
    "--arc-missed": mix(bg, ac, 0.15),
  };
}

/** Light or dark UA widgets (scrollbars, form controls) to match the background. */
export const colorScheme = (background: string): "light" | "dark" =>
  luminance(background) > 0.18 ? "light" : "dark";

/** The `:root` rule the root layout injects. Only validated hex values reach it. */
export function rootCss(appearance: Appearance): string {
  const tokens = deriveTokens(appearance);
  const decls = Object.entries(tokens).map(([k, v]) => `${k}:${v}`);
  decls.push(`color-scheme:${colorScheme(appearance.background)}`);
  return `:root{${decls.join(";")}}`;
}
