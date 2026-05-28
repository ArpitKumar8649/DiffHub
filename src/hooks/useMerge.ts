import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { MergePreview, ConflictResolution, ResolvedFiles, FileMergeResult } from "@/lib/types";

export function useMergePreview() {
  return useMutation({
    mutationFn: ({
      sourceBranchId,
      targetBranchId,
    }: {
      sourceBranchId: string;
      targetBranchId: string;
    }) => api.getMergePreview(sourceBranchId, targetBranchId),
  });
}

export function useCreateMergeCommit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.createMergeCommit,
    onSuccess: (data, variables) => {
      qc.invalidateQueries({ queryKey: ["commits", variables.targetBranchId] });
      qc.invalidateQueries({
        queryKey: ["branch-head", variables.targetBranchId],
      });
      qc.invalidateQueries({ queryKey: ["dag"] });
    },
  });
}

export function useFastForward() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ targetBranchId, toSha }: { targetBranchId: string; toSha: string }) =>
      api.fastForwardMerge(targetBranchId, toSha),
    onSuccess: (_, variables) => {
      qc.invalidateQueries({
        queryKey: ["commits", variables.targetBranchId],
      });
      qc.invalidateQueries({
        queryKey: ["branch-head", variables.targetBranchId],
      });
      qc.invalidateQueries({ queryKey: ["dag"] });
    },
  });
}

// Manages the conflict resolution state for the merge UI
export function useConflictResolution(preview: MergePreview | null) {
  const [resolutions, setResolutions] = useState<Map<string, ConflictResolution>>(new Map());

  const resolveConflict = (
    filePath: string,
    baseStart: number,
    choice: "ours" | "theirs" | "custom",
    customLines?: string[],
  ) => {
    const key = `${filePath}:${baseStart}`;
    setResolutions((prev) => {
      const next = new Map(prev);
      next.set(key, { filePath, baseStart, choice, customLines });
      return next;
    });
  };

  // Count total conflicts across all files
  const totalConflicts = preview?.files
    ? Object.values(preview.files).reduce((sum, f) => {
        return sum + (f.conflicts?.length ?? 0);
      }, 0)
    : 0;

  const resolvedCount = resolutions.size;
  const allResolved = totalConflicts > 0 && resolvedCount >= totalConflicts;

  // Build the resolved file map ready for the merge commit API
  const buildResolvedFiles = (): ResolvedFiles => {
    if (!preview?.files) return {};

    const result: ResolvedFiles = {};

    for (const [filePath, fileResult] of Object.entries(preview.files)) {
      if (fileResult.status === "deleted") continue;
      if (fileResult.status === "clean" || fileResult.status === "added") {
        result[filePath] = fileResult.content ?? "";
        continue;
      }

      // Reconstruct conflicted file from resolutions
      if (!fileResult.conflicts) continue;
      const lines: string[] = [];

      // This is a simplified reconstruction — in production you'd
      // interleave resolved conflict regions with non-conflicting lines
      for (const conflict of fileResult.conflicts) {
        const key = `${filePath}:${conflict.baseStart}`;
        const resolution = resolutions.get(key);
        if (!resolution) {
          // Unresolved — keep base lines as fallback
          lines.push(...conflict.baseLines);
        } else if (resolution.choice === "ours") {
          lines.push(...conflict.oursLines);
        } else if (resolution.choice === "theirs") {
          lines.push(...conflict.theirsLines);
        } else if (resolution.customLines) {
          lines.push(...resolution.customLines);
        }
      }

      result[filePath] = lines.join("\n");
    }

    return result;
  };

  return {
    resolutions,
    resolveConflict,
    totalConflicts,
    resolvedCount,
    allResolved,
    buildResolvedFiles,
  };
}
