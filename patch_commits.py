import re

with open('server/src/routes/commits.ts', 'r') as f:
    content = f.read()

# Fix Root Cause 1: Replace lib/hash import and usage with merkle hashBlob
old_import = """import { hashBlob, hashCommit } from "../lib/hash";"""
new_import = """import { hashCommit } from "../lib/hash";
import { hashBlob } from "../algorithms/merkle";"""

if old_import in content:
    content = content.replace(old_import, new_import)

# Fix Root Cause 2: Update baseBlobSha lookup logic in step 5
old_step_5 = """        if (changeType !== "added" && parentSha) {
          const parentDelta = await prisma.delta.findFirst({
            where: { commitSha: parentSha, filePath: path },
          });
          if (parentDelta) {
            const parentBlob = await prisma.blob.findUnique({
              where: { sha: parentDelta.blobSha },
            });
            if (parentBlob && newContent) {
              baseBlobSha = parentBlob.sha;
              operations = generateDelta(parentBlob.content, newContent);
            }
          }
        }"""

new_step_5 = """        if (changeType !== "added" && parentSha) {
          // Instead of looking for a delta in the immediate parent (which may not exist if the file was unchanged in that commit),
          // read the parent's base blob SHA directly from its tree nodes
          const parentTreeNode = await prisma.treeNodeRecord.findFirst({
            where: { commitSha: parentSha, path, nodeType: "blob" },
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
        }"""

if old_step_5 in content:
    content = content.replace(old_step_5, new_step_5)

# Fix Fallback: Add baseBlobSha fallback logic in GET /:sha
old_fallback = """    const deltasWithContent = await Promise.all(
      commit.deltas.map(async (delta) => {
        const [newBlob, oldBlob] = await Promise.all([
          prisma.blob.findUnique({ where: { sha: delta.blobSha } }),
          delta.baseBlobSha
            ? prisma.blob.findUnique({ where: { sha: delta.baseBlobSha } })
            : Promise.resolve(null),
        ]);
        return {
          ...delta,
          operations: delta.operations,
          oldContent: oldBlob?.content ?? "",
          newContent: newBlob?.content ?? "",
        };
      }),
    );"""

new_fallback = """    const deltasWithContent = await Promise.all(
      commit.deltas.map(async (delta) => {
        // Fallback to treeNode if blobSha fails due to legacy hash mismatch
        let activeBlobSha = delta.blobSha;
        let newBlob = await prisma.blob.findUnique({ where: { sha: activeBlobSha } });

        if (!newBlob) {
          const treeNode = commit.treeNodes.find(n => n.path === delta.filePath && n.nodeType === "blob");
          if (treeNode) {
             activeBlobSha = treeNode.sha;
             newBlob = await prisma.blob.findUnique({ where: { sha: activeBlobSha } });
          }
        }

        const oldBlob = delta.baseBlobSha
          ? await prisma.blob.findUnique({ where: { sha: delta.baseBlobSha } })
          : null;

        return {
          ...delta,
          operations: delta.operations,
          oldContent: oldBlob?.content ?? "",
          newContent: newBlob?.content ?? "",
        };
      }),
    );"""

if old_fallback in content:
    content = content.replace(old_fallback, new_fallback)

with open('server/src/routes/commits.ts', 'w') as f:
    f.write(content)

print("Patched commits.ts successfully!")
