import { hashBlob } from "../lib/hash";
import { generateDelta } from "../algorithms/myers";

function generateRealisticFile(lineCount: number, modifiedLine?: number): string {
  return Array.from({ length: lineCount }, (_, i) => {
    if (i === modifiedLine) {
      return `  const result${i} = processOptimized(data, ${i}, config); // refactored`;
    }
    return `  const result${i} = process(data, ${i}, config);`;
  }).join("\n");
}

console.log("\n=== DiffHub Storage Benchmark ===\n");
console.log("File Size  | Full Storage | Delta Storage | Reduction");
console.log("-----------|--------------|---------------|----------");

for (const size of [50, 100, 250, 500, 1000]) {
  const original = generateRealisticFile(size);
  const modified = generateRealisticFile(size, Math.floor(size / 2));

  const fullBytes = Buffer.byteLength(original) + Buffer.byteLength(modified);
  const delta = generateDelta(original, modified);
  const deltaBytes = Buffer.byteLength(JSON.stringify(delta));
  const reduction = ((1 - deltaBytes / fullBytes) * 100).toFixed(1);

  console.log(
    `${String(size).padEnd(10)} | ${String(fullBytes).padEnd(12)} | ${String(deltaBytes).padEnd(13)} | ${reduction}%`,
  );
}

console.log("\nNote: delta overhead dominates on small files.");
console.log("Savings are most significant on files of 250+ lines with incremental changes.\n");
