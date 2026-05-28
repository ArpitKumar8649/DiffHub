import { Router } from "express";
import { prisma } from "../db/client";
import { hashBlob, hashCommit } from "../lib/hash";
import {
  threeWayMerge,
  extractHunks,
  myersDiff,
  applyResolutions,
  generateDelta,
} from "../algorithms/myers";
import { buildMerkleTree, flattenTree, diffTrees } from "../algorithms/merkle";
import { findMergeBase, getFullCommitHistory } from "../db/queries";

export const mergeRouter = Router();

// Helper: get all file contents for a commit
async function getFilesAtCommit(commitSha: string): Promise<Record<string, string>> {
  const deltas = await prisma.delta.findMany({
    where: { commitSha },
  });
  const files: Record<string, string> = {};
  for (const delta of deltas) {
    const blob = await prisma.blob.findUnique({ where: { sha: delta.blobSha } });
    if (blob) files[delta.filePath] = blob.content;
  }
  return files;
}

// POST /api/merge/preview
// Returns merge analysis without creating a commit
// Used to show the user what will happen before they confirm
mergeRouter.post("/preview", async (req, res) => {
  try {
    const { sourceBranchId, targetBranchId } = req.body;

    if (!sourceBranchId || !targetBranchId) {
      return res.status(400).json({
        error: "sourceBranchId and targetBranchId are required",
      });
    }

    const [sourceBranch, targetBranch] = await Promise.all([
      prisma.branch.findUnique({ where: { id: sourceBranchId } }),
      prisma.branch.findUnique({ where: { id: targetBranchId } }),
    ]);

    if (!sourceBranch || !targetBranch) {
      return res.status(404).json({ error: "Branch not found" });
    }

    // Step 1: Find common ancestor
    const mergeBaseSha = await findMergeBase(targetBranch.headSha, sourceBranch.headSha);

    if (!mergeBaseSha) {
      return res.status(400).json({
        error: "No common ancestor found — branches have unrelated histories",
      });
    }

    // Fast-forward check: if source is already in target's history,
    // no merge needed — target is already up to date
    const targetHistory = await getFullCommitHistory(targetBranch.headSha);
    const targetShas = new Set(targetHistory.map((c) => c.sha));
    if (targetShas.has(sourceBranch.headSha)) {
      return res.json({
        status: "up_to_date",
        message: "Target branch already contains all commits from source",
      });
    }

    // Fast-forward possible: if target HEAD is the merge base,
    // we can simply advance the pointer without a merge commit
    if (mergeBaseSha === targetBranch.headSha) {
      return res.json({
        status: "fast_forward",
        mergeBaseSha,
        sourceSha: sourceBranch.headSha,
      });
    }

    // Step 2: Get file contents at all three points
    const [baseFiles, oursFiles, theirsFiles] = await Promise.all([
      getFilesAtCommit(mergeBaseSha),
      getFilesAtCommit(targetBranch.headSha),
      getFilesAtCommit(sourceBranch.headSha),
    ]);

    // Step 3: Run three-way merge per file
    const allFilePaths = new Set([...Object.keys(oursFiles), ...Object.keys(theirsFiles)]);

    const fileResults: Record<
      string,
      {
        status: "clean" | "conflict" | "added" | "deleted";
        content?: string;
        conflicts?: Array<{
          baseStart: number;
          baseEnd: number;
          oursLines: string[];
          theirsLines: string[];
          baseLines: string[];
        }>;
      }
    > = {};

    let overallStatus: "clean" | "conflict" = "clean";

    for (const filePath of allFilePaths) {
      const baseContent = baseFiles[filePath] ?? "";
      const oursContent = oursFiles[filePath] ?? "";
      const theirsContent = theirsFiles[filePath] ?? "";

      // File added by one branch only
      if (!baseContent && oursContent && !theirsContent) {
        fileResults[filePath] = { status: "added", content: oursContent };
        continue;
      }
      if (!baseContent && !oursContent && theirsContent) {
        fileResults[filePath] = { status: "added", content: theirsContent };
        continue;
      }

      // File deleted by one branch
      if (baseContent && !theirsContent && oursContent === baseContent) {
        fileResults[filePath] = { status: "deleted" };
        continue;
      }

      const result = threeWayMerge(
        baseContent ? baseContent.split("\n") : [],
        oursContent ? oursContent.split("\n") : [],
        theirsContent ? theirsContent.split("\n") : [],
      );

      if (result.status === "conflict") overallStatus = "conflict";

      fileResults[filePath] = {
        status: result.status,
        content: result.status === "clean" ? result.lines.join("\n") : undefined,
        conflicts: result.status === "conflict" ? result.conflicts : undefined,
      };
    }

    res.json({
      status: overallStatus,
      mergeBaseSha,
      sourceBranchName: sourceBranch.name,
      targetBranchName: targetBranch.name,
      sourceSha: sourceBranch.headSha,
      targetSha: targetBranch.headSha,
      files: fileResults,
    });
  } catch (error) {
    console.error("Merge preview error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/merge/commit
// Creates the actual merge commit after resolution
// Accepts resolved file contents for all files
mergeRouter.post("/commit", async (req, res) => {
  try {
    const {
      sourceBranchId,
      targetBranchId,
      mergeBaseSha,
      resolvedFiles, // Record<filePath, resolvedContent>
      message,
    } = req.body;

    if (!sourceBranchId || !targetBranchId || !resolvedFiles) {
      return res.status(400).json({
        error: "sourceBranchId, targetBranchId, and resolvedFiles are required",
      });
    }

    const [sourceBranch, targetBranch] = await Promise.all([
      prisma.branch.findUnique({ where: { id: sourceBranchId } }),
      prisma.branch.findUnique({ where: { id: targetBranchId } }),
    ]);

    if (!sourceBranch || !targetBranch) {
      return res.status(404).json({ error: "Branch not found" });
    }

    const ts = new Date().toISOString();

    // Build Merkle tree for the resolved file snapshot
    const newTree = buildMerkleTree(resolvedFiles);
    const treeSha = newTree.sha;

    // Store all new blobs
    for (const blob of flattenTree(newTree)) {
      await prisma.blob.upsert({
        where: { sha: blob.sha },
        update: {},
        create: {
          sha: blob.sha,
          content: blob.content,
          repoId: targetBranch.repoId,
        },
      });
    }

    // Get base files for delta computation
    const baseFiles = mergeBaseSha ? await getFilesAtCommit(mergeBaseSha) : {};

    // Generate deltas from base to resolved
    const deltaCreates = await Promise.all(
      Object.entries(resolvedFiles as Record<string, string>).map(async ([filePath, content]) => {
        const baseContent = baseFiles[filePath] ?? "";
        const blobSha = hashBlob(content);
        const baseBlobSha = baseContent ? hashBlob(baseContent) : null;
        const operations = baseContent ? generateDelta(baseContent, content) : [];
        return {
          filePath,
          baseBlobSha,
          blobSha,
          operations: JSON.stringify(operations), // Must stringify for SQLite
          changeType: baseContent ? "modified" : "added",
        };
      }),
    );

    // Build tree node records
    const treeNodeCreates = flattenTree(newTree).map((blob) => ({
      nodeType: "blob",
      path: blob.path,
      sha: blob.sha,
      parentPath: blob.path.includes("/")
        ? blob.path.substring(0, blob.path.lastIndexOf("/"))
        : "/",
    }));
    treeNodeCreates.push({
      nodeType: "tree",
      path: "/",
      sha: treeSha,
      parentPath: null as unknown as string, // Prisma accepts null here for string? but types might complain
    });

    // Merge commit SHA — deterministic from both parent SHAs
    const mergeMessage = message || `Merge '${sourceBranch.name}' into '${targetBranch.name}'`;

    const commitSha = hashCommit(
      treeSha,
      `${targetBranch.headSha}+${sourceBranch.headSha}`,
      mergeMessage,
      "you",
      ts,
    );

    // Create merge commit with TWO parent SHAs — this is what makes it a DAG node
    const commit = await prisma.commit.create({
      data: {
        sha: commitSha,
        message: mergeMessage,
        author: "you",
        timestamp: ts,
        parentShas: JSON.stringify([targetBranch.headSha, sourceBranch.headSha]), // Must stringify for SQLite
        treeSha,
        branchId: targetBranch.id,
        deltas: { create: deltaCreates },
        treeNodes: {
          create: treeNodeCreates.map((node) => ({
            ...node,
            parentPath: node.parentPath === null ? null : node.parentPath,
          })),
        },
      },
      include: { deltas: true },
    });

    // Advance target branch HEAD to the merge commit
    await prisma.branch.update({
      where: { id: targetBranchId },
      data: { headSha: commitSha },
    });

    res.status(201).json({
      commit,
      mergedInto: targetBranch.name,
      message: mergeMessage,
    });
  } catch (error) {
    console.error("Merge commit error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/merge/fast-forward
// Advances target branch HEAD to source HEAD without a merge commit
mergeRouter.post("/fast-forward", async (req, res) => {
  try {
    const { targetBranchId, toSha } = req.body;

    if (!targetBranchId || !toSha) {
      return res.status(400).json({ error: "targetBranchId and toSha required" });
    }

    const branch = await prisma.branch.update({
      where: { id: targetBranchId },
      data: { headSha: toSha },
    });

    res.json(branch);
  } catch (error) {
    res.status(500).json({ error: "Internal server error" });
  }
});
