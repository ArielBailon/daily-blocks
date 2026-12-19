"use client";

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { formatDuration } from "@/lib/activitywatch/day";
import type { PeriodSummary } from "@/lib/activitywatch/summary";
import { categorizeName, isUsageDay, unlocksLabel, updatedLabel } from "@/lib/usage/phone";
import { useActivityWatch, type AwStatus } from "@/components/activitywatch/ActivityWatchProvider";
import { useDaySummary } from "@/components/activitywatch/useDaySummary";
import { AppsSection, CategorySection } from "./UsageSections";
import { usePhoneDay } from "./usePhoneDay";

const TABS = [
  { device: "pc", label: "PC" },
  { device: "phone", label: "Celular" },
] as const;
type Device = (typeof TABS)[number]["device"];

function Note({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}

// How the PC was used during the page's day, read from ActivityWatch. Not tied
// to the day's blocks.
function PcUsage({ status, summary }: { status: AwStatus; summary: PeriodSummary | null }) {
  if (status === "unavailable") return <Note>ActivityWatch no está disponible en esta PC.</Note>;
  if (!summary) return <Note>Cargando…</Note>;
  if (summary.activeSeconds === 0) return <Note>Sin actividad registrada este día.</Note>;
  return (
    <>
      <CategorySection categories={summary.categories} total={summary.activeSeconds} />
      <AppsSection
        apps={summary.apps.map(({ app, seconds }) => ({
          app,
          seconds,
          category: summary.appCategory.get(app) ?? "Uncategorized",
          details: summary.appDetails.get(app) ?? [],
        }))}
      />
    </>
  );
}

// How the phone was used, as its app uploaded it.
function PhoneUsage({
  inRange,
  day: { loaded, failed, phone, ageMs, rules, retry },
}: {
  inRange: boolean;
  day: ReturnType<typeof usePhoneDay>;
}) {
  if (!inRange) {
    return <Note>El uso del celular solo se ve de hoy y los 7 días anteriores.</Note>;
  }
  if (!loaded && failed) {
    return (
      <div role="alert" className="flex flex-col items-start gap-2">
        <Note>No se pudo leer el uso de este día.</Note>
        <button type="button" onClick={retry} className="min-h-11 text-sm font-semibold underline">
          Reintentar
        </button>
      </div>
    );
  }
  if (!loaded) return <Note>Cargando…</Note>;
  if (!phone) return <Note>Sin datos del celular este día.</Note>;

  const updated = updatedLabel(ageMs);
  if (phone.apps.length === 0) {
    return (
      <div>
        <Note>Sin uso registrado este día.</Note>
        <Note>{updated}</Note>
      </div>
    );
  }
  return (
    <>
      <p className="text-xs text-muted-foreground">
        {phone.unlocks !== null && `${unlocksLabel(phone.unlocks)} · `}
        {updated}
      </p>
      <CategorySection categories={phone.categories} total={phone.totalSeconds} />
      <AppsSection
        apps={phone.apps.map(({ name, seconds }) => ({
          app: name,
          seconds,
          category: rules && (categorizeName(name, rules)[0] ?? "Uncategorized"),
          details: [],
        }))}
      />
    </>
  );
}

// Tiempo de uso: what the PC and the phone were used for on the page's day,
// each on its own. Both keys are the server's dates. Desktop only.
export function UsagePanel({ dateKey, todayKey }: { dateKey: string; todayKey: string }) {
  const [device, setDevice] = useState<Device>("pc");
  const id = useId();
  const tabs = useRef<Partial<Record<Device, HTMLButtonElement | null>>>({});

  const { status } = useActivityWatch();
  const summary = useDaySummary(dateKey);
  const inRange = isUsageDay(dateKey, todayKey);
  const phoneDay = usePhoneDay(dateKey, dateKey === todayKey, device === "phone" && inRange);

  const seconds =
    device === "pc" ? summary?.activeSeconds : inRange ? phoneDay.phone?.totalSeconds : 0;

  function onKeyDown(event: KeyboardEvent) {
    const index = TABS.findIndex((t) => t.device === device);
    const next = {
      ArrowRight: (index + 1) % TABS.length,
      ArrowLeft: (index - 1 + TABS.length) % TABS.length,
      Home: 0,
      End: TABS.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setDevice(TABS[next].device);
    tabs.current[TABS[next].device]?.focus();
  }

  return (
    <section
      aria-label="Tiempo de uso"
      className="hidden flex-col gap-4 rounded-xl border border-muted bg-surface p-4 md:flex"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Tiempo de uso
        </h2>
        {seconds ? (
          <span className="text-lg font-semibold tabular-nums">{formatDuration(seconds)}</span>
        ) : null}
      </div>

      <div
        role="tablist"
        aria-label="Dispositivo"
        onKeyDown={onKeyDown}
        className="flex border-b border-muted"
      >
        {TABS.map((tab) => {
          const selected = tab.device === device;
          return (
            <button
              key={tab.device}
              ref={(el) => {
                tabs.current[tab.device] = el;
              }}
              type="button"
              role="tab"
              id={`${id}-${tab.device}`}
              aria-selected={selected}
              aria-controls={`${id}-panel`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setDevice(tab.device)}
              className={`-mb-px h-10 flex-1 border-b-2 text-sm transition-colors ${
                selected
                  ? "border-accent font-semibold text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div
        // A new tab starts with its lists closed.
        key={device}
        role="tabpanel"
        id={`${id}-panel`}
        aria-labelledby={`${id}-${device}`}
        className="flex flex-col gap-4"
      >
        {device === "pc" ? (
          <PcUsage status={status} summary={summary} />
        ) : (
          <PhoneUsage inRange={inRange} day={phoneDay} />
        )}
      </div>
    </section>
  );
}
