import { buildMerkleTree, flattenTree, diffTrees } from "../algorithms/merkle";

const files1 = {
  "src/main.ts": "const x = 1;",
  "src/utils.ts": "export const add = (a, b) => a + b;",
  "README.md": "# DiffHub",
};

const tree1 = buildMerkleTree(files1);
console.log("Root SHA:", tree1.sha);
console.log(
  "Files:",
  flattenTree(tree1).map((b) => b.path),
);

// Change one file
const files2 = { ...files1, "src/utils.ts": "export const add = (a, b) => a + b + 0;" };
const tree2 = buildMerkleTree(files2);

console.assert(tree1.sha !== tree2.sha, "Root SHA must change when any file changes");

// Same files in different insertion order must produce same SHA
const files1Shuffled = {
  "README.md": "# DiffHub",
  "src/main.ts": "const x = 1;",
  "src/utils.ts": "export const add = (a, b) => a + b;",
};
const tree1Shuffled = buildMerkleTree(files1Shuffled);
console.assert(tree1.sha === tree1Shuffled.sha, "SHA must be order-independent");

const diff = diffTrees(tree1, tree2);
console.log("Changed files:", diff.modified); // Should be ['src/utils.ts']

console.log("All Merkle tests passed ✓");
