import { execSync } from "child_process";
import { PrismaClient } from "@prisma/client";

async function migrateProd(): Promise<void> {
  console.log("Running production database migrations...");

  // Mask password
  const safeDbUrl = process.env.DATABASE_URL?.replace(/:.*@/, ":***@") || "PostgreSQL (Aiven)";
  console.log(`DATABASE_URL: ${safeDbUrl}`);

  try {
    // Run Prisma migrations — deploys any pending migrations
    // Uses 'migrate deploy' not 'migrate dev' — never generates new migrations in prod
    execSync("npx prisma migrate deploy", {
      stdio: "inherit",
      env: process.env,
    });
    console.log("Migrations complete ✓");

    // Verify connectivity after sync
    const prisma = new PrismaClient();
    await prisma.$queryRaw`SELECT 1`;
    await prisma.$disconnect();
    console.log("Database connectivity verified ✓");
  } catch (error) {
    console.error("Migration failed:", error);
    process.exit(1);
  }
}

migrateProd();
