"use client";

import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { FIELD, ROW, ROW_LIST, SECTION, SECTION_LABEL } from "@/components/layout/sections";
import { BLOCK_TAGS, BLOCK_TAG_LABELS, type BlockTag } from "@/lib/block-tags";
import type { NotificationSettingsValues } from "@/lib/notifications/block-pushes";
import { notificationSettingsFields } from "@/lib/validation/push";

type Field = keyof NotificationSettingsValues;
const SAVE_DELAY_MS = 600;
const FIELD_CLASS = `${FIELD} aria-[invalid=true]:border-status-red`;

// IANA zones of this browser, read once (a stable reference for useSyncExternalStore).
let zoneCache: string[] | null = null;
const browserZones = () => (zoneCache ??= Intl.supportedValuesOf("timeZone"));
const noSubscribe = () => () => {};

// Block notifications (35b): lead time, muted tags and the notification time zone.
export function BlockNotificationsCard({ initial }: { initial: NotificationSettingsValues }) {
  const [lead, setLead] = useState(String(initial.blockLeadMin));
  const [muted, setMuted] = useState<BlockTag[]>(initial.mutedTags);
  const [timeZone, setTimeZone] = useState(initial.timeZone);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // The zone list depends on the runtime's ICU data, so it is read only in the
  // browser; the server and hydration render just the saved zone (no mismatch).
  const allZones = useSyncExternalStore(noSubscribe, browserZones, () => null);
  const zones = useMemo(() => {
    if (!allZones) return [initial.timeZone];
    return allZones.includes(initial.timeZone) ? allZones : [initial.timeZone, ...allZones];
  }, [allZones, initial.timeZone]);

  async function save(changes: Partial<NotificationSettingsValues>) {
    setStatus("saving");
    try {
      const res = await fetch("/api/notifications/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(changes),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string; field?: Field };
      if (!res.ok) {
        if (body.field) setErrors((e) => ({ ...e, [body.field!]: body.error }));
        else setError(body.error ?? "No se pudieron guardar los avisos.");
        setStatus("idle");
        return;
      }
      setError(null);
      setStatus("saved");
    } catch {
      setError("No se pudieron guardar los avisos.");
      setStatus("idle");
    }
  }

  function changeLead(raw: string) {
    setLead(raw);
    if (timer.current) clearTimeout(timer.current);
    const value = Number(raw);
    const check = raw.trim() === "" ? null : notificationSettingsFields.blockLeadMin.safeParse(value);
    if (!check || !check.success) {
      setErrors((e) => ({ ...e, blockLeadMin: check ? check.error.issues[0].message : "Escribe un valor" }));
      return;
    }
    setErrors((e) => ({ ...e, blockLeadMin: undefined }));
    timer.current = setTimeout(() => save({ blockLeadMin: value }), SAVE_DELAY_MS);
  }

  function toggleTag(tag: BlockTag) {
    const next = muted.includes(tag) ? muted.filter((t) => t !== tag) : [...muted, tag];
    setMuted(next);
    void save({ mutedTags: next });
  }

  function changeZone(zone: string) {
    setTimeZone(zone);
    setErrors((e) => ({ ...e, timeZone: undefined }));
    void save({ timeZone: zone });
  }

  return (
    <section className={`${SECTION} gap-4`}>
      <h2 className={SECTION_LABEL}>Avisos de bloques</h2>
      <p className="text-sm text-muted-foreground">
        Un aviso cuando cambia la actividad entre bloques. Necesitas activar las notificaciones arriba.
      </p>

      <div className="flex flex-col gap-1">
        <div className="flex min-h-11 items-center justify-between gap-3">
          <label htmlFor="bn-lead" className="text-[15px]">Antelación (min)</label>
          <input
            id="bn-lead"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={lead}
            onChange={(e) => changeLead(e.target.value)}
            aria-invalid={errors.blockLeadMin ? true : undefined}
            aria-describedby={errors.blockLeadMin ? "bn-lead-error" : "bn-lead-hint"}
            className={FIELD_CLASS.replace("w-full", "w-24")}
          />
        </div>
        {errors.blockLeadMin ? (
          <p id="bn-lead-error" role="alert" className="text-sm text-status-red">
            {errors.blockLeadMin}
          </p>
        ) : (
          <p id="bn-lead-hint" className="text-sm text-muted-foreground">
            0 = al empezar el bloque.
          </p>
        )}
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className={`${SECTION_LABEL} mb-2`}>Silenciar etiquetas</legend>
        <div className={ROW_LIST}>
        {BLOCK_TAGS.map((tag) => (
          <label key={tag} className={`${ROW} cursor-pointer justify-start`}>
            <input
              type="checkbox"
              checked={muted.includes(tag)}
              onChange={() => toggleTag(tag)}
              className="h-5 w-5 accent-accent"
            />
            {BLOCK_TAG_LABELS[tag]}
          </label>
        ))}
        </div>
        {errors.mutedTags && (
          <p role="alert" className="text-sm text-status-red">
            {errors.mutedTags}
          </p>
        )}
      </fieldset>

      <div className="flex flex-col gap-1">
        <label htmlFor="bn-zone" className="text-[15px]">Zona horaria de los avisos</label>
        <select
          id="bn-zone"
          value={timeZone}
          onChange={(e) => changeZone(e.target.value)}
          aria-invalid={errors.timeZone ? true : undefined}
          aria-describedby={errors.timeZone ? "bn-zone-error" : undefined}
          className={FIELD_CLASS}
        >
          {zones.map((z) => (
            <option key={z} value={z}>
              {z}
            </option>
          ))}
        </select>
        {errors.timeZone && (
          <p id="bn-zone-error" role="alert" className="text-sm text-status-red">
            {errors.timeZone}
          </p>
        )}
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
