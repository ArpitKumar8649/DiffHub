import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

// In production on Cloud Run:
// - Each container instance gets its own PrismaClient
// - Connection limit is set low to avoid exhausting the database pool
// - Note: Our current sandbox uses SQLite, so connection pooling is less complex,
//   but this structure prepares the application for a distributed environment.
//
// In development:
// - Singleton prevents multiple clients during hot reload
const createPrismaClient = () =>
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
    datasources: {
      db: {
        url: process.env.DATABASE_URL || "file:./dev.db",
      },
    },
  });

export const prisma =
  process.env.NODE_ENV === "production"
    ? createPrismaClient()
    : (globalForPrisma.prisma ?? (globalForPrisma.prisma = createPrismaClient()));
