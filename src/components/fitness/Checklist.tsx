"use client";

import { CheckMark } from "@/components/layout/CheckMark";
import { ROW_LIST, SECTION, SECTION_LABEL } from "@/components/layout/sections";

export function Checklist({
  title,
  items,
  checked,
  onChange,
}: {
  title: string;
  items: string[];
  checked: number[];
  onChange: (next: number[]) => void;
}) {
  if (items.length === 0) return null;

  function toggle(index: number) {
    onChange(
      checked.includes(index)
        ? checked.filter((i) => i !== index)
        : [...checked, index].sort((a, b) => a - b)
    );
  }

  return (
    <section className={SECTION}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className={SECTION_LABEL}>{title}</h2>
        <span className="text-[13px] tabular-nums text-muted-foreground">
          {checked.length}/{items.length}
        </span>
      </div>
      <ul className={ROW_LIST}>
        {items.map((text, i) => {
          const done = checked.includes(i);
          return (
            <li key={i} className="border-b border-muted last:border-b-0">
              <button
                type="button"
                role="checkbox"
                aria-checked={done}
                onClick={() => toggle(i)}
                className="flex min-h-11 w-full items-center gap-3 px-1 py-1 text-left text-[15px]"
              >
                <CheckMark checked={done} />
                <span className={done ? "text-muted-foreground line-through" : ""}>
                  {text}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
