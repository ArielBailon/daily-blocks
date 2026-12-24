"use client";

import { useState } from "react";
import type { Entertainment } from "@/lib/library/entertainment";
import {
  ENTERTAINMENT_TYPES,
  ENTERTAINMENT_TYPE_LABELS,
  type EntertainmentType,
} from "@/lib/library/entertainment-types";
import { CELL_AREA, CheckCell, RatingCell, SelectCell } from "./cells";
import { DeleteButton, ListRow, TitleField, titleError, useListRow } from "./ListRow";

export const TYPE_OPTIONS = ENTERTAINMENT_TYPES.map((value) => ({
  value,
  label: ENTERTAINMENT_TYPE_LABELS[value],
}));

export function EntertainmentRow({
  item,
  onWatchedChange,
  onDeleted,
}: {
  // The list owns `watched`, for its count; the other fields are only its first values.
  item: Entertainment;
  onWatchedChange: (watched: boolean) => void;
  onDeleted: () => void;
}) {
  const row = useListRow<Omit<Entertainment, "id">>({
    url: `/api/library/entertainment/${item.id}`,
    field: "title",
    initialText: item.title,
    textError: titleError,
    saveFailed: "Error al guardar el título",
    deleteFailed: "Error al eliminar el título",
    onDeleted,
  });
  const { saver, name } = row;
  const [type, setType] = useState(item.type);
  const [rating, setRating] = useState(item.rating);
  const [opinion, setOpinion] = useState(item.opinion);

  return (
    <ListRow row={row}>
      {/* On the phone: watched and title / type, rating and delete / opinion.
          One line from `md`, in the order of the markup. */}
      <div className="grid grid-cols-[44px_minmax(0,1fr)_56px_44px] md:grid-cols-[44px_minmax(0,3fr)_88px_minmax(0,4fr)_56px_44px]">
        <CheckCell
          label={`Vista: ${name}`}
          checked={item.watched}
          onChange={(watched) => {
            onWatchedChange(watched);
            saver.save({ watched });
          }}
        />
        <div className="col-span-3 flex min-w-0 md:col-span-1">
          <TitleField row={row} />
        </div>
        <SelectCell
          aria-label={`Tipo: ${name}`}
          value={type}
          onChange={(e) => {
            const next = e.target.value as EntertainmentType;
            setType(next);
            saver.save({ type: next });
          }}
          text={ENTERTAINMENT_TYPE_LABELS[type]}
          textClass="px-2 text-muted-foreground"
          options={TYPE_OPTIONS}
          className="col-start-2 row-start-2 md:col-start-3 md:row-start-1"
        />
        <div className="col-span-3 col-start-2 row-start-3 flex min-w-0 md:col-span-1 md:col-start-4 md:row-start-1">
          <textarea
            rows={1}
            maxLength={2000}
            value={opinion}
            placeholder="Opinión"
            aria-label={`Opinión: ${name}`}
            onChange={(e) => {
              setOpinion(e.target.value);
              saver.queue({ opinion: e.target.value });
            }}
            onBlur={row.flush}
            className={CELL_AREA}
          />
        </div>
        <div className="col-start-3 row-start-2 md:col-start-5 md:row-start-1">
          <RatingCell
            label={`Rating: ${name}`}
            rating={rating}
            onChange={(next) => {
              setRating(next);
              saver.save({ rating: next });
            }}
          />
        </div>
        <div className="col-start-4 row-start-2 md:col-start-6 md:row-start-1">
          <DeleteButton row={row} />
        </div>
      </div>
    </ListRow>
  );
}
