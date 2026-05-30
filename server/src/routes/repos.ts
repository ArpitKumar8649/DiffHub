import { Router } from "express";
import { prisma } from "../db/client";
import { getDAGForRepo } from "../db/queries";
import { AuthRequest } from "../middleware/auth";
import { buildMerkleTree, flattenTree, hashBlob } from "../algorithms/merkle";
import { generateDelta } from "../algorithms/myers";
import { createHash } from "crypto";

export const reposRouter = Router();

reposRouter.post("/", async (req, res) => {
  try {
    const { name } = req.body;
    if (!name) return res.status(400).json({ error: "name is required" });

    const authReq = req as AuthRequest;
    const userId = authReq.user?.uid;

    if (userId) {
      await prisma.user.upsert({
        where: { id: userId },
        update: {},
        create: { id: userId, email: authReq.user?.email || "no-email" },
      });
    }

    const repo = await prisma.repo.upsert({
      where: { name },
      update: {},
      create: {
        name,
        userId: userId || null,
      },
      include: { branches: true },
    });
    res.json(repo);
  } catch (error) {
    res.status(500).json({ error: "Internal server error" });
  }
});

reposRouter.post("/import", async (req, res) => {
  try {
    const { name, files } = req.body;
    if (!name) return res.status(400).json({ error: "name is required" });
    if (!files || typeof files !== "object")
      return res.status(400).json({ error: "files map is required" });

    const authReq = req as AuthRequest;
    const userId = authReq.user?.uid;
    const author = authReq.user?.email || "anonymous";

    let repoName = name;
    let repo = await prisma.repo.findUnique({ where: { name: repoName } });
    if (repo) {
      repoName = `${name}-${Math.floor(Math.random() * 10000)}`;
    }

    if (userId) {
      await prisma.user.upsert({
        where: { id: userId },
        update: {},
        create: { id: userId, email: authReq.user?.email || "no-email" },
      });
    }

    repo = await prisma.repo.create({
      data: {
        name: repoName,
        userId: userId || null,
      },
    });

    const branch = await prisma.branch.create({
      data: {
        name: "main",
        headSha: "", // Temporary, will update
        repoId: repo.id,
      },
    });

    // --- Core Commit Logic Inline ---
    const fileMap = files as Record<string, string>;
    const ts = new Date();

    // 1. Build Merkle tree from provided files
    const newTree = buildMerkleTree(fileMap);
    const treeSha = newTree.sha;

    // Hash everything for commit sha
    const commitInput = `tree ${treeSha}\nparent \nauthor ${author}\ntimestamp ${ts.getTime()}\nmessage Initial import`;
    const commitSha = createHash("sha256").update(commitInput).digest("hex");

    // 2. Persist new blobs
    const newBlobs = flattenTree(newTree);
    await Promise.all(
      newBlobs.map((blob) =>
        prisma.blob.upsert({
          where: { sha: blob.sha },
          update: {},
          create: { sha: blob.sha, content: blob.content, repoId: repo.id },
        }),
      ),
    );

    // 3. Diff against empty tree (everything is "added")
    const changedFiles = Object.keys(fileMap).map((p) => ({ path: p, changeType: "added" }));

    // 4. Generate Delta objects
    const deltaCreates = await Promise.all(
      changedFiles.map(async ({ path, changeType }) => {
        const newContent = fileMap[path] ?? "";
        const newBlobSha = hashBlob(newContent);
        let operations: unknown[] = [];
        if (newContent) operations = generateDelta("", newContent);

        return {
          filePath: path,
          baseBlobSha: null,
          blobSha: newBlobSha,
          operations: JSON.stringify(operations),
          changeType,
        };
      }),
    );

    // 5. Generate TreeNodeRecords
    const allTreeNodes: any[] = []; // eslint-disable-line @typescript-eslint/no-explicit-any
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    function collectNodes(node: any, parentPath: string | null = null) {
      allTreeNodes.push({
        nodeType: node.type,
        path: node.path,
        sha: node.sha,
        parentPath,
      });
      if (node.type === "tree") {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        node.children.forEach((c: any) => collectNodes(c, node.path));
      }
    }
    collectNodes(newTree);

    // 6. Create Commit
    const commit = await prisma.commit.create({
      data: {
        sha: commitSha,
        message: "Initial import",
        author,
        timestamp: ts,
        parentShas: [], // No parent
        treeSha,
        branchId: branch.id,
        deltas: { create: deltaCreates },
        treeNodes: { create: allTreeNodes },
      },
    });

    // 7. Update branch head
    await prisma.branch.update({
      where: { id: branch.id },
      data: { headSha: commit.sha },
    });

    res.json({ id: repo.name, commit, branch });
  } catch (error) {
    console.error("Import error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/repos/:name/dag — full DAG for D3.js rendering
reposRouter.get("/:name/dag", async (req, res) => {
  try {
    const repo = await prisma.repo.findUnique({
      where: { name: req.params.name },
    });
    if (!repo) return res.status(404).json({ error: "Repo not found" });

    const dag = await getDAGForRepo(repo.id);
    res.json(dag);
  } catch (error) {
    console.error("DAG route error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

reposRouter.get("/:name", async (req, res) => {
  try {
    const repo = await prisma.repo.findUnique({
      where: { name: req.params.name },
      include: { branches: true },
    });
    if (!repo) return res.status(404).json({ error: "Repo not found" });
    res.json(repo);
  } catch (error) {
    res.status(500).json({ error: "Internal server error" });
  }
});
