import { Router } from "express";
import { prisma } from "../db/client";
import { hashCommit } from "../lib/hash";
import { generateDelta } from "../algorithms/myers";
import {
  buildMerkleTree,
  flattenTree,
  diffTrees,
  hashBlob,
  type TreeNode,
} from "../algorithms/merkle";
import { getFullCommitHistory } from "../db/queries";

export const commitsRouter = Router();

commitsRouter.post("/", async (req, res) => {
  try {
    const { files, message, author, parentSha, branchId } = req.body;

    // Support both single-file (legacy) and multi-file commits
    const fileMap: Record<string, string> =
      typeof files === "object" && !Array.isArray(files) ? files : { "main.ts": req.body.content };

    if (!fileMap || Object.keys(fileMap).length === 0 || !message || !branchId) {
      return res.status(400).json({ error: "files, message, and branchId are required" });
    }

    const ts = new Date().toISOString();
    const branch = await prisma.branch.findUnique({ where: { id: branchId } });
    if (!branch) return res.status(404).json({ error: "Branch not found" });

    // Step 1: Build Merkle Tree for this commit's file snapshot
    const newTree = buildMerkleTree(fileMap);
    const treeSha = newTree.sha;

    // Step 2: Store all blobs (content-addressed deduplication)
    const newBlobs = flattenTree(newTree);
    await Promise.all(
      newBlobs.map((blob) =>
        prisma.blob.upsert({
          where: { sha: blob.sha },
          update: {},
          create: { sha: blob.sha, content: blob.content, repoId: branch.repoId },
        }),
      ),
    );

    // Step 3: Retrieve parent tree for diffing
    let oldTree: TreeNode | null = null;
    if (parentSha) {
      const parentTreeNodes = await prisma.treeNodeRecord.findMany({
        where: { commitSha: parentSha },
      });
      if (parentTreeNodes.length > 0) {
        // Reconstruct parent tree from stored records for diffing
        // We only need the flat blob list for diffTrees, so build a minimal root
        const parentBlobs = parentTreeNodes
          .filter((n) => n.nodeType === "blob")
          .map((n) => ({ type: "blob" as const, path: n.path, sha: n.sha, content: "" }));
        oldTree = {
          type: "tree",
          path: "/",
          sha: parentTreeNodes.find((n) => n.parentPath === null)?.sha ?? "",
          children: parentBlobs,
        };
      }
    }

    // Step 4: Compute which files changed using Merkle tree diff
    const { added, modified, deleted } = diffTrees(oldTree, newTree);
    const changedFiles = [
      ...added.map((p) => ({ path: p, changeType: "added" })),
      ...modified.map((p) => ({ path: p, changeType: "modified" })),
      ...deleted.map((p) => ({ path: p, changeType: "deleted" })),
    ];

    // Step 5: Generate Myers delta for each changed file
    const deltaCreates = await Promise.all(
      changedFiles.map(async ({ path, changeType }) => {
        const newContent = fileMap[path] ?? "";
        const newBlobSha = newContent ? hashBlob(newContent) : null;

        let baseBlobSha: string | null = null;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        let operations: any[] = [];

        if (changeType !== "added" && parentSha) {
          const parentTreeNode = await prisma.treeNodeRecord.findFirst({
            where: { commitSha: parentSha, path: path, nodeType: "blob" },
          });
          if (parentTreeNode) {
            const parentBlob = await prisma.blob.findUnique({
              where: { sha: parentTreeNode.sha },
            });
            if (parentBlob && newContent) {
              baseBlobSha = parentBlob.sha;
              operations = generateDelta(parentBlob.content, newContent);
            }
          }
        }

        return {
          filePath: path,
          baseBlobSha,
          blobSha: newBlobSha ?? "",
          operations: operations,
          changeType,
        };
      }),
    );

    // Step 6: Generate deterministic commit SHA
    const commitSha = hashCommit(treeSha, parentSha || null, message, author || "you", ts);

    // Step 7: Store commit, deltas, and tree nodes atomically
    const allTreeNodes = flattenTree(newTree).map((blob) => ({
      nodeType: "blob",
      path: blob.path,
      sha: blob.sha,
      parentPath: blob.path.includes("/")
        ? blob.path.substring(0, blob.path.lastIndexOf("/"))
        : "/",
    }));

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    allTreeNodes.push({ nodeType: "tree", path: "/", sha: treeSha, parentPath: null as any });

    const serializedParentShas = parentSha ? [parentSha] : [];

    const commit = await prisma.commit.create({
      data: {
        sha: commitSha,
        message,
        author: author || "you",
        timestamp: ts,
        parentShas: serializedParentShas,
        treeSha,
        branchId,
        deltas: { create: deltaCreates },
        treeNodes: { create: allTreeNodes },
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
      parentShas: commit.parentShas,
      deltas: commit.deltas.map((d) => ({
        ...d,
        operations: d.operations,
      })),
    };

    res.status(201).json(parsedCommit);
  } catch (error) {
    console.error("Commit creation error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/commits — unchanged from Week 2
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
      parentShas: c.parentShas,
      deltas: c.deltas.map((d) => {
        let parsedOps = d.operations;
        if (typeof d.operations === "string") {
          try {
            parsedOps = JSON.parse(d.operations);
          } catch (e) {
            parsedOps = [];
          }
        }
        return {
          ...d,
          operations: parsedOps,
        };
      }),
    }));

    res.json(parsedCommits);
  } catch (error) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/commits/:sha — updated to include tree structure
commitsRouter.get("/:sha", async (req, res) => {
  try {
    const commit = await prisma.commit.findUnique({
      where: { sha: req.params.sha },
      include: { deltas: true, treeNodes: true },
    });
    if (!commit) return res.status(404).json({ error: "Commit not found" });

    const deltasWithContent = await Promise.all(
      commit.deltas.map(async (delta) => {
        let newBlob = await prisma.blob.findUnique({ where: { sha: delta.blobSha } });

        // Fallback for broken commits generated before the hash fix
        if (!newBlob) {
          const treeNode = await prisma.treeNodeRecord.findFirst({
            where: { commitSha: commit.sha, path: delta.filePath, nodeType: "blob" },
          });
          if (treeNode) {
            newBlob = await prisma.blob.findUnique({ where: { sha: treeNode.sha } });
          }
        }

        const oldBlob = delta.baseBlobSha
          ? await prisma.blob.findUnique({ where: { sha: delta.baseBlobSha } })
          : null;

        let parsedOps = delta.operations;
        if (typeof delta.operations === "string") {
          try {
            parsedOps = JSON.parse(delta.operations);
          } catch (e) {
            parsedOps = [];
          }
        }

        return {
          ...delta,
          operations: parsedOps,
          oldContent: oldBlob?.content ?? "",
          newContent: newBlob?.content ?? "",
        };
      }),
    );

    // Load full working directory contents for this commit
    const nodes = await prisma.treeNodeRecord.findMany({
      where: { commitSha: commit.sha },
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

    res.json({
      ...commit,
      parentShas: commit.parentShas,
      deltas: deltasWithContent,
      files,
    });
  } catch (error) {
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/commits/:sha/tree — returns file tree for a commit
commitsRouter.get("/:sha/tree", async (req, res) => {
  try {
    const treeNodes = await prisma.treeNodeRecord.findMany({
      where: { commitSha: req.params.sha },
    });
    if (treeNodes.length === 0) {
      return res.status(404).json({ error: "Tree not found for this commit" });
    }
    res.json(treeNodes);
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
      parentShas: h.parentShas,
    }));
    res.json(parsedHistory);
  } catch (error) {
    res.status(500).json({ error: "Internal server error" });
  }
});
