import { prisma } from "../db/client";
import { hashBlob, hashCommit } from "../lib/hash";
import { generateDelta } from "../algorithms/myers";
import { buildMerkleTree, flattenTree, diffTrees } from "../algorithms/merkle";

const initialFiles = {
  "src/main.ts": `function greet(name) {\n  console.log("Hello " + name);\n}\n\ngreet("world");`,
  "src/utils.ts": `export function uppercase(s: string): string {\n  return s.toUpperCase();\n}`,
  "README.md": `# DiffHub Demo\n\nA version control engine built from scratch.`,
};

const secondFiles = {
  "src/main.ts": `function greet(name = "friend") {\n  console.log(\`Hello, \${name}! 👋\`);\n}\n\ngreet("world");\ngreet();`,
  "src/utils.ts": `export function uppercase(s: string): string {\n  return s.toUpperCase();\n}\n\nexport function lowercase(s: string): string {\n  return s.toLowerCase();\n}`,
  "README.md": `# DiffHub Demo\n\nA version control engine built from scratch.`,
  "src/types.ts": `export interface GreetOptions {\n  excited?: boolean;\n}`,
};

const thirdFiles = {
  ...secondFiles,
  "src/main.ts": `import type { GreetOptions } from './types';\n\nfunction greet(name: string = "friend", opts: GreetOptions = {}) {\n  const punct = opts.excited ? "!!" : "!";\n  console.log(\`Hello, \${name}\${punct} 👋\`);\n}\n\ngreet("world", { excited: true });\ngreet();`,
};

async function seed() {
  console.log("Clearing existing data...");
  await prisma.treeNodeRecord.deleteMany();
  await prisma.delta.deleteMany();
  await prisma.commit.deleteMany();
  await prisma.branch.deleteMany();
  await prisma.blob.deleteMany();
  await prisma.repo.deleteMany();

  const repo = await prisma.repo.create({ data: { name: "diffhub-demo" } });
  const branch = await prisma.branch.create({
    data: { repoId: repo.id, name: "main", headSha: "pending" },
  });

  const history = [
    { files: initialFiles, message: "chore: initial project structure", prev: null },
    { files: secondFiles, message: "feat: add utils and types", prev: initialFiles },
    { files: thirdFiles, message: "refactor: convert main to TypeScript", prev: secondFiles },
  ];

  let parentSha: string | null = null;
  let lastSha = "";

  for (const entry of history) {
    const ts = new Date().toISOString();
    const newTree = buildMerkleTree(entry.files);
    const oldTree = entry.prev ? buildMerkleTree(entry.prev) : null;
    const treeSha = newTree.sha;

    // Store blobs
    for (const blob of flattenTree(newTree)) {
      await prisma.blob.upsert({
        where: { sha: blob.sha },
        update: {},
        create: { sha: blob.sha, content: blob.content, repoId: repo.id },
      });
    }

    const { added, modified } = diffTrees(oldTree, newTree);
    const changedPaths = [...added, ...modified];

    const deltaCreates = changedPaths.map((path) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const newContent = (entry.files as any)[path];
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const oldContent = entry.prev ? ((entry.prev as any)[path] ?? "") : "";
      const operations = oldContent ? generateDelta(oldContent, newContent) : [];
      return {
        filePath: path,
        baseBlobSha: oldContent ? hashBlob(oldContent) : null,
        blobSha: hashBlob(newContent),
        operations: JSON.stringify(operations), // Stringify for SQLite
        changeType: added.includes(path) ? "added" : "modified",
      };
    });

    const treeNodeCreates = flattenTree(newTree).map((blob) => ({
      nodeType: "blob",
      path: blob.path,
      sha: blob.sha,
      parentPath: blob.path.includes("/")
        ? blob.path.substring(0, blob.path.lastIndexOf("/"))
        : "/",
    }));
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    treeNodeCreates.push({ nodeType: "tree", path: "/", sha: treeSha, parentPath: null as any });

    const commitSha = hashCommit(treeSha, parentSha, entry.message, "you", ts);
    const serializedParentShas = JSON.stringify(parentSha ? [parentSha] : []); // Stringify for SQLite

    await prisma.commit.create({
      data: {
        sha: commitSha,
        message: entry.message,
        author: "you",
        timestamp: ts,
        parentShas: serializedParentShas,
        treeSha,
        branchId: branch.id,
        deltas: { create: deltaCreates },
        treeNodes: { create: treeNodeCreates },
      },
    });

    console.log(`Created: ${commitSha.slice(0, 7)} — ${entry.message}`);
    parentSha = commitSha;
    lastSha = commitSha;
  }

  await prisma.branch.update({ where: { id: branch.id }, data: { headSha: lastSha } });
  console.log(`\nSeed complete. HEAD: ${lastSha}`);
}

seed()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
