import { Prisma } from "@/generated/prisma/client";

// Prisma's error for an update or delete of a row that no longer exists.
export const isMissingRow = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025";
