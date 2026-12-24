"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { SECONDARY_BUTTON } from "@/components/layout/sections";
import type { Book } from "@/lib/library/books";
import { BLANK_TITLE, BookRow, CELL_FIELD } from "./BookRow";

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function BookList({ initialBooks }: { initialBooks: Book[] }) {
  const [books, setBooks] = useState(initialBooks);
  const listRef = useRef<HTMLElement>(null);
  const readCount = books.filter((b) => b.read).length;

  return (
    <>
      <ScreenHeader
        title="Libros"
        status={`${count(books.length, "libro", "libros")} · ${count(readCount, "leído", "leídos")}`}
      />
      <div className="border-t border-muted">
        {/* Takes the focus when the row that had it is deleted. */}
        <section ref={listRef} tabIndex={-1} aria-label="Lista de libros" className="outline-none">
          {books.length === 0 ? (
            <p className="border-b border-muted py-3 text-[15px] text-muted-foreground">
              Todavía no hay libros. Añade el primero.
            </p>
          ) : (
            <ul>
              {books.map((book) => (
                <BookRow
                  key={book.id}
                  book={book}
                  onReadChange={(read) =>
                    setBooks((prev) => prev.map((b) => (b.id === book.id ? { ...b, read } : b)))
                  }
                  onDeleted={() => {
                    setBooks((prev) => prev.filter((b) => b.id !== book.id));
                    listRef.current?.focus({ preventScroll: true });
                  }}
                />
              ))}
            </ul>
          )}
        </section>
        <AddBook onAdded={(book) => setBooks((prev) => [...prev, book])} />
      </div>
    </>
  );
}

function AddBook({ onAdded }: { onAdded: (book: Book) => void }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [blank, setBlank] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (sending) return;
    setError(null);
    if (title.trim() === "") {
      setBlank(true);
      titleRef.current?.focus();
      return;
    }
    const failed = "Error al añadir el libro";
    setSending(true);
    try {
      const res = await fetch("/api/library/books", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title, author }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body) {
        setError(body?.error ?? failed);
        return;
      }
      onAdded(body);
      router.refresh();
      setTitle("");
      setAuthor("");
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
      aria-label="Añadir libro"
      className="border-b border-muted"
    >
      <div className="flex flex-col sm:flex-row sm:items-center">
        <div className="flex min-w-0 pl-11 sm:flex-3">
          <input
            ref={titleRef}
            type="text"
            maxLength={200}
            value={title}
            // Fixed while sending: a success empties the fields.
            readOnly={sending}
            placeholder="Título"
            aria-label="Título del libro nuevo"
            aria-required
            aria-invalid={blank}
            aria-describedby={blank ? "libro-nuevo-error" : undefined}
            onChange={(e) => {
              setTitle(e.target.value);
              setBlank(false);
            }}
            className={CELL_FIELD}
          />
        </div>
        <div className="flex min-w-0 items-center gap-2 py-1 pl-11 sm:flex-2 sm:pl-0">
          <input
            type="text"
            maxLength={200}
            value={author}
            readOnly={sending}
            placeholder="Autor"
            aria-label="Autor del libro nuevo"
            onChange={(e) => setAuthor(e.target.value)}
            className={CELL_FIELD}
          />
          <button type="submit" disabled={sending} className={`${SECONDARY_BUTTON} shrink-0`}>
            Añadir
          </button>
        </div>
      </div>
      {blank && (
        <p
          id="libro-nuevo-error"
          role="alert"
          className="px-2 pb-2 pl-[52px] text-sm text-status-red"
        >
          {BLANK_TITLE}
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
