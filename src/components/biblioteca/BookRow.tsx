"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { SECONDARY_BUTTON } from "@/components/layout/sections";
import type { Book } from "@/lib/library/books";
import { createRowSaver, type SaveError } from "@/lib/library/row-saver";

type BookFields = Omit<Book, "id">;

const OPTION_CLASS = "bg-surface text-left text-sm text-foreground";
const RATINGS = Array.from({ length: 11 }, (_, n) => n);
// 16 px: iOS Safari zooms into any field smaller than that on focus.
export const CELL_FIELD =
  "h-11 min-w-0 flex-1 overflow-hidden text-ellipsis bg-transparent px-2 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-accent";
export const BLANK_TITLE = "El título no puede estar vacío";

const bookUrl = (id: number) => `/api/library/books/${id}`;

async function saveBook(id: number, fields: Partial<BookFields>): Promise<SaveError | null> {
  const failed = "Error al guardar el libro";
  try {
    const res = await fetch(bookUrl(id), {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(fields),
      // The last save may leave together with the page.
      keepalive: true,
    });
    if (res.ok) return null;
    const message: string = (await res.json().catch(() => null))?.error ?? failed;
    return res.status === 404
      ? { message: `${message}. Recarga la página.`, canRetry: false }
      : { message, canRetry: true };
  } catch {
    return { message: failed, canRetry: true };
  }
}

export function BookRow({
  book,
  onReadChange,
  onDeleted,
}: {
  // The list owns `read`, for its count; the other fields are only its first values.
  book: Book;
  onReadChange: (read: boolean) => void;
  onDeleted: () => void;
}) {
  const { id, read } = book;
  const router = useRouter();
  const [title, setTitle] = useState(book.title);
  const [author, setAuthor] = useState(book.author);
  const [rating, setRating] = useState(book.rating);
  const [saveError, setSaveError] = useState<SaveError | null>(null);
  const [saver] = useState(() =>
    createRowSaver<BookFields>(async (fields) => {
      const error = await saveBook(id, fields);
      // Browser back would bring the list as it was before this change.
      if (!error) router.refresh();
      return error;
    }, setSaveError)
  );
  const [confirming, setConfirming] = useState(false);
  // The delete button takes the focus back when it returns to the screen.
  const [refocusDelete, setRefocusDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => () => void saver.flush(), [saver]);

  const isBlank = title.trim() === "";
  const name = isBlank ? book.title : title.trim();
  const blankId = `libro-${id}-titulo-error`;

  function handleTitleChange(value: string) {
    setTitle(value);
    if (value.trim() === "") saver.drop("title");
    else saver.queue({ title: value });
  }

  function handleAuthorChange(value: string) {
    setAuthor(value);
    saver.queue({ author: value });
  }

  function handleRatingChange(value: string) {
    const next = value === "" ? null : Number(value);
    setRating(next);
    saver.save({ rating: next });
  }

  function handleReadChange(next: boolean) {
    onReadChange(next);
    saver.save({ read: next });
  }

  function closeConfirm() {
    setConfirming(false);
    setRefocusDelete(true);
  }

  async function remove() {
    const failed = "Error al eliminar el libro";
    setDeleting(true);
    let error: string | null = null;
    try {
      const res = await fetch(bookUrl(id), { method: "DELETE" });
      if (!res.ok && res.status !== 404) {
        error = (await res.json().catch(() => null))?.error ?? failed;
      }
    } catch {
      error = failed;
    }
    if (error === null) {
      saver.discard();
      onDeleted();
      router.refresh();
      return;
    }
    setDeleteError(error);
    setDeleting(false);
    closeConfirm();
  }

  return (
    <li className="border-b border-muted">
      {confirming ? (
        <div className="flex flex-col gap-2 px-2 py-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="min-w-0 text-sm break-words">¿Eliminar «{name}»?</p>
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              disabled={deleting}
              onClick={remove}
              className="min-h-11 rounded-md bg-status-red px-4 text-sm font-semibold text-accent-foreground disabled:opacity-50"
            >
              Sí, eliminar
            </button>
            <button
              type="button"
              autoFocus
              disabled={deleting}
              onClick={closeConfirm}
              className={SECONDARY_BUTTON}
            >
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        // Two 44 px lines on the phone, one from `sm`.
        <div className="flex flex-col sm:flex-row">
          <div className="flex min-w-0 sm:flex-3">
            <label className="relative flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center">
              {/* Same 22 px box as the blocks of Hoy. */}
              <input
                type="checkbox"
                checked={read}
                aria-label={`Leído: ${name}`}
                onChange={(e) => handleReadChange(e.target.checked)}
                className="peer h-[22px] w-[22px] cursor-pointer appearance-none rounded border-2 border-muted-foreground checked:border-accent checked:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              />
              <svg
                aria-hidden
                viewBox="0 0 24 24"
                className="pointer-events-none absolute hidden h-4 w-4 text-accent-foreground peer-checked:block"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            </label>
            <input
              type="text"
              maxLength={200}
              value={title}
              placeholder="Título"
              aria-label={`Título: ${name}`}
              aria-invalid={isBlank}
              aria-describedby={isBlank ? blankId : undefined}
              onChange={(e) => handleTitleChange(e.target.value)}
              onBlur={() => saver.flush()}
              className={CELL_FIELD}
            />
          </div>
          <div className="flex min-w-0 pl-11 sm:flex-2 sm:pl-0">
            <input
              type="text"
              maxLength={200}
              value={author}
              placeholder="Autor"
              aria-label={`Autor: ${name}`}
              onChange={(e) => handleAuthorChange(e.target.value)}
              onBlur={() => saver.flush()}
              className={`${CELL_FIELD} text-muted-foreground`}
            />
            {/* The text is drawn by the span; the real select sits on top,
                transparent and at 16 px, like the tags of Hoy. */}
            <div className="relative h-11 w-14 shrink-0 has-[:focus-visible]:ring-1 has-[:focus-visible]:ring-accent has-[:focus-visible]:ring-inset">
              <span
                aria-hidden="true"
                className={`pointer-events-none flex h-full items-center justify-center text-sm tabular-nums ${
                  rating === null ? "text-muted-foreground" : "font-semibold"
                }`}
              >
                {rating ?? "—"}/10
              </span>
              <select
                value={rating ?? ""}
                aria-label={`Rating: ${name}`}
                onChange={(e) => handleRatingChange(e.target.value)}
                className="absolute inset-0 h-full w-full cursor-pointer appearance-none bg-transparent text-base opacity-0 outline-none"
              >
                <option value="" className={OPTION_CLASS}>
                  —
                </option>
                {RATINGS.map((n) => (
                  <option key={n} value={n} className={OPTION_CLASS}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              autoFocus={refocusDelete}
              aria-label={`Eliminar: ${name}`}
              title="Eliminar"
              onClick={() => {
                setDeleteError(null);
                setConfirming(true);
              }}
              className="flex h-11 w-11 shrink-0 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
            >
              <svg
                aria-hidden
                viewBox="0 0 24 24"
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              >
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
        </div>
      )}
      {isBlank && (
        <p id={blankId} role="alert" className="px-2 pb-2 pl-[52px] text-sm text-status-red">
          {BLANK_TITLE}
        </p>
      )}
      {saveError && (
        <div className="flex items-center gap-3 px-2 pl-[52px] text-sm">
          <p role="alert" className="py-2 text-status-red">
            {saveError.message}
          </p>
          {saveError.canRetry && (
            <button
              type="button"
              onClick={() => saver.flush()}
              className="min-h-11 underline underline-offset-4 hover:text-accent"
            >
              Reintentar
            </button>
          )}
        </div>
      )}
      {deleteError && (
        <p role="alert" className="px-2 pb-2 pl-[52px] text-sm text-status-red">
          {deleteError}
        </p>
      )}
    </li>
  );
}
