"use client";

import { useState } from "react";
import type { Book } from "@/lib/library/books";
import { CELL_FIELD, CheckCell, RatingCell } from "./cells";
import { DeleteButton, ListRow, TitleField, titleError, useListRow } from "./ListRow";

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
  const row = useListRow<Omit<Book, "id">>({
    url: `/api/library/books/${book.id}`,
    field: "title",
    initialText: book.title,
    textError: titleError,
    saveFailed: "Error al guardar el libro",
    deleteFailed: "Error al eliminar el libro",
    onDeleted,
  });
  const { saver, name } = row;
  const [author, setAuthor] = useState(book.author);
  const [rating, setRating] = useState(book.rating);

  return (
    <ListRow row={row}>
      {/* Two 44 px lines on the phone, one from `sm`. */}
      <div className="flex flex-col sm:flex-row">
        <div className="flex min-w-0 sm:flex-3">
          <CheckCell
            label={`Leído: ${name}`}
            checked={book.read}
            onChange={(read) => {
              onReadChange(read);
              saver.save({ read });
            }}
          />
          <TitleField row={row} />
        </div>
        <div className="flex min-w-0 pl-11 sm:flex-2 sm:pl-0">
          <input
            type="text"
            maxLength={200}
            value={author}
            placeholder="Autor"
            aria-label={`Autor: ${name}`}
            onChange={(e) => {
              setAuthor(e.target.value);
              saver.queue({ author: e.target.value });
            }}
            onBlur={row.flush}
            className={`${CELL_FIELD} text-muted-foreground`}
          />
          <RatingCell
            label={`Rating: ${name}`}
            rating={rating}
            onChange={(next) => {
              setRating(next);
              saver.save({ rating: next });
            }}
          />
          <DeleteButton row={row} />
        </div>
      </div>
    </ListRow>
  );
}
