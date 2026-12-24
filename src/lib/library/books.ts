import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import type { CreateBookInput, UpdateBookInput } from "@/lib/validation/library";

export type Book = {
  id: number;
  title: string;
  author: string;
  read: boolean;
  rating: number | null;
};

// Oldest first: a new book lands at the end, next to the row that adds it.
export function listBooks(): Promise<Book[]> {
  return prisma.book.findMany({ orderBy: { id: "asc" } });
}

export function createBook(input: CreateBookInput): Promise<Book> {
  return prisma.book.create({ data: input });
}

const isMissingRow = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025";

// Null when the book no longer exists.
export async function updateBook(id: number, input: UpdateBookInput): Promise<Book | null> {
  try {
    return await prisma.book.update({ where: { id }, data: input });
  } catch (error) {
    if (isMissingRow(error)) return null;
    throw error;
  }
}

// False when the book no longer exists.
export async function deleteBook(id: number): Promise<boolean> {
  try {
    await prisma.book.delete({ where: { id } });
    return true;
  } catch (error) {
    if (isMissingRow(error)) return false;
    throw error;
  }
}
