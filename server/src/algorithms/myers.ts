export type DiffOperation =
  | { type: "keep"; text: string } // Line exists in both versions
  | { type: "insert"; text: string } // Line is new in the second version
  | { type: "delete"; text: string }; // Line was removed from the first version
// Represents a minimal delta instruction for storage optimization
export type DeltaOperation =
  | { op: "insert"; index: number; text: string }
  | { op: "delete"; index: number };
/**
The core Myers Diff implementation.
Finds the Shortest Edit Script (SES) to transform oldLines into newLines.
*/
export function myersDiff(oldLines: string[], newLines: string[]): DiffOperation[] {
  const N = oldLines.length;
  const M = newLines.length;
  const MAX = N + M;
  // Also handles N=0 (all inserts) and M=0 (all deletes) naturally
  if (N === 0 && M === 0) return [];
  // V array stores the furthest reaching x-coordinates for each diagonal (k).
  // k = x - y. Diagonals range from -MAX to +MAX.
  const V = new Int32Array(2 * MAX + 1);
  const trace: Int32Array[] = [];
  for (let d = 0; d <= MAX; d++) {
    trace.push(new Int32Array(V));
    for (let k = -d; k <= d; k += 2) {
      let x: number;

      // Move down (deletion from old) if k is at the left boundary
      // or if the diagonal to the right is further along.
      if (k === -d || (k !== d && V[MAX + k - 1] < V[MAX + k + 1])) {
        x = V[MAX + k + 1];
      } else {
        // Move right (insertion from new)
        x = V[MAX + k - 1] + 1;
      }
      let y = x - k;
      // "Snake": Follow diagonals for matching lines (cost 0)
      while (x < N && y < M && oldLines[x] === newLines[y]) {
        x++;
        y++;
      }
      V[MAX + k] = x;
      if (x >= N && y >= M) {
        return buildDiff(trace, oldLines, newLines, N, M, MAX);
      }
    }
  }
  return [];
}
/**
Backtracks through the trace to reconstruct the exact sequence of operations.
*/
function buildDiff(
  trace: Int32Array[],
  oldLines: string[],
  newLines: string[],
  N: number,
  M: number,
  MAX: number,
): DiffOperation[] {
  const ops: DiffOperation[] = [];
  let x = N;
  let y = M;
  for (let d = trace.length - 1; d >= 0; d--) {
    const V = trace[d];
    const k = x - y;
    let prevK: number;
    if (k === -d || (k !== d && V[MAX + k - 1] < V[MAX + k + 1])) {
      prevK = k + 1;
    } else {
      prevK = k - 1;
    }
    const prevX = V[MAX + prevK];
    const prevY = prevX - prevK;
    while (x > prevX && y > prevY) {
      x--;
      y--;
      ops.push({ type: "keep", text: oldLines[x] });
    }
    if (d > 0) {
      if (x === prevX) {
        y--;
        ops.push({ type: "insert", text: newLines[y] });
      } else {
        x--;
        ops.push({ type: "delete", text: oldLines[x] });
      }
    }
  }
  return ops.reverse();
}
/**
Generates a Delta (patch) to transform Old content to New content.
Only stores changed lines to save space.
*/
export function generateDelta(oldContent: string, newContent: string): DeltaOperation[] {
  const oldLines = oldContent.split("\n");
  const newLines = newContent.split("\n");
  const diff = myersDiff(oldLines, newLines);
  const deltas: DeltaOperation[] = [];
  let oldIndex = 0;
  for (const item of diff) {
    if (item.type === "keep") {
      oldIndex++;
    } else if (item.type === "insert") {
      deltas.push({ op: "insert", index: oldIndex, text: item.text });
    } else if (item.type === "delete") {
      deltas.push({ op: "delete", index: oldIndex });
      oldIndex++; // ← add this
    }
  }
  return deltas;
}
/**
Applies an array of Deltas to baseContent to reconstruct a specific version.
*/

export function applyDelta(baseContent: string, deltas: DeltaOperation[]): string {
  const lines = baseContent.split("\n");
  let offset = 0;

  for (const delta of deltas) {
    const idx = delta.index + offset;
    if (delta.op === "insert") {
      lines.splice(idx, 0, delta.text);
      offset++;
    } else if (delta.op === "delete") {
      lines.splice(idx, 1);
      offset--;
    }
  }
  return lines.join("\n");
}
