import { Router } from "express";
import { prisma } from "../db/client";
import { computeReachability, computeBytesReclaimable, type GCStats } from "../algorithms/gc";

export const gcRouter = Router();

// POST /api/gc
// Body: { dryRun?: boolean, repoId?: string }
// dryRun=true: returns stats without deleting anything
// dryRun=false (default): performs deletion and returns stats
gcRouter.post("/", async (req, res) => {
  try {
    const dryRun = req.body.dryRun === true;

    console.log(`GC started — mode: ${dryRun ? "dry-run" : "live"}`);
    const startTime = Date.now();

    // Step 1: Compute reachability via BFS
    const reachability = await computeReachability();

    // Step 2: Find all existing commit and blob SHAs in the database
    const [allCommits, allBlobs] = await Promise.all([
      prisma.commit.findMany({ select: { sha: true } }),
      prisma.blob.findMany({ select: { sha: true } }),
    ]);

    const allCommitShas = new Set<string>(allCommits.map((c: { sha: string }) => c.sha));
    const allBlobShas = new Set<string>(allBlobs.map((b: { sha: string }) => b.sha));

    // Step 3: Compute unreachable sets (complement of reachable)
    const unreachableCommitShas = new Set<string>(
      Array.from(allCommitShas).filter((sha: string) => !reachability.reachableCommitShas.has(sha)),
    );

    const unreachableBlobShas = new Set<string>(
      Array.from(allBlobShas).filter((sha: string) => !reachability.reachableBlobShas.has(sha)),
    );

    // Step 4: Count unreachable deltas and tree nodes
    const [unreachableDeltas, unreachableTreeNodes] = await Promise.all([
      prisma.delta.count({
        where: {
          commitSha: { in: Array.from(unreachableCommitShas) },
        },
      }),
      prisma.treeNodeRecord.count({
        where: {
          commitSha: { in: Array.from(unreachableCommitShas) },
        },
      }),
    ]);

    // Step 5: Compute bytes reclaimable from unreachable blobs
    const bytesReclaimed = await computeBytesReclaimable(unreachableBlobShas);

    const stats: GCStats = {
      dryRun,
      reachableCommits: reachability.totalReachableCommits,
      reachableBlobs: reachability.totalReachableBlobs,
      unreachableCommits: unreachableCommitShas.size,
      unreachableBlobs: unreachableBlobShas.size,
      unreachableTreeNodes,
      unreachableDeltas,
      bytesReclaimed,
      // Will be updated below if not dry run
      deletedCommits: 0,
      deletedBlobs: 0,
      deletedDeltas: 0,
      deletedTreeNodes: 0,
    };

    if (dryRun) {
      console.log(`GC dry-run complete in ${Date.now() - startTime}ms`, stats);
      return res.json({
        ...stats,
        message: `Dry run complete. Would reclaim ${formatBytes(bytesReclaimed)} from ${unreachableCommitShas.size} orphaned commits and ${unreachableBlobShas.size} orphaned blobs.`,
      });
    }

    // Step 6: Execute deletions in correct dependency order
    // Must delete child records before parent records (FK constraints)
    if (unreachableCommitShas.size > 0) {
      const unreachableArray = Array.from(unreachableCommitShas);

      // Delete tree nodes first
      const { count: treeNodeCount } = await prisma.treeNodeRecord.deleteMany({
        where: { commitSha: { in: unreachableArray } },
      });

      // Delete deltas
      const { count: deltaCount } = await prisma.delta.deleteMany({
        where: { commitSha: { in: unreachableArray } },
      });

      // Delete commits
      const { count: commitCount } = await prisma.commit.deleteMany({
        where: { sha: { in: unreachableArray } },
      });

      stats.deletedCommits = commitCount;
      stats.deletedDeltas = deltaCount;
      stats.deletedTreeNodes = treeNodeCount;
    }

    // Delete orphaned blobs after commits are gone
    if (unreachableBlobShas.size > 0) {
      const { count: blobCount } = await prisma.blob.deleteMany({
        where: { sha: { in: Array.from(unreachableBlobShas) } },
      });
      stats.deletedBlobs = blobCount;
    }

    const elapsed = Date.now() - startTime;
    console.log(`GC complete in ${elapsed}ms`, stats);

    res.json({
      ...stats,
      elapsedMs: elapsed,
      message: `GC complete. Reclaimed ${formatBytes(bytesReclaimed)} from ${stats.deletedCommits} orphaned commits and ${stats.deletedBlobs} orphaned blobs.`,
    });
  } catch (error) {
    console.error("GC error:", error);
    res.status(500).json({ error: "Garbage collection failed" });
  }
});

// GET /api/gc/status — returns reachability stats without deleting
gcRouter.get("/status", async (req, res) => {
  try {
    const reachability = await computeReachability();

    const [totalCommits, totalBlobs] = await Promise.all([
      prisma.commit.count(),
      prisma.blob.count(),
    ]);

    const orphanedCommits = totalCommits - reachability.totalReachableCommits;
    const orphanedBlobs = totalBlobs - reachability.totalReachableBlobs;

    const unreachableBlobShas = new Set<string>(
      (await prisma.blob.findMany({ select: { sha: true } }))
        .map((b: { sha: string }) => b.sha)
        .filter((sha: string) => !reachability.reachableBlobShas.has(sha)),
    );

    const bytesReclaimable = await computeBytesReclaimable(unreachableBlobShas);

    res.json({
      totalCommits,
      totalBlobs,
      reachableCommits: reachability.totalReachableCommits,
      reachableBlobs: reachability.totalReachableBlobs,
      orphanedCommits,
      orphanedBlobs,
      bytesReclaimable,
      bytesReclaimableFormatted: formatBytes(bytesReclaimable),
      healthy: orphanedCommits === 0 && orphanedBlobs === 0,
    });
  } catch (error) {
    res.status(500).json({ error: "Internal server error" });
  }
});

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}
