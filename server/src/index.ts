import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { commitsRouter } from "./routes/commits";
import { branchesRouter } from "./routes/branches";
import { reposRouter } from "./routes/repos";
import { mergeRouter } from "./routes/merge";
import { gcRouter } from "./routes/gc";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({ origin: "http://localhost:5173" }));
app.use(express.json({ limit: "10mb" }));

app.use("/api/commits", commitsRouter);
app.use("/api/branches", branchesRouter);
app.use("/api/repos", reposRouter);
app.use("/api/merge", mergeRouter);
app.use("/api/gc", gcRouter);

app.get("/api/health", (_, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`DiffHub server running on port ${PORT}`);
});

export default app;
