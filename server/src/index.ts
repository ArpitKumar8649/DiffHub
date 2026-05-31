import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { commitsRouter } from "./routes/commits";
import { branchesRouter } from "./routes/branches";
import { reposRouter } from "./routes/repos";
import { mergeRouter } from "./routes/merge";
import { gcRouter } from "./routes/gc";
import { authRouter } from "./routes/auth";
import { prisma } from "./db/client";
import { optionalAuth, requireAuth } from "./middleware/auth";

dotenv.config();

const app = express();
const PORT = parseInt(process.env.PORT || "3001", 10);
const NODE_ENV = process.env.NODE_ENV || "development";

// ── CORS ──────────────────────────────────────────────────────────────────────
// In development: allow Vite dev server
// In production: allow only the Firebase Hosting domain
const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(",").map((o) => o.trim())
  : ["http://localhost:5173", "http://localhost:8080", "http://localhost:4173"];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (curl, Postman, Cloud Run health checks)
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) return callback(null, true);
      callback(new Error(`CORS: origin ${origin} not allowed`));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);

app.use(express.json({ limit: "10mb" }));

// ── Trust proxy (required for Cloud Run) ─────────────────────────────────────
// Cloud Run sits behind a Google load balancer
app.set("trust proxy", 1);

// ── Routes ────────────────────────────────────────────────────────────────────
// Apply optionalAuth globally so req.user is populated if token is present,
// but doesn't reject if not (useful for public repos or backward compatibility)
app.use(optionalAuth);

// Alternatively, to strictly require auth for mutations, we could apply `requireAuth`
// to specific router paths or endpoints. For this update, we inject `optionalAuth`.
app.use("/api/auth", authRouter);
app.use("/api/commits", commitsRouter);
app.use("/api/branches", branchesRouter);
app.use("/api/repos", reposRouter);
app.use("/api/merge", mergeRouter);
app.use("/api/gc", gcRouter);

// ── Health check ──────────────────────────────────────────────────────────────
// Cloud Run pings this endpoint to determine if the container is healthy
// Must respond within the startup probe timeout (default 240s)
app.get("/api/health", async (_, res) => {
  try {
    // Verify database connectivity on health check
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      status: "ok",
      environment: NODE_ENV,
      timestamp: new Date().toISOString(),
      database: "connected",
    });
  } catch (error) {
    // Return 503 so Cloud Run knows not to route traffic here
    res.status(503).json({
      status: "error",
      database: "disconnected",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// ── Root endpoint ─────────────────────────────────────────────────────────────
app.get("/", (_, res) => {
  res.json({ name: "DiffHub API", version: "1.0.0", status: "running" });
});

// ── Global error handler ──────────────────────────────────────────────────────
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("Unhandled error:", err.message);
  res.status(500).json({ error: "Internal server error" });
});

// ── Start ─────────────────────────────────────────────────────────────────────
async function start() {
  try {
    // Verify database connection before accepting traffic
    await prisma.$connect();
    console.log("Database connected ✓");

    app.listen(PORT, "0.0.0.0", () => {
      console.log(`DiffHub server running on port ${PORT} (${NODE_ENV})`);
    });
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
}

start();

// ── Graceful shutdown ─────────────────────────────────────────────────────────
// Cloud Run sends SIGTERM before terminating a container instance
// Give in-flight requests time to complete before disconnecting
process.on("SIGTERM", async () => {
  console.log("SIGTERM received — shutting down gracefully");
  await prisma.$disconnect();
  process.exit(0);
});

process.on("SIGINT", async () => {
  await prisma.$disconnect();
  process.exit(0);
});

export default app;
