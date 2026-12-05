"use client";

import { useEffect, useRef, useState } from "react";
import {
  DEFAULT_APPEARANCE,
  PRESETS,
  contrastLabel,
  contrastRatio,
  deriveTokens,
  colorScheme,
  type Appearance,
} from "@/lib/appearance/palette";

type Field = keyof Appearance;
const SAVE_DELAY_MS = 400;
const ROWS: { field: Field; label: string }[] = [
  { field: "background", label: "Fondo" },
  { field: "foreground", label: "Texto" },
  { field: "accent", label: "Acento" },
];

// Client mirror of the server <style> (same derivation), so a change shows at once.
function preview(a: Appearance) {
  const root = document.documentElement.style;
  for (const [k, v] of Object.entries(deriveTokens(a))) root.setProperty(k, v);
  root.setProperty("color-scheme", colorScheme(a.background));
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", a.background);
}

const formatRatio = (r: number) => `${r.toFixed(1).replace(".", ",")}:1`;

// User palette (38a): three free colors, quick palettes and a contrast meter that warns, never blocks.
export function AppearanceCard({ initial }: { initial: Appearance }) {
  const [palette, setPalette] = useState<Appearance>(initial);
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState<string | null>(null);
  const saved = useRef<Appearance>(initial);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  async function save(next: Appearance) {
    setStatus("saving");
    try {
      const res = await fetch("/api/appearance", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
      const body = (await res.json().catch(() => ({}))) as Partial<Appearance> & { error?: string };
      if (!res.ok) throw new Error(body.error ?? "No se pudo guardar la paleta.");
      saved.current = next;
      setError(null);
      setStatus("saved");
    } catch (e) {
      // Back to the last palette the server holds.
      preview(saved.current);
      setPalette(saved.current);
      setError(e instanceof Error && e.message !== "Failed to fetch" ? e.message : "No se pudo guardar la paleta.");
      setStatus("idle");
    }
  }

  function apply(next: Appearance) {
    setPalette(next);
    preview(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(next), SAVE_DELAY_MS);
  }

  const textRatio = contrastRatio(palette.foreground, palette.background);
  const accentRatio = contrastRatio(palette.accent, palette.background);
  const ratioFor = (field: Field) => (field === "accent" ? accentRatio : textRatio);

  return (
    <section className="flex flex-col gap-4 rounded-xl border border-muted bg-surface p-4">
      <h2 className="text-xl font-semibold">Tu paleta</h2>
      <p className="text-sm text-muted-foreground">
        Elige fondo, texto y acento. El resto de colores se calcula solo.
      </p>

      <div className="flex flex-col">
        {ROWS.map(({ field, label }) => {
          const ratio = ratioFor(field);
          const verdict = contrastLabel(ratio);
          return (
            <div key={field} className="flex min-h-14 items-center gap-3 border-b border-muted py-2 last:border-b-0">
              <input
                id={`ap-${field}`}
                type="color"
                value={palette[field]}
                onChange={(e) => apply({ ...palette, [field]: e.target.value.toLowerCase() })}
                className="h-11 w-11 shrink-0 cursor-pointer rounded-md border border-muted bg-transparent p-0.5"
                aria-describedby={`ap-${field}-ratio`}
              />
              <label htmlFor={`ap-${field}`} className="flex flex-1 flex-col">
                <span className="font-semibold">{label}</span>
                <span className="font-mono text-xs text-muted-foreground">{palette[field]}</span>
              </label>
              <span
                id={`ap-${field}-ratio`}
                className={`rounded border px-2 py-1 text-xs font-semibold tabular-nums ${
                  verdict === "AA" ? "border-muted" : "border-status-red"
                }`}
              >
                {field === "background" ? "texto " : ""}
                {formatRatio(ratio)} {verdict}
              </span>
            </div>
          );
        })}
      </div>

      {(textRatio < 4.5 || accentRatio < 3) && (
        <p className="text-sm" role="status">
          {textRatio < 4.5
            ? "El texto no se lee bien con este fondo."
            : "El acento casi no se distingue del fondo."}{" "}
          Puedes guardarla igual.
        </p>
      )}

      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold text-muted-foreground">Paletas rápidas</h3>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map(({ name, ...colors }) => (
            <button
              key={name}
              type="button"
              onClick={() => apply(colors)}
              className="flex min-h-11 items-center gap-2 rounded-md border border-muted px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-accent"
            >
              {/* Data-driven swatch: the preset's own colors, not theme tokens. */}
              <span
                aria-hidden="true"
                className="h-5 w-5 rounded"
                style={{ background: colors.background, boxShadow: `inset 0 0 0 5px ${colors.accent}` }}
              />
              {name}
            </button>
          ))}
          <button
            type="button"
            onClick={() => apply({ ...DEFAULT_APPEARANCE })}
            className="min-h-11 rounded-md px-3 text-sm text-muted-foreground underline focus-visible:outline-2 focus-visible:outline-accent"
          >
            Restablecer
          </button>
        </div>
      </div>

      <p className="text-sm text-muted-foreground" aria-live="polite">
        {status === "saving" ? "Guardando…" : status === "saved" ? "Guardado" : "Se guarda automáticamente"}
      </p>
      {error && (
        <p role="alert" className="text-sm text-status-red">
          {error}
        </p>
      )}
    </section>
  );
}
