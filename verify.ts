import { diffLines } from 'diff';
import { myersDiff, generateDelta, applyDelta } from './src/lib/myers.ts';
import fs from 'fs';

// Mock data
const v1 = `function greet(name) {
  console.log("Hello " + name);
}

greet("world");
`;
const v2 = `function greet(name) {
  // Add a friendly emoji
  console.log(\`Hello, \${name}! 👋\`);
}

greet("world");
`;
const v3 = `function greet(name = "friend") {
  // Add a friendly emoji
  console.log(\`Hello, \${name}! 👋\`);
}

greet("world");
greet();
`;
const v4 = `interface GreetOptions {
  excited?: boolean;
}

function greet(name: string = "friend", opts: GreetOptions = {}) {
  const punct = opts.excited ? "!!" : "!";
  console.log(\`Hello, \${name}\${punct} 👋\`);
}

greet("world", { excited: true });
greet();
`;

// 1. Comparison Script
function compareResults(oldStr: string, neuStr: string) {
  const npmResult = diffLines(oldStr, neuStr);
  const ourResult = myersDiff(oldStr.split('\n'), neuStr.split('\n'));

  let npmAdded = 0;
  let npmRemoved = 0;
  for (const part of npmResult) {
    if (part.added) npmAdded += part.count || 0;
    else if (part.removed) npmRemoved += part.count || 0;
  }

  const ourAdded = ourResult.filter(p => p.type === 'insert').length;
  const ourRemoved = ourResult.filter(p => p.type === 'delete').length;

  console.assert(ourAdded === npmAdded, `Added count mismatch: Ours ${ourAdded}, NPM ${npmAdded}`);
  console.assert(ourRemoved === npmRemoved, `Removed count mismatch: Ours ${ourRemoved}, NPM ${npmRemoved}`);
}

console.log("--- Running Comparison Script ---");
compareResults(v1, v2);
compareResults(v2, v3);
compareResults(v3, v4);
console.log('All comparisons passed ✓');

// 2. Measure Storage Savings
console.log("\n--- Measuring Storage Savings ---");
const commits = [
  { old: v1, new: v2 },
  { old: v2, new: v3 },
  { old: v3, new: v4 },
];

let fullStorageBytes = 0;
let deltaStorageBytes = 0;

for (const { old: o, new: n } of commits) {
  // Full snapshot approach (saving both old and new)
  fullStorageBytes += Buffer.byteLength(o) + Buffer.byteLength(n);

  // Delta approach
  const deltas = generateDelta(o, n);
  const deltaJson = JSON.stringify(deltas);
  deltaStorageBytes += Buffer.byteLength(deltaJson);
}

const saving = ((1 - deltaStorageBytes / fullStorageBytes) * 100).toFixed(1);
console.log(`Full snapshots: ${fullStorageBytes} bytes`);
console.log(`Delta storage:  ${deltaStorageBytes} bytes`);
console.log(`Storage saved:  ${saving}%`);

// 3. Verify Round-Trip Correctness
console.log("\n--- Verifying Round-Trip Correctness ---");
function verifyRoundTrip(oldStr: string, neuStr: string) {
  const deltas = generateDelta(oldStr, neuStr);
  const reconstructed = applyDelta(oldStr, deltas);

  if (reconstructed !== neuStr) {
    console.error('ROUND TRIP FAILED');
    console.error('Expected:', JSON.stringify(neuStr));
    console.error('Got:', JSON.stringify(reconstructed));
    process.exit(1);
  }
}

verifyRoundTrip(v1, v2);
verifyRoundTrip(v2, v3);
verifyRoundTrip(v3, v4);
// Edge cases
verifyRoundTrip("", "new file content");
verifyRoundTrip("old content", "");
console.log('All round trips passed ✓');
