import { Router } from "express";
import { prisma } from "../db/client";
import { hashBlob, hashCommit } from "../lib/hash";
import { generateDelta } from "../algorithms/myers";
import { getFullCommitHistory } from "../db/queries";

export const commitsRouter = Router();

commitsRouter.post("/", async (req, res) => {
  try {
    const { content, message, author, parentSha, branchId, filePath } = req.body;

    if (!content || !message || !branchId) {
      return res.status(400).json({
        error: "content, message, and branchId are required",
      });
    }

    const fp = filePath || "main.ts";
    const ts = new Date().toISOString();

    // Step 1: Retrieve branch to get repoId
    const branch = await prisma.branch.findUnique({ where: { id: branchId } });
    if (!branch) return res.status(404).json({ error: "Branch not found" });

    // Step 2: Store blob using SHA as primary key
    // If two commits have identical file content, only one Blob row is ever stored
    const blobSha = hashBlob(content);
    await prisma.blob.upsert({
      where: { sha: blobSha },
      update: {},
      create: { sha: blobSha, content, repoId: branch.repoId },
    });

    // Step 3: Compute Myers delta against parent content
    let baseBlobSha: string | null = null;
    let operations: ReturnType<typeof generateDelta> = [];

    if (parentSha) {
      const parentDelta = await prisma.delta.findFirst({
        where: { commitSha: parentSha, filePath: fp },
      });
      if (parentDelta) {
        const parentBlob = await prisma.blob.findUnique({
          where: { sha: parentDelta.blobSha },
        });
        if (parentBlob) {
          baseBlobSha = parentBlob.sha;
          operations = generateDelta(parentBlob.content, content);
        }
      }
    }

    // Step 4: Generate deterministic commit SHA
    const commitSha = hashCommit(blobSha, parentSha || null, message, author || "you", ts);

    // Alignment: Serialize operations array to JSON string for SQLite
    const serializedOperations = JSON.stringify(operations);
    // Alignment: Serialize parentShas array to JSON string for SQLite
    const serializedParentShas = JSON.stringify(parentSha ? [parentSha] : []);

    // Step 5: Write commit and delta atomically, then advance HEAD
    const commit = await prisma.commit.create({
      data: {
        sha: commitSha,
        message,
        author: author || "you",
        timestamp: ts,
        parentShas: serializedParentShas,
        treeSha: blobSha,
        branchId,
        deltas: {
          create: {
            filePath: fp,
            baseBlobSha,
            blobSha,
            operations: serializedOperations,
          },
        },
      },
      include: { deltas: true },
    });

    await prisma.branch.update({
      where: { id: branchId },
      data: { headSha: commitSha },
    });

    // Deserialize for the response payload
    const parsedCommit = {
      ...commit,
      parentShas: JSON.parse(commit.parentShas),
      deltas: commit.deltas.map((d) => ({
        ...d,
        operations: JSON.parse(d.operations),
      })),
    };

    res.status(201).json(parsedCommit);
  } catch (error) {
    console.error("Commit creation error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

commitsRouter.get("/", async (req, res) => {
  try {
    const { branchId } = req.query;
    if (!branchId || typeof branchId !== "string") {
      return res.status(400).json({ error: "branchId query param required" });
    }
    const commits = await prisma.commit.findMany({
      where: { branchId },
      orderBy: { timestamp: "desc" },
      include: { deltas: true },
    });

    // Deserialize JSON strings to arrays for frontend
    const parsedCommits = commits.map((c) => ({
      ...c,
      parentShas: JSON.parse(c.parentShas),
      deltas: c.deltas.map((d) => ({
        ...d,
        operations: JSON.parse(d.operations),
      })),
    }));

    res.json(parsedCommits);
  } catch (error) {
    res.status(500).json({ error: "Internal server error" });
  }
});

commitsRouter.get("/:sha", async (req, res) => {
  try {
    const commit = await prisma.commit.findUnique({
      where: { sha: req.params.sha },
      include: { deltas: true },
    });
    if (!commit) return res.status(404).json({ error: "Commit not found" });

    // Resolve blob content for both sides of the diff viewer
    const deltasWithContent = await Promise.all(
      commit.deltas.map(async (delta) => {
        const [newBlob, oldBlob] = await Promise.all([
          prisma.blob.findUnique({ where: { sha: delta.blobSha } }),
          delta.baseBlobSha
            ? prisma.blob.findUnique({ where: { sha: delta.baseBlobSha } })
            : Promise.resolve(null),
        ]);
        return {
          ...delta,
          operations: JSON.parse(delta.operations), // Deserialize for frontend
          oldContent: oldBlob?.content ?? "",
          newContent: newBlob?.content ?? "",
        };
      }),
    );

    res.json({
      ...commit,
      parentShas: JSON.parse(commit.parentShas),
      deltas: deltasWithContent,
    });
  } catch (error) {
    res.status(500).json({ error: "Internal server error" });
  }
});

commitsRouter.get("/:sha/history", async (req, res) => {
  try {
    const history = await getFullCommitHistory(req.params.sha);
    // Deserialize parentShas for the history payload
    const parsedHistory = history.map((h) => ({
      ...h,
      parentShas: JSON.parse(h.parentShas),
    }));
    res.json(parsedHistory);
  } catch (error) {
    res.status(500).json({ error: "Internal server error" });
  }
});
