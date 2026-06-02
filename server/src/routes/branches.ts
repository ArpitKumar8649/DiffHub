import { Router } from "express";
import { prisma } from "../db/client";

export const branchesRouter = Router();

branchesRouter.get("/", async (req, res) => {
  try {
    const { repoId } = req.query;
    if (!repoId || typeof repoId !== "string") {
      return res.status(400).json({ error: "repoId query param required" });
    }
    const branches = await prisma.branch.findMany({
      where: { repoId },
      orderBy: { name: "asc" },
    });
    res.json(branches);
  } catch (error) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/branches/:id — single branch details
branchesRouter.get("/:id", async (req, res) => {
  try {
    const branch = await prisma.branch.findUnique({
      where: { id: req.params.id },
    });
    if (!branch) return res.status(404).json({ error: "Branch not found" });
    res.json(branch);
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

    // Parse stringified delta operations
    for (const delta of headCommit.deltas) {
      if (delta.operations && typeof delta.operations === "string") {
        try {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (delta as any).operations = JSON.parse(delta.operations);
        } catch (e) {
          // Fallback if already parsed or invalid
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (delta as any).operations = [];
        }
      }
    }

    // Load full working directory contents for this commit
    const nodes = await prisma.treeNodeRecord.findMany({
      where: { commitSha: headCommit.sha },
    });

    const files: Record<string, string> = {};
    for (const node of nodes) {
      if (node.nodeType === "blob") {
        const blob = await prisma.blob.findUnique({ where: { sha: node.sha } });
        if (blob) {
          files[node.path] = blob.content;
        }
      }
    }

    // Parse parentShas stringified array back to real array
    if (headCommit.parentShas && typeof headCommit.parentShas === "string") {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (headCommit as any).parentShas = headCommit.parentShas;
      } catch (e) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (headCommit as any).parentShas = [];
      }
    }

    res.json({
      branch,
      headCommit,
      files,
    });
  } catch (error) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/branches — create a new branch from a commit SHA
branchesRouter.post("/", async (req, res) => {
  try {
    const { name, fromSha, repoId } = req.body;

    if (!name || !fromSha || !repoId) {
      return res.status(400).json({
        error: "name, fromSha, and repoId are required",
      });
    }

    // Validate the source commit exists
    const sourceCommit = await prisma.commit.findUnique({
      where: { sha: fromSha },
    });
    if (!sourceCommit) {
      return res.status(404).json({ error: "Source commit not found" });
    }

    // Validate branch name is unique within the repo
    const existing = await prisma.branch.findUnique({
      where: { repoId_name: { repoId, name } },
    });
    if (existing) {
      return res.status(409).json({ error: `Branch '${name}' already exists` });
    }

    const branch = await prisma.branch.create({
      data: { name, headSha: fromSha, repoId },
    });

    res.status(201).json(branch);
  } catch (error) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/branches/:id/switch — update HEAD to a specific commit SHA
// Used after committing on a branch to advance HEAD
// Also used to "reset" a branch to a historical commit
branchesRouter.post("/:id/switch", async (req, res) => {
  try {
    const { sha } = req.body;
    if (!sha) return res.status(400).json({ error: "sha is required" });

    const commit = await prisma.commit.findUnique({ where: { sha } });
    if (!commit) return res.status(404).json({ error: "Commit not found" });

    const branch = await prisma.branch.update({
      where: { id: req.params.id },
      data: { headSha: sha },
    });

    res.json(branch);
  } catch (error) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// DELETE /api/branches/:id — delete a branch (not the commits)
branchesRouter.delete("/:id", async (req, res) => {
  try {
    const branch = await prisma.branch.findUnique({
      where: { id: req.params.id },
      include: { repo: { include: { branches: true } } },
    });
    if (!branch) return res.status(404).json({ error: "Branch not found" });

    // Prevent deleting the last branch
    if (branch.repo.branches.length <= 1) {
      return res.status(400).json({ error: "Cannot delete the only branch" });
    }

    // Prevent deleting main
    if (branch.name === "main") {
      return res.status(400).json({ error: "Cannot delete the main branch" });
    }

    await prisma.branch.delete({ where: { id: req.params.id } });
    res.json({ deleted: true });
  } catch (error) {
    res.status(500).json({ error: "Internal server error" });
  }
});
