import { Router } from "express";
import { prisma } from "../db/client";

export const branchesRouter = Router();

branchesRouter.get("/", async (req, res) => {
  try {
    const { repoId } = req.query;
    if (!repoId || typeof repoId !== "string") {
      return res.status(400).json({ error: "repoId query param required" });
    }
    const branches = await prisma.branch.findMany({ where: { repoId } });
    res.json(branches);
  } catch (error) {
    res.status(500).json({ error: "Internal server error" });
  }
});

branchesRouter.get("/:id/head", async (req, res) => {
  try {
    const branch = await prisma.branch.findUnique({
      where: { id: req.params.id },
    });
    if (!branch) return res.status(404).json({ error: "Branch not found" });

    const headCommit = await prisma.commit.findUnique({
      where: { sha: branch.headSha },
      include: { deltas: true },
    });
    if (!headCommit) return res.status(404).json({ error: "HEAD commit not found" });

    const delta = headCommit.deltas[0];
    const blob = delta ? await prisma.blob.findUnique({ where: { sha: delta.blobSha } }) : null;

    // For compatibility with the frontend alignment we'll do in Phase 5:
    // parse the stringified JSON operations back into an array before sending
    if (delta && delta.operations && typeof delta.operations === "string") {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (delta as any).operations = JSON.parse(delta.operations);
    }

    // Parse parentShas stringified array back to real array
    if (headCommit.parentShas && typeof headCommit.parentShas === "string") {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (headCommit as any).parentShas = JSON.parse(headCommit.parentShas);
      } catch (e) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (headCommit as any).parentShas = [];
      }
    }

    res.json({
      branch,
      headCommit,
      content: blob?.content ?? "",
    });
  } catch (error) {
    res.status(500).json({ error: "Internal server error" });
  }
});
