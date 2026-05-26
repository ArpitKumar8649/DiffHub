import { prisma } from "./client";

export async function getOrCreateRepo(name: string) {
  return prisma.repo.upsert({
    where: { name },
    update: {},
    create: { name },
  });
}

export async function getBranchByName(repoId: string, name: string) {
  return prisma.branch.findUnique({
    where: { repoId_name: { repoId, name } },
  });
}

export async function getCommitHistory(branchId: string) {
  return prisma.commit.findMany({
    where: { branchId },
    orderBy: { timestamp: "desc" },
    include: { deltas: true },
  });
}

// NOTE: This implementation relies on SQLite's JSON capabilities since we aligned the schema to use String
// instead of String[] for parentShas to support the sandbox environment.
// For PostgreSQL, this would use the `c.sha = ANY(ch."parentShas")` syntax as originally designed.
export async function getFullCommitHistory(startSha: string) {
  // We use Prisma's recursive CTE (Common Table Expression) equivalent approach via raw query.
  // We have to extract the parentShas string (which is a JSON array string)
  return prisma.$queryRaw<
    Array<{
      sha: string;
      message: string;
      author: string;
      timestamp: Date;
      parentShas: string;
      depth: number;
    }>
  >`
    WITH RECURSIVE commit_history AS (
      SELECT sha, message, author, timestamp, "parentShas", 0 AS depth
      FROM "Commit"
      WHERE sha = ${startSha}

      UNION ALL

      SELECT c.sha, c.message, c.author, c.timestamp, c."parentShas", ch.depth + 1
      FROM "Commit" c
      INNER JOIN commit_history ch ON json_extract(c."parentShas", '$') LIKE '%' || ch.sha || '%'
    )
    SELECT * FROM commit_history ORDER BY depth ASC
  `;
}

export async function findMergeBase(shaA: string, shaB: string): Promise<string | null> {
  const [historyA, historyB] = await Promise.all([
    getFullCommitHistory(shaA),
    getFullCommitHistory(shaB),
  ]);
  const ancestorsOfA = new Set(historyA.map((c) => c.sha));
  for (const commit of historyB) {
    if (ancestorsOfA.has(commit.sha)) return commit.sha;
  }
  return null;
}
