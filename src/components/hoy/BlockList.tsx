"use client";

import { useEffect, useState } from "react";
import { blockRowKey, findCurrentAndNext } from "@/lib/blocks";
import type { BlockTag } from "@/lib/block-tags";
import { localMinutesOfDay } from "@/lib/date";
import { useFocus } from "@/components/focus/FocusProvider";
import { BlockRow } from "./BlockRow";

export type ListBlock = {
  id: number;
  startTime: string;
  activity: string;
  completed: boolean;
  tag: BlockTag | null;
};

const MINUTE_MS = 60_000;

// Hoy's block list (38c): leading blocks fold behind one row so the list opens
// at the current block, and the current block is tinted. The fold comes from
// the server and stays fixed while the page is open; "now" follows the clock.
export function BlockList({
  dateKey,
  blocks,
  folded,
  isToday,
  initialMinutes,
  canComplete,
  canFocus,
}: {
  dateKey: string;
  blocks: ListBlock[];
  folded: number;
  isToday: boolean;
  // The server's minutes of day, so the first client render matches its HTML.
  initialMinutes: number;
  canComplete: boolean;
  canFocus: boolean;
}) {
  const { offsetMs } = useFocus();
  const [minutes, setMinutes] = useState(initialMinutes);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (!isToday) return;
    const tick = () => setMinutes(localMinutesOfDay(new Date(Date.now() + offsetMs)));
    tick();
    const id = setInterval(tick, MINUTE_MS);
    return () => clearInterval(id);
  }, [isToday, offsetMs]);

  const nowId = isToday ? findCurrentAndNext(blocks, minutes).current?.id : undefined;
  const first = blocks[0]?.startTime;
  const last = blocks[folded - 1]?.startTime;
  const label =
    folded === 1
      ? `1 bloque hecho · ${first}`
      : `${folded} bloques hechos · ${first} a ${last}`;

  return (
    <ol className="border-y border-muted">
      {folded > 0 && (
        <li className="border-b border-muted">
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded((v) => !v)}
            className="flex min-h-11 w-full items-center justify-between gap-2 px-1 text-left text-[13px] font-semibold text-muted-foreground tabular-nums"
          >
            <span className="truncate">{label}</span>
            <span className="shrink-0 text-foreground underline underline-offset-2">
              {expanded ? "Ocultar" : "Mostrar"}
            </span>
          </button>
        </li>
      )}
      {blocks.map((block, index) => (
        <BlockRow
          key={blockRowKey(block)}
          dateKey={dateKey}
          id={block.id}
          startTime={block.startTime}
          initialActivity={block.activity}
          initialCompleted={block.completed}
          initialTag={block.tag}
          canComplete={canComplete}
          canFocus={canFocus}
          isNow={block.id === nowId}
          hidden={index < folded && !expanded}
        />
      ))}
    </ol>
  );
}
