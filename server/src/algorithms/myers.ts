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

// ─── Three-Way Merge ────────────────────────────────────────────────────────

// A Hunk represents a contiguous region of changes in a diff
// baseStart/baseEnd are line numbers in the BASE (ancestor) file
// lines are the replacement lines from the branch being diffed
export interface Hunk {
  baseStart: number; // First affected line in base (0-indexed)
  baseEnd: number; // Last affected line in base (exclusive)
  lines: string[]; // Replacement lines from this branch
  type: "insert" | "delete" | "replace";
}

export type MergeStatus = "clean" | "conflict";

export interface MergeConflict {
  baseStart: number;
  baseEnd: number;
  oursLines: string[]; // Lines from branch A (target branch — "ours")
  theirsLines: string[]; // Lines from branch B (source branch — "theirs")
  baseLines: string[]; // Original lines from common ancestor
}

export interface MergeResult {
  status: MergeStatus;
  lines: string[]; // Final merged lines (for clean merges)
  conflicts: MergeConflict[]; // Conflict regions (for conflicted merges)
}

// Convert flat DiffOperation array into grouped Hunks
// Each Hunk represents one contiguous block of changes
// Adjacent changes are merged into a single hunk for accurate overlap detection
export function extractHunks(ops: DiffOperation[], baseLines: string[]): Hunk[] {
  const hunks: Hunk[] = [];
  let baseIndex = 0;
  let i = 0;

  while (i < ops.length) {
    const op = ops[i];

    if (op.type === "keep") {
      baseIndex++;
      i++;
      continue;
    }

    // Start of a new hunk — collect all contiguous non-keep operations
    const hunkStart = baseIndex;
    const replacementLines: string[] = [];
    let deletedCount = 0;

    while (i < ops.length && ops[i].type !== "keep") {
      const current = ops[i];
      if (current.type === "delete") {
        deletedCount++;
        baseIndex++;
      } else if (current.type === "insert") {
        replacementLines.push(current.text);
      }
      i++;
    }

    const hunkEnd = hunkStart + deletedCount;

    let type: Hunk["type"];
    if (deletedCount === 0) type = "insert";
    else if (replacementLines.length === 0) type = "delete";
    else type = "replace";

    hunks.push({
      baseStart: hunkStart,
      baseEnd: hunkEnd,
      lines: replacementLines,
      type,
    });
  }

  return hunks;
}

// Determine if two hunks from different branches overlap in the base
// Two hunks overlap if their base line ranges intersect
// This is what defines a merge conflict
function hunksOverlap(a: Hunk, b: Hunk): boolean {
  // Ranges [aStart, aEnd) and [bStart, bEnd) overlap if:
  // aStart < bEnd AND bStart < aEnd
  // For insertions at the same point (both have baseStart === baseEnd),
  // they are considered overlapping only if at identical positions
  if (a.type === "insert" && b.type === "insert") {
    return a.baseStart === b.baseStart;
  }
  return a.baseStart < b.baseEnd && b.baseStart < a.baseEnd;
}

// Detect which hunk pairs conflict between two branches
export function findOverlappingHunks(
  hunksA: Hunk[],
  hunksB: Hunk[],
): Array<{ hunkA: Hunk; hunkB: Hunk }> {
  const conflicts: Array<{ hunkA: Hunk; hunkB: Hunk }> = [];

  for (const hunkA of hunksA) {
    for (const hunkB of hunksB) {
      if (hunksOverlap(hunkA, hunkB)) {
        // Check if both branches made identical changes — not actually a conflict
        const identical =
          hunkA.lines.length === hunkB.lines.length &&
          hunkA.lines.every((line, i) => line === hunkB.lines[i]) &&
          hunkA.baseStart === hunkB.baseStart &&
          hunkA.baseEnd === hunkB.baseEnd;

        if (!identical) {
          conflicts.push({ hunkA, hunkB });
        }
      }
    }
  }

  return conflicts;
}

// Apply both branches' non-conflicting hunks to produce the clean merge result
// Called only when findOverlappingHunks returns an empty array
export function applyCleanMerge(baseLines: string[], hunksA: Hunk[], hunksB: Hunk[]): string[] {
  // Combine and sort all hunks by base position
  const allHunks = [
    ...hunksA.map((h) => ({ ...h, source: "A" as const })),
    ...hunksB.map((h) => ({ ...h, source: "B" as const })),
  ].sort((a, b) => a.baseStart - b.baseStart);

  const result: string[] = [];
  let baseIndex = 0;

  for (const hunk of allHunks) {
    // Copy unchanged base lines up to this hunk
    while (baseIndex < hunk.baseStart) {
      result.push(baseLines[baseIndex++]);
    }

    // Apply hunk's replacement lines
    result.push(...hunk.lines);

    // Skip the deleted base lines
    baseIndex = hunk.baseEnd;
  }

  // Copy remaining base lines after all hunks
  while (baseIndex < baseLines.length) {
    result.push(baseLines[baseIndex++]);
  }

  return result;
}

// The main three-way merge function
// base: common ancestor content
// branchA: target branch content ("ours")
// branchB: source branch content ("theirs")
export function threeWayMerge(base: string[], branchA: string[], branchB: string[]): MergeResult {
  // Diff both branches against the common ancestor
  const diffA = myersDiff(base, branchA);
  const diffB = myersDiff(base, branchB);

  // Convert diffs to hunks for overlap analysis
  const hunksA = extractHunks(diffA, base);
  const hunksB = extractHunks(diffB, base);

  // Find conflicting regions
  const overlaps = findOverlappingHunks(hunksA, hunksB);

  if (overlaps.length === 0) {
    // Clean merge — apply both sets of changes
    const mergedLines = applyCleanMerge(base, hunksA, hunksB);
    return {
      status: "clean",
      lines: mergedLines,
      conflicts: [],
    };
  }

  // Build conflict objects with context lines from the ancestor
  const conflicts: MergeConflict[] = overlaps.map(({ hunkA, hunkB }) => ({
    baseStart: Math.min(hunkA.baseStart, hunkB.baseStart),
    baseEnd: Math.max(hunkA.baseEnd, hunkB.baseEnd),
    oursLines: hunkA.lines,
    theirsLines: hunkB.lines,
    baseLines: base.slice(
      Math.min(hunkA.baseStart, hunkB.baseStart),
      Math.max(hunkA.baseEnd, hunkB.baseEnd),
    ),
  }));

  return {
    status: "conflict",
    lines: [],
    conflicts,
  };
}

// Apply resolved conflicts back to produce the final merge content
// Called after the user has resolved all conflicts in the UI
export function applyResolutions(
  base: string[],
  hunksA: Hunk[],
  hunksB: Hunk[],
  resolutions: Map<number, "ours" | "theirs" | string[]>,
): string[] {
  const overlaps = findOverlappingHunks(hunksA, hunksB);

  // Replace conflicting hunks with resolved versions
  const resolvedHunksA = hunksA.map((hunkA) => {
    const conflict = overlaps.find((o) => o.hunkA === hunkA);
    if (!conflict) return hunkA;

    const resolution = resolutions.get(conflict.hunkA.baseStart);
    if (!resolution) return hunkA;

    if (resolution === "ours") return hunkA;
    if (resolution === "theirs") return { ...hunkA, lines: conflict.hunkB.lines };
    return { ...hunkA, lines: resolution }; // Custom resolution
  });

  // Remove hunks B that were resolved (to avoid double-applying)
  const resolvedHunksB = hunksB.filter((hunkB) => {
    return !overlaps.some((o) => o.hunkB === hunkB);
  });

  return applyCleanMerge(base, resolvedHunksA, resolvedHunksB);
}
