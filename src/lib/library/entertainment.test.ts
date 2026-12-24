import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@/generated/prisma/client";
import { deleteEntertainment, updateEntertainment } from "./entertainment";

const db = vi.hoisted(() => ({ update: vi.fn(), delete: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { entertainment: db } }));

const missing = () =>
  new Prisma.PrismaClientKnownRequestError("Record not found", {
    code: "P2025",
    clientVersion: "test",
  });

const dark = {
  id: 1,
  title: "Dark",
  type: "SERIES",
  watched: true,
  rating: 10,
  opinion: "",
};

beforeEach(() => {
  db.update.mockReset();
  db.delete.mockReset();
});

describe("updateEntertainment", () => {
  it("changes only the given fields", async () => {
    db.update.mockResolvedValue(dark);
    expect(await updateEntertainment(1, { watched: true })).toEqual(dark);
    expect(db.update).toHaveBeenCalledWith({ where: { id: 1 }, data: { watched: true } });
  });

  it("gives null for a row that no longer exists, and lets other errors through", async () => {
    db.update.mockRejectedValueOnce(missing());
    expect(await updateEntertainment(1, { watched: true })).toBeNull();
    db.update.mockRejectedValueOnce(new Error("offline"));
    await expect(updateEntertainment(1, { watched: true })).rejects.toThrow("offline");
  });
});

describe("deleteEntertainment", () => {
  it("says whether there was a row, and lets other errors through", async () => {
    db.delete.mockResolvedValueOnce(dark);
    expect(await deleteEntertainment(1)).toBe(true);
    db.delete.mockRejectedValueOnce(missing());
    expect(await deleteEntertainment(1)).toBe(false);
    db.delete.mockRejectedValueOnce(new Error("offline"));
    await expect(deleteEntertainment(1)).rejects.toThrow("offline");
  });
});
