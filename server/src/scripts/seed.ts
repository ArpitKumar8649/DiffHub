import { prisma } from "../db/client";
import { hashBlob, hashCommit } from "../lib/hash";
import { generateDelta } from "../algorithms/myers";

const v1 = `function greet(name) {\n  console.log("Hello " + name);\n}\n\ngreet("world");`;
const v2 = `function greet(name) {\n  // Add a friendly emoji\n  console.log(\`Hello, \${name}! 👋\`);\n}\n\ngreet("world");`;
const v3 = `function greet(name = "friend") {\n  // Add a friendly emoji\n  console.log(\`Hello, \${name}! 👋\`);\n}\n\ngreet("world");\ngreet();`;
const v4 = `interface GreetOptions {\n  excited?: boolean;\n}\n\nfunction greet(name: string = "friend", opts: GreetOptions = {}) {\n  const punct = opts.excited ? "!!" : "!";\n  console.log(\`Hello, \${name}\${punct} 👋\`);\n}\n\ngreet("world", { excited: true });\ngreet();`;

async function seed() {
  console.log("Clearing existing data...");
  await prisma.delta.deleteMany();
  await prisma.commit.deleteMany();
  await prisma.branch.deleteMany();
  await prisma.blob.deleteMany();
  await prisma.repo.deleteMany();

  const repo = await prisma.repo.create({ data: { name: "diffhub-demo" } });
  console.log(`Created repo: ${repo.id}`);

  for (const content of [v1, v2, v3, v4]) {
    const sha = hashBlob(content);
    await prisma.blob.upsert({
      where: { sha },
      update: {},
      create: { sha, content, repoId: repo.id },
    });
  }

  const branch = await prisma.branch.create({
    data: { repoId: repo.id, name: "main", headSha: "pending" },
  });

  const history = [
    { old: null, new: v1, message: "chore: initial greet function" },
    { old: v1, new: v2, message: "feat: add emoji greeting" },
    { old: v2, new: v3, message: "feat: default name parameter" },
    { old: v3, new: v4, message: "refactor: convert to TypeScript" },
  ];

  let parentSha: string | null = null;
  let lastSha = "";

  for (const entry of history) {
    const ts = new Date().toISOString();
    const blobSha = hashBlob(entry.new);
    const commitSha = hashCommit(blobSha, parentSha, entry.message, "you", ts);
    const operations = entry.old ? generateDelta(entry.old, entry.new) : [];

    // Alignment: Serialize operations array to JSON string for SQLite
    const serializedOperations = JSON.stringify(operations);
    // Alignment: Serialize parentShas array to JSON string for SQLite
    const serializedParentShas = JSON.stringify(parentSha ? [parentSha] : []);

    await prisma.commit.create({
      data: {
        sha: commitSha,
        message: entry.message,
        author: "you",
        timestamp: ts,
        parentShas: serializedParentShas,
        treeSha: blobSha,
        branchId: branch.id,
        deltas: {
          create: {
            filePath: "main.ts",
            baseBlobSha: entry.old ? hashBlob(entry.old) : null,
            blobSha,
            operations: serializedOperations,
          },
        },
      },
    });

    console.log(`Created commit: ${commitSha} — ${entry.message}`);
    parentSha = commitSha;
    lastSha = commitSha;
  }

  await prisma.branch.update({
    where: { id: branch.id },
    data: { headSha: lastSha },
  });

  console.log(`\nSeed complete. Branch HEAD: ${lastSha}`);
  console.log(`\nRun this to verify:\ncurl http://localhost:3001/api/repos/diffhub-demo`);
}

seed()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
