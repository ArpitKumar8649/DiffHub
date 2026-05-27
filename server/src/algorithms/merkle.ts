import { createHash } from "crypto";

export type TreeNode =
  | { type: "blob"; path: string; sha: string; content: string }
  | { type: "tree"; path: string; sha: string; children: TreeNode[] };

function sha256(input: string): string {
  return createHash("sha256").update(input).digest("hex");
}

// Hash a file blob — prefixed with 'blob:' to prevent length-extension attacks
// and to distinguish blob hashes from tree hashes in the object store
export function hashBlob(content: string): string {
  return sha256("blob:" + content);
}

// Hash a directory node — derived entirely from its children's hashes
// Sorting by path guarantees determinism regardless of insertion order
export function hashTree(children: TreeNode[]): string {
  const childHashes = [...children]
    .sort((a, b) => a.path.localeCompare(b.path))
    .map((n) => n.sha)
    .join("");
  return sha256("tree:" + childHashes);
}

// Build a Merkle Tree from a flat path→content map
// Input:  { 'src/main.ts': '...', 'src/utils.ts': '...', 'README.md': '...' }
// Output: A root TreeNode whose sha commits to every file simultaneously
export function buildMerkleTree(files: Record<string, string>): TreeNode {
  // Step 1: Build blob nodes for every file
  const blobs: Map<string, TreeNode & { type: "blob" }> = new Map();
  for (const [filePath, content] of Object.entries(files)) {
    blobs.set(filePath, {
      type: "blob",
      path: filePath,
      sha: hashBlob(content),
      content,
    });
  }

  // Step 2: Group paths into a nested directory structure
  // 'src/utils.ts' → { src: { 'utils.ts': blob } }
  const root = buildDirectoryNode("", files, blobs);
  return root;
}

function buildDirectoryNode(
  dirPath: string,
  files: Record<string, string>,
  blobs: Map<string, TreeNode & { type: "blob" }>,
): TreeNode {
  // Find all paths that belong directly to this directory
  const prefix = dirPath ? dirPath + "/" : "";
  const children: TreeNode[] = [];
  const subdirs = new Set<string>();

  for (const filePath of Object.keys(files)) {
    if (!filePath.startsWith(prefix)) continue;
    const remainder = filePath.slice(prefix.length);
    const slashIndex = remainder.indexOf("/");

    if (slashIndex === -1) {
      // Direct child file — add the blob node
      const blob = blobs.get(filePath)!;
      children.push(blob);
    } else {
      // Nested file — record the immediate subdirectory
      const subdir = remainder.slice(0, slashIndex);
      subdirs.add(prefix + subdir);
    }
  }

  // Recurse into each subdirectory
  for (const subdirPath of subdirs) {
    const subdirNode = buildDirectoryNode(subdirPath, files, blobs);
    children.push(subdirNode);
  }

  // Hash this directory node from its children (bottom-up)
  const sha = children.length > 0 ? hashTree(children) : sha256("tree:empty");

  return {
    type: "tree",
    path: dirPath || "/",
    sha,
    children: [...children].sort((a, b) => a.path.localeCompare(b.path)),
  };
}

// Walk the tree to extract all blob nodes as a flat array
// Used when storing individual deltas — one delta per blob
export function flattenTree(node: TreeNode): Array<TreeNode & { type: "blob" }> {
  if (node.type === "blob") return [node];
  return node.children.flatMap((child) => flattenTree(child));
}

// Compare two trees and return paths of files that changed
// O(N) where N is number of files — avoids re-hashing unchanged subtrees
export function diffTrees(
  oldTree: TreeNode | null,
  newTree: TreeNode,
): { added: string[]; modified: string[]; deleted: string[] } {
  const oldBlobs = oldTree ? flattenTree(oldTree) : [];
  const newBlobs = flattenTree(newTree);

  const oldMap = new Map(oldBlobs.map((b) => [b.path, b.sha]));
  const newMap = new Map(newBlobs.map((b) => [b.path, b.sha]));

  const added: string[] = [];
  const modified: string[] = [];
  const deleted: string[] = [];

  for (const [path, sha] of newMap) {
    if (!oldMap.has(path)) added.push(path);
    else if (oldMap.get(path) !== sha) modified.push(path);
  }

  for (const path of oldMap.keys()) {
    if (!newMap.has(path)) deleted.push(path);
  }

  return { added, modified, deleted };
}
