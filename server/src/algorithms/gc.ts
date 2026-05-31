import { prisma } from "../db/client";

export interface ReachabilityResult {
  reachableCommitShas: Set<string>;
  reachableBlobShas: Set<string>;
  reachableTreeNodeCommitShas: Set<string>;
  totalReachableCommits: number;
  totalReachableBlobs: number;
}

export interface GCStats {
  dryRun: boolean;
  reachableCommits: number;
  reachableBlobs: number;
  unreachableCommits: number;
  unreachableBlobs: number;
  unreachableTreeNodes: number;
  unreachableDeltas: number;
  bytesReclaimed: number;
  deletedCommits: number;
  deletedBlobs: number;
  deletedDeltas: number;
  deletedTreeNodes: number;
}

// Step 1: Collect all branch HEAD SHAs across every repo
// These are the roots of our BFS traversal
async function collectRoots(): Promise<string[]> {
  const branches = await prisma.branch.findMany({
    select: { headSha: true },
  });
  return branches
    .map((b: { headSha: string | null }) => b.headSha)
    .filter((val: string | null): val is string => val !== null);
}

// Step 2: BFS from all roots simultaneously
// Visits every commit reachable from any branch HEAD
// Following parentShas edges backwards through the DAG
async function bfsCommits(roots: string[]): Promise<Set<string>> {
  const visited = new Set<string>();
  const queue = [...roots];

  // Mark all roots as visited immediately to handle cycles
  // (cycles shouldn't exist in a DAG but defensive programming)
  for (const root of roots) visited.add(root);

  while (queue.length > 0) {
    // Process in batches of 50 to avoid N+1 queries
    const batch = queue.splice(0, 50);

    const commits = await prisma.commit.findMany({
      where: { sha: { in: batch } },
      select: { sha: true, parentShas: true },
    });

    for (const commit of commits) {
      let parsedParentShas: string[] = [];
      try {
        parsedParentShas = Array.isArray(commit.parentShas) ? commit.parentShas : commit.parentShas;
      } catch (e) {
        // Fallback to empty array if parsing fails (SQLite stringified JSON issue)
      }

      for (const parentSha of parsedParentShas) {
        if (!visited.has(parentSha)) {
          visited.add(parentSha);
          queue.push(parentSha);
        }
      }
    }
  }

  return visited;
}

// Step 3: Collect all blob SHAs referenced by reachable commits
// A blob is reachable if any reachable commit's delta references it
async function collectReachableBlobs(reachableCommitShas: Set<string>): Promise<Set<string>> {
  const reachableBlobShas = new Set<string>();
  const commitShaArray = Array.from(reachableCommitShas);

  // Process in batches to handle large repos
  for (let i = 0; i < commitShaArray.length; i += 100) {
    const batch = commitShaArray.slice(i, i + 100);
    const deltas = await prisma.delta.findMany({
      where: { commitSha: { in: batch } },
      select: { blobSha: true, baseBlobSha: true },
    });

    for (const delta of deltas) {
      reachableBlobShas.add(delta.blobSha);
      if (delta.baseBlobSha) reachableBlobShas.add(delta.baseBlobSha);
    }
  }

  return reachableBlobShas;
}

// Main reachability computation — runs BFS and collects all reachable objects
export async function computeReachability(): Promise<ReachabilityResult> {
  const roots = await collectRoots();

  if (roots.length === 0) {
    return {
      reachableCommitShas: new Set<string>(),
      reachableBlobShas: new Set<string>(),
      reachableTreeNodeCommitShas: new Set<string>(),
      totalReachableCommits: 0,
      totalReachableBlobs: 0,
    };
  }

  const reachableCommitShas = await bfsCommits(roots);
  const reachableBlobShas = await collectReachableBlobs(reachableCommitShas);

  return {
    reachableCommitShas,
    reachableBlobShas,
    reachableTreeNodeCommitShas: reachableCommitShas,
    totalReachableCommits: reachableCommitShas.size,
    totalReachableBlobs: reachableBlobShas.size,
  };
}

// Compute storage bytes that would be reclaimed by deleting unreachable blobs
// Fetches actual content length from DB rather than estimating
export async function computeBytesReclaimable(unreachableBlobShas: Set<string>): Promise<number> {
  if (unreachableBlobShas.size === 0) return 0;

  const blobs = await prisma.blob.findMany({
    where: { sha: { in: Array.from(unreachableBlobShas) } },
    select: { content: true },
  });

  return blobs.reduce(
    (total: number, blob: { content: string }) => total + Buffer.byteLength(blob.content, "utf8"),
    0,
  );
}
