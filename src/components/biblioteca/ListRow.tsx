"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useState, type ReactNode } from "react";
import { SECONDARY_BUTTON } from "@/components/layout/sections";
import { createRowSaver, type SaveError } from "@/lib/library/row-saver";
import { CELL_FIELD } from "./cells";

export const BLANK_TITLE = "El título no puede estar vacío";
export const titleError = (text: string) => (text.trim() === "" ? BLANK_TITLE : null);

async function saveRow(url: string, fields: object, failed: string): Promise<SaveError | null> {
  try {
    const res = await fetch(url, {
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

// What every row of a Biblioteca list does: save its edits, keep its main text
// (the title or the link) from being sent while it is wrong, and delete itself
// after a confirmation.
export function useListRow<T extends object>({
  url,
  field,
  initialText,
  textError,
  saveFailed,
  deleteFailed,
  onDeleted,
}: {
  url: string;
  // The field that holds the main text.
  field: keyof T;
  initialText: string;
  // Why a main text cannot be saved, or null when it can.
  textError: (text: string) => string | null;
  saveFailed: string;
  deleteFailed: string;
  onDeleted: () => void;
}) {
  const router = useRouter();
  const errorId = useId();
  const [text, setText] = useState(initialText);
  const [saveError, setSaveError] = useState<SaveError | null>(null);
  const [saver] = useState(() =>
    createRowSaver<T>(async (fields) => {
      const error = await saveRow(url, fields, saveFailed);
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

  const error = textError(text);

  function changeText(value: string) {
    setText(value);
    if (textError(value)) saver.drop(field);
    else saver.queue({ [field]: value } as Partial<T>);
  }

  function askDelete() {
    setDeleteError(null);
    setConfirming(true);
  }

  function closeConfirm() {
    setConfirming(false);
    setRefocusDelete(true);
  }

  async function remove() {
    setDeleting(true);
    let error: string | null = null;
    try {
      const res = await fetch(url, { method: "DELETE" });
      if (!res.ok && res.status !== 404) {
        error = (await res.json().catch(() => null))?.error ?? deleteFailed;
      }
    } catch {
      error = deleteFailed;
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

  return {
    saver,
    flush: () => void saver.flush(),
    text,
    changeText,
    // How the labels call this row.
    name: error ? initialText : text.trim(),
    error,
    errorId,
    saveError,
    confirming,
    refocusDelete,
    deleting,
    deleteError,
    askDelete,
    closeConfirm,
    remove,
  };
}

type Row = Omit<ReturnType<typeof useListRow>, "saver">;

export function ListRow({ row, children }: { row: Row; children: ReactNode }) {
  return (
    <li className="border-b border-muted">
      {row.confirming ? (
        <div className="flex flex-col gap-2 px-2 py-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="min-w-0 text-sm break-words">¿Eliminar «{row.name}»?</p>
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              disabled={row.deleting}
              onClick={row.remove}
              className="min-h-11 rounded-md bg-status-red px-4 text-sm font-semibold text-accent-foreground disabled:opacity-50"
            >
              Sí, eliminar
            </button>
            <button
              type="button"
              autoFocus
              disabled={row.deleting}
              onClick={row.closeConfirm}
              className={SECONDARY_BUTTON}
            >
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        children
      )}
      {row.error && (
        <p id={row.errorId} role="alert" className="px-2 pb-2 pl-[52px] text-sm text-status-red">
          {row.error}
        </p>
      )}
      {row.saveError && (
        <div className="flex items-center gap-3 px-2 pl-[52px] text-sm">
          <p role="alert" className="py-2 text-status-red">
            {row.saveError.message}
          </p>
          {row.saveError.canRetry && (
            <button
              type="button"
              onClick={row.flush}
              className="min-h-11 underline underline-offset-4 hover:text-accent"
            >
              Reintentar
            </button>
          )}
        </div>
      )}
      {row.deleteError && (
        <p role="alert" className="px-2 pb-2 pl-[52px] text-sm text-status-red">
          {row.deleteError}
        </p>
      )}
    </li>
  );
}

export function TitleField({ row }: { row: Row }) {
  return (
    <input
      type="text"
      maxLength={200}
      value={row.text}
      placeholder="Título"
      aria-label={`Título: ${row.name}`}
      aria-invalid={row.error !== null}
      aria-describedby={row.error ? row.errorId : undefined}
      onChange={(e) => row.changeText(e.target.value)}
      onBlur={row.flush}
      className={CELL_FIELD}
    />
  );
}

export function DeleteButton({ row }: { row: Row }) {
  return (
    <button
      type="button"
      autoFocus={row.refocusDelete}
      aria-label={`Eliminar: ${row.name}`}
      title="Eliminar"
      onClick={row.askDelete}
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
  );
}
