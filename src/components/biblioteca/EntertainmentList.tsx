"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { SECONDARY_BUTTON } from "@/components/layout/sections";
import type { Entertainment } from "@/lib/library/entertainment";
import {
  ENTERTAINMENT_TYPE_LABELS,
  type EntertainmentType,
} from "@/lib/library/entertainment-types";
import { CELL_FIELD, SelectCell } from "./cells";
import { EntertainmentRow, TYPE_OPTIONS } from "./EntertainmentRow";
import { BLANK_TITLE } from "./ListRow";
import { count, ListScreen } from "./ListScreen";

export function EntertainmentList({ initialItems }: { initialItems: Entertainment[] }) {
  const [items, setItems] = useState(initialItems);
  const listRef = useRef<HTMLElement>(null);
  const watchedCount = items.filter((i) => i.watched).length;

  return (
    <ListScreen
      title="Entertainment"
      status={`${count(items.length, "título", "títulos")} · ${count(watchedCount, "visto", "vistos")}`}
      label="Lista de entertainment"
      emptyText="Todavía no hay nada aquí. Añade lo primero."
      listRef={listRef}
      rows={items.map((item) => (
        <EntertainmentRow
          key={item.id}
          item={item}
          onWatchedChange={(watched) =>
            setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, watched } : i)))
          }
          onDeleted={() => {
            setItems((prev) => prev.filter((i) => i.id !== item.id));
            listRef.current?.focus({ preventScroll: true });
          }}
        />
      ))}
      addRow={<AddEntertainment onAdded={(item) => setItems((prev) => [...prev, item])} />}
    />
  );
}

function AddEntertainment({ onAdded }: { onAdded: (item: Entertainment) => void }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  // Starts empty, so nothing is saved with a type nobody chose.
  const [type, setType] = useState<EntertainmentType | "">("");
  const [blankTitle, setBlankTitle] = useState(false);
  const [blankType, setBlankType] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const typeRef = useRef<HTMLSelectElement>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (sending) return;
    setError(null);
    const noTitle = title.trim() === "";
    const noType = type === "";
    if (noTitle || noType) {
      setBlankTitle(noTitle);
      setBlankType(noType);
      (noTitle ? titleRef : typeRef).current?.focus();
      return;
    }
    const failed = "Error al añadir el título";
    setSending(true);
    try {
      const res = await fetch("/api/library/entertainment", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title, type }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body) {
        setError(body?.error ?? failed);
        return;
      }
      onAdded(body);
      router.refresh();
      setTitle("");
      setType("");
      titleRef.current?.focus();
    } catch {
      setError(failed);
    } finally {
      setSending(false);
    }
  }

  return (
    <form
      noValidate
      onSubmit={submit}
      aria-label="Añadir a entertainment"
      className="border-b border-muted"
    >
      <div className="flex flex-col md:flex-row md:items-center">
        <div className="flex min-w-0 pl-11 md:flex-3">
          <input
            ref={titleRef}
            type="text"
            maxLength={200}
            value={title}
            // Fixed while sending: a success empties the fields.
            readOnly={sending}
            placeholder="Título"
            aria-label="Título nuevo"
            aria-required
            aria-invalid={blankTitle}
            aria-describedby={blankTitle ? "entertainment-titulo-error" : undefined}
            onChange={(e) => {
              setTitle(e.target.value);
              setBlankTitle(false);
            }}
            className={CELL_FIELD}
          />
        </div>
        <div className="flex min-w-0 items-center gap-2 py-1 pl-11 md:flex-2 md:pl-0">
          <SelectCell
            ref={typeRef}
            aria-label="Tipo del título nuevo"
            aria-required
            aria-invalid={blankType}
            aria-describedby={blankType ? "entertainment-tipo-error" : undefined}
            disabled={sending}
            value={type}
            onChange={(e) => {
              setType(e.target.value as EntertainmentType | "");
              setBlankType(false);
            }}
            text={type === "" ? "Tipo" : ENTERTAINMENT_TYPE_LABELS[type]}
            textClass={`px-2 ${type === "" ? "text-muted-foreground" : ""}`}
            options={[{ value: "", label: "Tipo" }, ...TYPE_OPTIONS]}
            className="min-w-0 flex-1"
          />
          <button type="submit" disabled={sending} className={`${SECONDARY_BUTTON} shrink-0`}>
            Añadir
          </button>
        </div>
      </div>
      {blankTitle && (
        <p
          id="entertainment-titulo-error"
          role="alert"
          className="px-2 pb-2 pl-[52px] text-sm text-status-red"
        >
          {BLANK_TITLE}
        </p>
      )}
      {blankType && (
        <p
          id="entertainment-tipo-error"
          role="alert"
          className="px-2 pb-2 pl-[52px] text-sm text-status-red"
        >
          Elige un tipo
        </p>
      )}
      {error && (
        <p role="alert" className="px-2 pb-2 pl-[52px] text-sm text-status-red">
          {error}
        </p>
      )}
    </form>
  );
}
