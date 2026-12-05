"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ROW_LIST, SECTION, SECTION_LABEL } from "@/components/layout/sections";

type Day = { key: string; label: string; subtitle: string; dayOfWeek: number };

const WEEKDAY_SHORT = ["", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

export function QuickStart({
  days,
  todayWeekday,
  active,
}: {
  days: Day[];
  todayWeekday: number;
  active: { id: number; name: string } | null;
}) {
  const router = useRouter();
  const [starting, setStarting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function start(key: string) {
    setStarting(key);
    setError(null);
    try {
      const res = await fetch("/api/fitness/sessions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ routineDayKey: key }),
      });
      if (res.ok || res.status === 409) {
        // A 409 means a session is already running: continue it instead.
        router.push("/fitness/workout");
        router.refresh();
        return;
      }
      const body = await res.json().catch(() => null);
      setError(body?.error ?? "Error al crear la sesión");
    } catch {
      setError("Error al crear la sesión");
    } finally {
      setStarting(null);
    }
  }

  const byWeekday = new Map(days.map((d) => [d.dayOfWeek, d]));

  return (
    <section className={SECTION}>
      <h2 className={SECTION_LABEL}>Inicio rápido</h2>

      {active && (
        <Link
          href="/fitness/workout"
          className="flex min-h-12 items-center justify-between gap-3 rounded-md bg-accent px-4 text-[15px] font-bold text-accent-foreground transition-colors hover:bg-accent/85"
        >
          <span>Continuar {active.name}</span>
          <span aria-hidden="true">→</span>
        </Link>
      )}

      <ul className={ROW_LIST}>
        {Array.from({ length: 7 }, (_, i) => i + 1).map((weekday) => {
          const day = byWeekday.get(weekday);
          const isToday = weekday === todayWeekday;
          if (!day) {
            return (
              <li
                key={weekday}
                className="flex min-h-11 flex-col justify-center border-b border-muted px-1 py-2 text-muted-foreground last:border-b-0"
              >
                <span className="text-[15px] font-semibold">
                  {WEEKDAY_SHORT[weekday]} · Descanso
                </span>
                <span className="text-[13px]">Paseo de ~60 min con mi perra</span>
              </li>
            );
          }
          const classes = `flex min-h-11 w-full items-center justify-between gap-3 px-1 py-2 text-left transition-colors hover:text-accent ${
            isToday ? "bg-accent/16" : ""
          }`;
          const content = (
            <>
              <span className="flex min-w-0 flex-col">
              <span className="text-[15px] font-semibold">
                {day.label}
                {isToday && (
                  <span className="ml-2 text-xs font-normal text-accent">
                    Hoy
                  </span>
                )}
              </span>
              <span className="text-[13px] text-muted-foreground">{day.subtitle}</span>
              </span>
              <span aria-hidden="true" className="shrink-0 text-muted-foreground">
                →
              </span>
            </>
          );
          return (
            <li key={weekday} className="border-b border-muted last:border-b-0">
              {active ? (
                <Link href="/fitness/workout" className={classes}>
                  {content}
                </Link>
              ) : (
                <button
                  type="button"
                  disabled={starting !== null}
                  onClick={() => start(day.key)}
                  className={`${classes} disabled:opacity-50`}
                >
                  {content}
                </button>
              )}
            </li>
          );
        })}
      </ul>

      {error && (
        <p role="alert" className="text-sm text-status-red">
          {error}
        </p>
      )}
    </section>
  );
}
