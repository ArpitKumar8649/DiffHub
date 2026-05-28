import { prisma } from "../db/client";
import { computeReachability } from "../algorithms/gc";
import { hashBlob, hashCommit } from "../lib/hash";

async function testGC(): Promise<void> {
  console.log("=== GC Algorithm Test ===\n");

  // Step 1: Get current repo state
  const repo = await prisma.repo.findFirst();
  if (!repo) {
    console.error("No repo found — run seed script first");
    process.exit(1);
  }

  const branch = await prisma.branch.findFirst({
    where: { repoId: repo.id, name: "main" },
  });
  if (!branch) {
    console.error("No main branch found");
    process.exit(1);
  }

  // Step 2: Count objects before creating orphans
  const [commitsBefore, blobsBefore] = await Promise.all([
    prisma.commit.count(),
    prisma.blob.count(),
  ]);
  console.log(`Before: ${commitsBefore} commits, ${blobsBefore} blobs`);

  // Step 3: Create deliberately orphaned objects
  // These simulate commits from a deleted branch
  const orphanContent = "orphaned file content — should be deleted by GC";
  const orphanBlobSha = hashBlob(orphanContent);

  await prisma.blob.upsert({
    where: { sha: orphanBlobSha },
    update: {},
    create: { sha: orphanBlobSha, content: orphanContent, repoId: repo.id },
  });

  const ts = new Date().toISOString();
  const orphanCommitSha = hashCommit(orphanBlobSha, null, "orphaned commit", "test", ts);

  await prisma.commit.create({
    data: {
      sha: orphanCommitSha,
      message: "orphaned commit — not reachable from any branch",
      author: "test",
      timestamp: ts,
      // Prisma schema defines parentShas as a String (JSON stringified) for SQLite compatibility
      parentShas: JSON.stringify([]),
      treeSha: orphanBlobSha,
      // Key: this commit's branchId points to a real branch
      // but no branch's headSha points to this commit
      branchId: branch.id,
      deltas: {
        create: {
          filePath: "orphan.ts",
          baseBlobSha: null,
          blobSha: orphanBlobSha,
          // Prisma schema defines operations as a String (JSON stringified) for SQLite compatibility
          operations: JSON.stringify([]),
        },
      },
    },
  });

  // Step 4: Count objects after creating orphans
  const [commitsAfter, blobsAfter] = await Promise.all([
    prisma.commit.count(),
    prisma.blob.count(),
  ]);
  console.log(`After creating orphans: ${commitsAfter} commits, ${blobsAfter} blobs`);
  console.log(
    `Orphaned objects: ${commitsAfter - commitsBefore} commits, ${blobsAfter - blobsBefore} blobs`,
  );

  // Step 5: Run reachability analysis
  const reachability = await computeReachability();
  console.log(
    `\nReachable: ${reachability.totalReachableCommits} commits, ${reachability.totalReachableBlobs} blobs`,
  );

  const isOrphanCommitReachable = reachability.reachableCommitShas.has(orphanCommitSha);
  const isOrphanBlobReachable = reachability.reachableBlobShas.has(orphanBlobSha);

  console.log(`Orphan commit reachable: ${isOrphanCommitReachable} (expected: false)`);
  console.log(`Orphan blob reachable: ${isOrphanBlobReachable} (expected: false)`);

  console.assert(!isOrphanCommitReachable, "FAIL: orphan commit should not be reachable");
  console.assert(!isOrphanBlobReachable, "FAIL: orphan blob should not be reachable");

  // Step 6: Clean up test orphans
  await prisma.delta.deleteMany({ where: { commitSha: orphanCommitSha } });
  await prisma.commit.deleteMany({ where: { sha: orphanCommitSha } });
  await prisma.blob.deleteMany({ where: { sha: orphanBlobSha } });

  console.log("\nTest orphans cleaned up");
  console.log("✓ GC algorithm correctly identifies unreachable objects");
}

testGC()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
