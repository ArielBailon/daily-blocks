"use client";

import { useId } from "react";
import { CheckMark } from "@/components/layout/CheckMark";
import { ROW_LIST, SECTION, SECTION_LABEL } from "@/components/layout/sections";
import type { ChecklistDto } from "@/lib/fitness/sessions";

// A block of the gym checklist (47c): each item is a checkbox with its title
// and, below it, the dose.
export function Checklist({
  title,
  items,
  onToggle,
  error,
}: {
  title: string;
  items: ChecklistDto["entrada"];
  onToggle: (itemId: string, checked: boolean) => void;
  error: string | null;
}) {
  const baseId = useId();
  if (items.length === 0) return null;
  const done = items.filter((item) => item.checked).length;

  return (
    <section className={SECTION}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className={SECTION_LABEL}>{title}</h2>
        <span className="text-[13px] tabular-nums text-muted-foreground">
          {done}/{items.length}
        </span>
      </div>
      <ul className={ROW_LIST}>
        {items.map((item) => {
          const descriptionId = `${baseId}-${item.id}`;
          return (
            <li key={item.id} className="border-b border-muted last:border-b-0">
              <button
                type="button"
                role="checkbox"
                aria-checked={item.checked}
                aria-describedby={descriptionId}
                onClick={() => onToggle(item.id, !item.checked)}
                className="flex min-h-11 w-full items-center gap-3 px-1 py-2 text-left"
              >
                <CheckMark checked={item.checked} />
                <span className="flex min-w-0 flex-col">
                  <span
                    className={`text-[15px] ${item.checked ? "text-muted-foreground line-through" : ""}`}
                  >
                    {item.title}
                  </span>
                  <span id={descriptionId} className="text-[13px] text-muted-foreground">
                    {item.description}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {error && (
        <p role="alert" className="text-xs text-status-red">
          {error}
        </p>
      )}
    </section>
  );
}
