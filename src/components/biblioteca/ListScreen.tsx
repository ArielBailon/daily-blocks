import type { ReactNode, Ref } from "react";
import { ScreenHeader } from "@/components/layout/ScreenHeader";

export const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function ListScreen({
  title,
  status,
  label,
  emptyText,
  listRef,
  rows,
  addRow,
}: {
  title: string;
  status: string;
  label: string;
  emptyText: string;
  // Takes the focus when the row that had it is deleted.
  listRef: Ref<HTMLElement>;
  rows: ReactNode[];
  addRow: ReactNode;
}) {
  return (
    <>
      <ScreenHeader title={title} status={status} />
      <div className="border-t border-muted">
        <section ref={listRef} tabIndex={-1} aria-label={label} className="outline-none">
          {rows.length === 0 ? (
            <p className="border-b border-muted py-3 text-[15px] text-muted-foreground">
              {emptyText}
            </p>
          ) : (
            <ul>{rows}</ul>
          )}
        </section>
        {addRow}
      </div>
    </>
  );
}
