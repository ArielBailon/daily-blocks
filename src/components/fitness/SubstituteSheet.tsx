"use client";

import { useEffect, useRef } from "react";
import { SECONDARY_BUTTON } from "@/components/layout/sections";

export type SubstituteOption = { id: number; label: string };

// Busy machine (34a): pick the exercise that replaces a slot. Same <dialog>
// pattern as AddExerciseSheet.
export function SubstituteSheet({
  title,
  options,
  busy,
  error,
  onPick,
  onClose,
}: {
  title: string | null; // null = closed
  options: SubstituteOption[];
  busy: boolean;
  error: string | null;
  onPick: (exerciseId: number) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const open = title !== null;

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialog.current) onClose();
      }}
      aria-label={title ?? "Sustituir ejercicio"}
      className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[85dvh] w-full max-w-none overflow-hidden rounded-t-2xl border border-muted bg-surface p-0 text-foreground backdrop:bg-black/60 lg:inset-y-0 lg:left-auto lg:right-0 lg:max-h-none lg:w-96 lg:rounded-none lg:rounded-l-2xl"
    >
      <div className="flex max-h-[85dvh] flex-col lg:h-dvh lg:max-h-none">
        <div className="flex items-center gap-2 border-b border-muted p-4">
          <h2 className="min-w-0 flex-1 truncate font-semibold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className={SECONDARY_BUTTON}
          >
            Cerrar
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          {error && (
            <p role="alert" className="mb-3 text-sm text-status-red">
              {error}
            </p>
          )}
          {options.length === 0 ? (
            <p className="text-muted-foreground">No hay sustitutos disponibles.</p>
          ) : (
            <ul className="border-y border-muted">
              {options.map((o) => (
                <li className="border-b border-muted last:border-b-0" key={o.id}>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onPick(o.id)}
                    className="min-h-11 w-full px-1 py-2 text-left text-[15px] transition-colors hover:bg-foreground/5 disabled:opacity-50"
                  >
                    {o.label}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </dialog>
  );
}
