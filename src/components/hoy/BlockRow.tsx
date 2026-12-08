"use client";

import { useEffect, useRef, useState } from "react";
import { isOnTheHour } from "@/lib/blocks";
import { BLOCK_TAGS, BLOCK_TAG_LABELS, type BlockTag } from "@/lib/block-tags";
import { useFocus } from "@/components/focus/FocusProvider";
import { PresetPicker } from "@/components/focus/PresetPicker";

const SAVE_DELAY_MS = 600;
const OPTION_CLASS = "bg-surface text-left text-sm text-foreground";

type BlockFields = {
  activity?: string;
  completed?: boolean;
  tag?: BlockTag | null;
};

export function BlockRow({
  dateKey,
  id,
  startTime,
  initialActivity,
  initialCompleted,
  initialTag,
  canComplete,
  canFocus,
  isNow = false,
  hidden = false,
}: {
  dateKey: string;
  id: number;
  startTime: string;
  initialActivity: string;
  initialCompleted: boolean;
  initialTag: BlockTag | null;
  canComplete: boolean;
  canFocus: boolean;
  // Today's current block gets the "now" tint (38c).
  isNow?: boolean;
  // Folded rows stay mounted so pending saves and focus marks keep working.
  hidden?: boolean;
}) {
  const [activity, setActivity] = useState(initialActivity);
  const [completed, setCompleted] = useState(initialCompleted);
  const [tag, setTag] = useState(initialTag);
  const [error, setError] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const { loaded, session, busy, marks } = useFocus();

  // A session marked this block on the server: show it without a reload, even
  // if it was unchecked by hand before. Typing in the row is not affected.
  const mark = marks[id] ?? 0;
  const [seenMark, setSeenMark] = useState(mark);
  if (mark !== seenMark) {
    setSeenMark(mark);
    setCompleted(true);
  }

  const url = `/api/days/${dateKey}/blocks/${id}`;
  // Saves for one block run one at a time so a slow response can't overwrite a newer value.
  const pending = useRef<BlockFields>({});
  const inFlight = useRef(false);
  const confirmed = useRef({
    activity: initialActivity,
    completed: initialCompleted,
    tag: initialTag,
  });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestActivity = useRef(initialActivity);

  async function send(fields: BlockFields): Promise<boolean> {
    try {
      const res = await fetch(url, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(fields),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        const message: string = body?.error ?? "Error al guardar el bloque";
        setError(
          res.status === 404 || res.status === 409
            ? `${message} Recarga la página.`
            : message
        );
        return false;
      }
      confirmed.current = {
        activity: body.activity,
        completed: body.completed,
        tag: body.tag,
      };
      setError(null);
      return true;
    } catch {
      setError("Error al guardar el bloque");
      return false;
    }
  }

  async function save(fields: BlockFields) {
    pending.current = { ...pending.current, ...fields };
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      while (Object.keys(pending.current).length > 0) {
        const batch = pending.current;
        pending.current = {};
        const ok = await send(batch);
        if (!ok && batch.completed !== undefined) {
          setCompleted(confirmed.current.completed);
        }
        if (!ok && batch.tag !== undefined) {
          setTag(confirmed.current.tag);
        }
      }
    } finally {
      inFlight.current = false;
    }
  }

  function cancelTimer() {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }

  function handleActivityChange(value: string) {
    setActivity(value);
    latestActivity.current = value;
    cancelTimer();
    timer.current = setTimeout(() => {
      timer.current = null;
      save({ activity: value });
    }, SAVE_DELAY_MS);
  }

  function handleActivityBlur() {
    cancelTimer();
    if (activity.trim() !== confirmed.current.activity) {
      save({ activity });
    }
  }

  function handleCompletedChange(next: boolean) {
    setCompleted(next);
    save({ completed: next });
  }

  function handleTagChange(value: string) {
    const next = value === "" ? null : (value as BlockTag);
    setTag(next);
    save({ tag: next });
  }

  useEffect(() => {
    if (mark > 0) confirmed.current = { ...confirmed.current, completed: true };
  }, [mark]);

  // Flush a save still waiting on the typing pause when the row goes away.
  useEffect(() => {
    return () => {
      if (timer.current) {
        clearTimeout(timer.current);
        fetch(url, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ activity: latestActivity.current }),
          keepalive: true,
        }).catch(() => {});
      }
    };
  }, [url]);

  return (
    <li
      hidden={hidden}
      className={`border-b border-muted last:border-b-0 ${isNow ? "bg-accent/16" : ""}`}
    >
      {/* Dense 44 px row (38c): time | activity | tag | focus | check. */}
      <div className="flex h-11 items-center focus-within:ring-1 focus-within:ring-inset focus-within:ring-accent/40">
        <span
          className={`w-[50px] shrink-0 pl-1 text-[13px] tabular-nums ${
            isOnTheHour(startTime)
              ? "font-semibold text-foreground"
              : "text-muted-foreground"
          }`}
        >
          {startTime}
        </span>
        <input
          type="text"
          maxLength={200}
          value={activity}
          aria-label={`Actividad ${startTime}`}
          onChange={(e) => handleActivityChange(e.target.value)}
          onBlur={handleActivityBlur}
          // 16 px: iOS Safari zooms into any field smaller than that on focus.
          className={`h-11 min-w-0 flex-1 overflow-hidden text-ellipsis bg-transparent px-2 text-base outline-none ${
            completed ? "text-muted-foreground line-through" : ""
          }`}
        />
        {/* The 11 px label is drawn by the span; the real select sits on top,
            transparent and at 16 px so iOS Safari does not zoom on focus. The
            row's focus-within ring shows keyboard focus. */}
        <div className="relative h-11 w-20 shrink-0">
          <span
            aria-hidden="true"
            className={`pointer-events-none flex h-full items-center justify-end truncate px-1 text-[11px] font-bold ${
              tag ? "text-accent" : "text-muted-foreground"
            }`}
          >
            {tag ? BLOCK_TAG_LABELS[tag] : "—"}
          </span>
          <select
            value={tag ?? ""}
            aria-label={`Etiqueta ${startTime}`}
            onChange={(e) => handleTagChange(e.target.value)}
            className="absolute inset-0 h-full w-full cursor-pointer appearance-none bg-transparent text-base opacity-0 outline-none"
          >
            {/* The native picker takes its colors from the options, not the transparent select. */}
            <option value="" className={OPTION_CLASS}>
              —
            </option>
            {BLOCK_TAGS.map((t) => (
              <option key={t} value={t} className={OPTION_CLASS}>
                {BLOCK_TAG_LABELS[t]}
              </option>
            ))}
          </select>
        </div>
        {canFocus && (
          <button
            type="button"
            aria-label={`Iniciar foco ${startTime}`}
            title={
              session ? "Ya hay una sesión de foco en curso" : "Iniciar foco"
            }
            disabled={!loaded || session !== null || busy}
            onClick={() => setPickerOpen(true)}
            className="flex h-11 w-11 shrink-0 items-center justify-center text-accent transition-colors enabled:hover:text-foreground disabled:opacity-30"
          >
            {/* An SVG, because the ▶ character renders as a colored emoji on some systems. */}
            <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4 fill-current">
              <path d="M8 5v14l11-7z" />
            </svg>
          </button>
        )}
        <label
          className={`relative flex h-11 w-11 shrink-0 items-center justify-center ${
            canComplete ? "cursor-pointer" : "cursor-not-allowed"
          }`}
        >
          {/* A real checkbox drawn as a 22 px box; the glyph is a sibling SVG. */}
          <input
            type="checkbox"
            checked={completed}
            aria-label={`Completado ${startTime}`}
            disabled={!canComplete}
            onChange={(e) => handleCompletedChange(e.target.checked)}
            className="peer h-[22px] w-[22px] cursor-pointer appearance-none rounded border-2 border-muted-foreground checked:border-accent checked:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-40"
          />
          <svg
            aria-hidden
            viewBox="0 0 24 24"
            className="pointer-events-none absolute hidden h-4 w-4 text-accent-foreground peer-checked:block peer-disabled:opacity-40"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        </label>
      </div>
      {pickerOpen && (
        <PresetPicker blockId={id} onClose={() => setPickerOpen(false)} />
      )}
      {error && (
        <p role="alert" className="px-3 pb-2 pl-[54px] text-xs text-accent">
          {error}
        </p>
      )}
    </li>
  );
}
