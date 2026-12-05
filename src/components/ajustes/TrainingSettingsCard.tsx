"use client";

import { useEffect, useRef, useState } from "react";
import type { FitnessSettingsValues } from "@/lib/fitness/params";
import { parsePlateList } from "@/lib/fitness/plates";
import { fitnessSettingsFields } from "@/lib/validation/fitness";

type Key = keyof FitnessSettingsValues;

const SAVE_DELAY_MS = 600;
const FIELD_CLASS =
  "min-h-11 w-24 rounded-lg border border-muted bg-background px-3 py-2 tabular-nums outline-none focus:border-accent aria-[invalid=true]:border-status-red";

const GROUPS: { title: string; unit: string; fields: { key: Key; label: string }[] }[] = [
  {
    title: "Descanso por categoría",
    unit: "s",
    fields: [
      { key: "restCompoundMainSec", label: "Compuesto principal" },
      { key: "restCompoundSecondarySec", label: "Compuesto secundario" },
      { key: "restIsolationSec", label: "Aislamiento" },
      { key: "restSmallSec", label: "Pequeño" },
    ],
  },
  {
    title: "Escalón de carga por equipo",
    unit: "kg",
    fields: [
      { key: "loadStepBarbellKg", label: "Barra" },
      { key: "loadStepDumbbellKg", label: "Mancuernas (total, ambas manos)" },
      { key: "loadStepMachineKg", label: "Máquina (placa)" },
      { key: "loadStepCableKg", label: "Polea (placa)" },
    ],
  },
  {
    title: "Retorno",
    unit: "días",
    fields: [{ key: "returnAfterDays", label: "Días sin entrenar para activar el retorno" }],
  },
  {
    title: "Barra y discos",
    unit: "kg",
    fields: [
      { key: "barWeightKg", label: "Barra" },
      { key: "plateSizesKg", label: "Discos disponibles (separados por espacios)" },
    ],
  },
  {
    title: "Duración de la sesión",
    unit: "min",
    fields: [{ key: "sessionWarnMin", label: "Aviso de duración" }],
  },
];

const toText = (values: FitnessSettingsValues) =>
  Object.fromEntries(
    Object.entries(values).map(([k, v]) => [k, Array.isArray(v) ? v.join(" ") : String(v)])
  ) as Record<Key, string>;

// The plate list (34b) is text; every other field is one number.
function parseField(key: Key, raw: string): { ok: true; value: number | number[] } | { ok: false; error: string } {
  if (key === "plateSizesKg") return parsePlateList(raw);
  if (raw.trim() === "") return { ok: false, error: "Escribe un valor" };
  const value = Number(raw.replace(",", "."));
  const check = fitnessSettingsFields[key].safeParse(value);
  return check.success ? { ok: true, value } : { ok: false, error: check.error.issues[0].message };
}

export function TrainingSettingsCard({ initial }: { initial: FitnessSettingsValues }) {
  const [text, setText] = useState(() => toText(initial));
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<Key, string>>>({});
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState<string | null>(null);
  const pending = useRef<Partial<FitnessSettingsValues>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Last chance to save on tab close, navigation or when the app goes to the
  // background, like useSessionAutosave.
  useEffect(() => {
    function saveOnExit() {
      if (timer.current) clearTimeout(timer.current);
      const changes = pending.current;
      pending.current = {};
      if (Object.keys(changes).length === 0) return;
      fetch("/api/fitness/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(changes),
        keepalive: true,
      }).catch(() => {});
    }
    function onVisibility() {
      if (document.visibilityState === "hidden") saveOnExit();
    }
    window.addEventListener("pagehide", saveOnExit);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", saveOnExit);
      document.removeEventListener("visibilitychange", onVisibility);
      saveOnExit();
    };
  }, []);

  async function flush() {
    const changes = pending.current;
    pending.current = {};
    if (Object.keys(changes).length === 0) return;
    setStatus("saving");
    try {
      const res = await fetch("/api/fitness/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(changes),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string; field?: Key };
      if (!res.ok) {
        if (body.field) setFieldErrors((e) => ({ ...e, [body.field!]: body.error }));
        else setError(body.error ?? "No se pudieron guardar los ajustes.");
        setStatus("idle");
        return;
      }
      setError(null);
      setStatus("saved");
    } catch {
      setError("No se pudieron guardar los ajustes.");
      setStatus("idle");
    }
  }

  function change(key: Key, raw: string) {
    setText((t) => ({ ...t, [key]: raw }));
    const parsed = parseField(key, raw);
    if (!parsed.ok) {
      setFieldErrors((e) => ({ ...e, [key]: parsed.error }));
      delete pending.current[key];
      return;
    }
    setFieldErrors((e) => ({ ...e, [key]: undefined }));
    pending.current = { ...pending.current, [key]: parsed.value };
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, SAVE_DELAY_MS);
  }

  return (
    <section className="flex flex-col gap-4 rounded-xl border border-muted bg-surface p-4">
      <h2 className="text-xl font-semibold">Entrenamiento</h2>
      <p className="text-sm text-muted-foreground">
        Valores por defecto. Un ejercicio puede tener su propio descanso o escalón.
      </p>

      {GROUPS.map((group) => (
        <fieldset key={group.title} className="flex flex-col gap-3">
          <legend className="mb-1 text-xs uppercase tracking-wide text-muted-foreground">
            {group.title} ({group.unit})
          </legend>
          {group.fields.map(({ key, label }) => {
            const id = `fs-${key}`;
            const err = fieldErrors[key];
            return (
              <div key={key} className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor={id}>{label}</label>
                  <input
                    id={id}
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={text[key]}
                    onChange={(e) => change(key, e.target.value)}
                    aria-invalid={err ? true : undefined}
                    aria-describedby={err ? `${id}-error` : undefined}
                    className={key === "plateSizesKg" ? FIELD_CLASS.replace("w-24", "w-48") : FIELD_CLASS}
                  />
                </div>
                {err && (
                  <p id={`${id}-error`} role="alert" className="text-sm text-status-red">
                    {err}
                  </p>
                )}
              </div>
            );
          })}
        </fieldset>
      ))}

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
