"use client";

import { useState } from "react";
import { linkError } from "@/lib/library/link";
import {
  RESOURCE_TYPES,
  RESOURCE_TYPE_LABELS,
  type ResourceType,
} from "@/lib/library/resource-types";
import type { Resource } from "@/lib/library/resources";
import { CELL_FIELD, SelectCell } from "./cells";
import { DeleteButton, ListRow, useListRow } from "./ListRow";

export const TYPE_OPTIONS = RESOURCE_TYPES.map((value) => ({
  value,
  label: RESOURCE_TYPE_LABELS[value],
}));

export function ResourceRow({
  resource,
  onDeleted,
}: {
  // Only the first values: the row owns them from then on.
  resource: Resource;
  onDeleted: () => void;
}) {
  const row = useListRow<Omit<Resource, "id">>({
    url: `/api/library/resources/${resource.id}`,
    field: "link",
    initialText: resource.link,
    textError: linkError,
    saveFailed: "Error al guardar el link",
    deleteFailed: "Error al eliminar el link",
    onDeleted,
  });
  const { saver, name } = row;
  const [type, setType] = useState(resource.type);

  return (
    <ListRow row={row}>
      {/* Two 44 px lines on the phone, one from `sm`. */}
      <div className="flex flex-col sm:flex-row">
        <div className="flex min-w-0 sm:flex-1">
          {/* No destination while the link on screen is wrong. */}
          <a
            href={row.error ? undefined : name}
            target="_blank"
            rel="noopener noreferrer"
            role="link"
            aria-disabled={row.error !== null}
            aria-label={`Abrir: ${name} (pestaña nueva)`}
            title="Abrir"
            className="flex h-11 w-11 shrink-0 items-center justify-center text-muted-foreground transition-colors hover:text-foreground aria-disabled:opacity-50"
          >
            <svg
              aria-hidden
              viewBox="0 0 24 24"
              className="h-[18px] w-[18px]"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M14 5h5v5M19 5l-8 8M11 6H6a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1v-5" />
            </svg>
          </a>
          {/* No maxLength: it would cut a pasted link without a word. */}
          <input
            type="url"
            value={row.text}
            placeholder="Link"
            aria-label={`Link: ${name}`}
            aria-invalid={row.error !== null}
            aria-describedby={row.error ? row.errorId : undefined}
            onChange={(e) => row.changeText(e.target.value)}
            onBlur={row.flush}
            className={CELL_FIELD}
          />
        </div>
        <div className="flex min-w-0 pl-11 sm:w-40 sm:shrink-0 sm:pl-0">
          <SelectCell
            aria-label={`Tipo: ${name}`}
            value={type}
            onChange={(e) => {
              const next = e.target.value as ResourceType;
              setType(next);
              saver.save({ type: next });
            }}
            text={RESOURCE_TYPE_LABELS[type]}
            textClass="px-2 text-muted-foreground"
            options={TYPE_OPTIONS}
            className="min-w-0 flex-1"
          />
          <DeleteButton row={row} />
        </div>
      </div>
    </ListRow>
  );
}
