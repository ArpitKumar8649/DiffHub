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

// Fetch all commits across all branches for a repo
// Returns the structure D3.js needs to render the DAG
// Each commit includes which branches point to it (for lane coloring)
export async function getDAGForRepo(repoId: string): Promise<{
  commits: Array<{
    sha: string;
    message: string;
    author: string;
    timestamp: Date;
    parentShas: string[];
    branchId: string;
    branchName: string;
  }>;
  branches: Array<{
    id: string;
    name: string;
    headSha: string;
  }>;
}> {
  const branches = await prisma.branch.findMany({
    where: { repoId },
    orderBy: { name: "asc" },
  });

  // Collect all unique commits reachable from any branch HEAD
  // using BFS to avoid duplicates on shared ancestry
  const visited = new Set<string>();
  const allCommits: Array<{
    sha: string;
    message: string;
    author: string;
    timestamp: Date;
    parentShas: string[];
    branchId: string;
    branchName: string;
  }> = [];

  for (const branch of branches) {
    const history = await getFullCommitHistory(branch.headSha);
    for (const commit of history) {
      if (!visited.has(commit.sha)) {
        visited.add(commit.sha);

        // Parse parentShas from string to array due to SQLite limitations
        let parsedParentShas: string[] = [];
        try {
          // Commit returns from $queryRaw where parentShas typed as string[],
          // but at runtime with SQLite it's string.
          parsedParentShas = JSON.parse(commit.parentShas as unknown as string);
        } catch (e) {
          // ignore parsing error, fallback to empty array
        }

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const commitData = commit as any;
        allCommits.push({
          sha: commitData.sha,
          message: commitData.message,
          author: commitData.author,
          timestamp: commitData.timestamp,
          parentShas: parsedParentShas,
          branchId: branch.id,
          branchName: branch.name,
        });
      }
    }
  }

  // Sort by timestamp descending for consistent rendering
  allCommits.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  return { commits: allCommits, branches };
}

// Fetch multiple commits by SHA in one query
// Used by CommitGraph to resolve parent nodes
export async function getCommitsByShas(shas: string[]) {
  return prisma.commit.findMany({
    where: { sha: { in: shas } },
    include: { deltas: true },
  });
}
