import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@/generated/prisma/client";
import { deleteBook, updateBook } from "./books";

const db = vi.hoisted(() => ({ update: vi.fn(), delete: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { book: db } }));

const missing = () =>
  new Prisma.PrismaClientKnownRequestError("Record not found", {
    code: "P2025",
    clientVersion: "test",
  });

const book = { id: 1, title: "Deep Work", author: "", read: true, rating: 8 };

beforeEach(() => {
  db.update.mockReset();
  db.delete.mockReset();
});

describe("updateBook", () => {
  it("changes only the given fields", async () => {
    db.update.mockResolvedValue(book);
    expect(await updateBook(1, { read: true })).toEqual(book);
    expect(db.update).toHaveBeenCalledWith({ where: { id: 1 }, data: { read: true } });
  });

  it("gives null for a book that no longer exists, and lets other errors through", async () => {
    db.update.mockRejectedValueOnce(missing());
    expect(await updateBook(1, { read: true })).toBeNull();
    db.update.mockRejectedValueOnce(new Error("offline"));
    await expect(updateBook(1, { read: true })).rejects.toThrow("offline");
  });
});

describe("deleteBook", () => {
  it("says whether there was a book, and lets other errors through", async () => {
    db.delete.mockResolvedValueOnce(book);
    expect(await deleteBook(1)).toBe(true);
    db.delete.mockRejectedValueOnce(missing());
    expect(await deleteBook(1)).toBe(false);
    db.delete.mockRejectedValueOnce(new Error("offline"));
    await expect(deleteBook(1)).rejects.toThrow("offline");
  });
});
