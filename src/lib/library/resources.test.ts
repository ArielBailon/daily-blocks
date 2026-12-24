import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@/generated/prisma/client";
import { deleteResource, updateResource } from "./resources";

const db = vi.hoisted(() => ({ update: vi.fn(), delete: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { resource: db } }));

const missing = () =>
  new Prisma.PrismaClientKnownRequestError("Record not found", {
    code: "P2025",
    clientVersion: "test",
  });

const docs = { id: 1, link: "https://nextjs.org/docs", type: "GUIDE" };

beforeEach(() => {
  db.update.mockReset();
  db.delete.mockReset();
});

describe("updateResource", () => {
  it("changes only the given fields", async () => {
    db.update.mockResolvedValue(docs);
    expect(await updateResource(1, { type: "GUIDE" })).toEqual(docs);
    expect(db.update).toHaveBeenCalledWith({ where: { id: 1 }, data: { type: "GUIDE" } });
  });

  it("gives null for a row that no longer exists, and lets other errors through", async () => {
    db.update.mockRejectedValueOnce(missing());
    expect(await updateResource(1, { type: "GUIDE" })).toBeNull();
    db.update.mockRejectedValueOnce(new Error("offline"));
    await expect(updateResource(1, { type: "GUIDE" })).rejects.toThrow("offline");
  });
});

describe("deleteResource", () => {
  it("says whether there was a row, and lets other errors through", async () => {
    db.delete.mockResolvedValueOnce(docs);
    expect(await deleteResource(1)).toBe(true);
    db.delete.mockRejectedValueOnce(missing());
    expect(await deleteResource(1)).toBe(false);
    db.delete.mockRejectedValueOnce(new Error("offline"));
    await expect(deleteResource(1)).rejects.toThrow("offline");
  });
});
