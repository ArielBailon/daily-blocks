import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is not set");
}

// pg closes idle connections after 10 s by default, and opening a new one to
// the database costs roughly half a second. Keeping them for 5 minutes lets a
// warm instance answer the next visit at once. allowExitOnIdle lets a script
// that imports this client exit without waiting for that timeout.
const IDLE_TIMEOUT_MS = 5 * 60 * 1000;

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
  idleTimeoutMillis: IDLE_TIMEOUT_MS,
  allowExitOnIdle: true,
});

export const prisma =
  globalForPrisma.prisma ?? new PrismaClient({ adapter });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
