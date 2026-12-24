import { BookList } from "@/components/biblioteca/BookList";
import { ScreenTransition } from "@/components/layout/ScreenTransition";
import { listBooks } from "@/lib/library/books";

export const dynamic = "force-dynamic";

export default async function BibliotecaPage() {
  const books = await listBooks();

  return (
    <ScreenTransition>
      <main className="flex flex-1 flex-col px-4 py-8 sm:px-6">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
          <BookList initialBooks={books} />
        </div>
      </main>
    </ScreenTransition>
  );
}
