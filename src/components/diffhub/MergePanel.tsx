import { useState } from "react";
import { GitMerge, CheckCircle2, AlertTriangle, XCircle, ArrowLeft, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { ConflictBlock } from "./ConflictBlock";
import type { MergePreview, Branch } from "@/lib/types";
import {
  useMergePreview,
  useCreateMergeCommit,
  useFastForward,
  useConflictResolution,
} from "@/hooks/useMerge";

interface Props {
  sourceBranch: Branch;
  targetBranch: Branch;
  onComplete: () => void;
  onCancel: () => void;
}

export function MergePanel({ sourceBranch, targetBranch, onComplete, onCancel }: Props) {
  const [preview, setPreview] = useState<MergePreview | null>(null);
  const [mergeComplete, setMergeComplete] = useState(false);
  const [mergeMessage, setMergeMessage] = useState(
    `Merge '${sourceBranch.name}' into '${targetBranch.name}'`,
  );

  const previewMutation = useMergePreview();
  const commitMutation = useCreateMergeCommit();
  const fastForwardMutation = useFastForward();

  const {
    resolutions,
    resolveConflict,
    totalConflicts,
    resolvedCount,
    allResolved,
    buildResolvedFiles,
  } = useConflictResolution(preview);

  const handlePreview = async () => {
    const result = await previewMutation.mutateAsync({
      sourceBranchId: sourceBranch.id,
      targetBranchId: targetBranch.id,
    });
    setPreview(result);
  };

  const handleFastForward = async () => {
    if (!preview?.sourceSha) return;
    await fastForwardMutation.mutateAsync({
      targetBranchId: targetBranch.id,
      toSha: preview.sourceSha,
    });
    setMergeComplete(true);
    setTimeout(onComplete, 1500);
  };

  const handleCompleteMerge = async () => {
    if (!preview?.mergeBaseSha) return;
    const resolvedFiles = buildResolvedFiles();

    await commitMutation.mutateAsync({
      sourceBranchId: sourceBranch.id,
      targetBranchId: targetBranch.id,
      mergeBaseSha: preview.mergeBaseSha,
      resolvedFiles,
      message: mergeMessage,
    });

    setMergeComplete(true);
    setTimeout(onComplete, 1500);
  };

  // ─── Merge Complete State ───────────────────────────────────────────────
  if (mergeComplete) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 bg-background">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[color:var(--diff-added-bg)]">
          <CheckCircle2 className="h-8 w-8 text-[color:var(--diff-added-fg)]" />
        </div>
        <p className="font-mono text-[14px] text-foreground">Merge complete</p>
        <p className="text-[12px] text-muted-foreground">{mergeMessage}</p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-background">
      {/* Header */}
      <div className="flex items-center gap-3 border-b border-border bg-gradient-surface px-5 py-3">
        <button
          onClick={onCancel}
          className="inline-flex items-center gap-1.5 rounded-md border border-border bg-secondary/60 px-3 py-1.5 text-[12px] font-medium text-foreground transition-colors hover:border-primary/60 hover:bg-primary/10 hover:text-primary"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Cancel
        </button>

        <div className="flex items-center gap-2">
          <GitMerge className="h-4 w-4 text-primary" />
          <span className="font-mono text-[13px] text-foreground">
            Merge{" "}
            <code className="rounded bg-card px-1.5 py-0.5 text-primary">{sourceBranch.name}</code>{" "}
            into{" "}
            <code className="rounded bg-card px-1.5 py-0.5 text-primary">{targetBranch.name}</code>
          </span>
        </div>

        {preview && preview.status !== "up_to_date" && preview.status !== "fast_forward" && (
          <div className="ml-auto font-mono text-[11px] text-muted-foreground">
            {resolvedCount}/{totalConflicts} conflicts resolved
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-4">
        {/* Initial state — preview not yet loaded */}
        {!preview && !previewMutation.isPending && (
          <div className="flex flex-col items-center gap-6 pt-12">
            <div className="rounded-xl border border-border bg-card p-6 text-center">
              <GitMerge className="mx-auto mb-3 h-8 w-8 text-primary" />
              <p className="text-[13px] font-medium text-foreground">Merge branch analysis</p>
              <p className="mt-1 text-[12px] text-muted-foreground">
                DiffHub will find the common ancestor, diff both branches against it, and detect any
                conflicts.
              </p>
              <button
                onClick={handlePreview}
                className="mt-4 rounded-md bg-gradient-primary px-5 py-2 text-[13px] font-semibold text-primary-foreground shadow-glow transition-transform hover:-translate-y-px"
              >
                Analyze Merge
              </button>
            </div>
          </div>
        )}

        {/* Loading */}
        {previewMutation.isPending && (
          <div className="flex items-center justify-center gap-3 pt-16">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
            <span className="font-mono text-[12px] text-muted-foreground">Analyzing merge...</span>
          </div>
        )}

        {/* Up to date */}
        {preview?.status === "up_to_date" && (
          <div className="flex flex-col items-center gap-3 pt-12">
            <CheckCircle2 className="h-10 w-10 text-[color:var(--diff-added-fg)]" />
            <p className="font-mono text-[13px] text-foreground">Already up to date</p>
            <p className="text-[12px] text-muted-foreground">
              {targetBranch.name} already contains all commits from {sourceBranch.name}
            </p>
          </div>
        )}

        {/* Fast-forward available */}
        {preview?.status === "fast_forward" && (
          <div className="flex flex-col items-center gap-4 pt-12">
            <div className="rounded-xl border border-[color:var(--diff-added-fg)]/30 bg-[color:var(--diff-added-bg)]/20 p-6 text-center">
              <CheckCircle2 className="mx-auto mb-3 h-8 w-8 text-[color:var(--diff-added-fg)]" />
              <p className="text-[13px] font-medium text-foreground">
                Fast-forward merge available
              </p>
              <p className="mt-1 text-[12px] text-muted-foreground">
                No diverged history. {targetBranch.name} can be fast-forwarded to{" "}
                {sourceBranch.name} without a merge commit.
              </p>
              <button
                onClick={handleFastForward}
                disabled={fastForwardMutation.isPending}
                className="mt-4 flex items-center gap-2 rounded-md bg-[color:var(--diff-added-fg)] px-5 py-2 text-[13px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {fastForwardMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Fast-Forward
              </button>
            </div>
          </div>
        )}

        {/* Clean merge */}
        {preview?.status === "clean" && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[color:var(--diff-added-fg)]/30 bg-[color:var(--diff-added-bg)]/20 p-4">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-[color:var(--diff-added-fg)]" />
                <span className="text-[13px] font-medium text-foreground">
                  Clean merge — no conflicts
                </span>
              </div>
              <p className="mt-1 pl-7 text-[12px] text-muted-foreground">
                All changes can be merged automatically.
              </p>
            </div>

            {/* File summary */}
            <div className="rounded-md border border-border bg-card">
              <div className="border-b border-border px-4 py-2 text-[11px] uppercase tracking-wider text-muted-foreground">
                Changed Files
              </div>
              {Object.entries(preview.files ?? {}).map(([path, result]) => (
                <div
                  key={path}
                  className="flex items-center gap-3 border-b border-border/60 px-4 py-2 last:border-0"
                >
                  <span
                    className={cn(
                      "font-mono text-[10px] font-bold",
                      result.status === "added"
                        ? "text-[color:var(--diff-added-fg)]"
                        : result.status === "deleted"
                          ? "text-[color:var(--diff-removed-fg)]"
                          : "text-yellow-400",
                    )}
                  >
                    {result.status === "added" ? "A" : result.status === "deleted" ? "D" : "M"}
                  </span>
                  <span className="font-mono text-[12px] text-foreground">{path}</span>
                </div>
              ))}
            </div>

            {/* Commit message input */}
            <div>
              <label className="mb-1.5 block text-[11px] uppercase tracking-wider text-muted-foreground">
                Merge Commit Message
              </label>
              <input
                value={mergeMessage}
                onChange={(e) => setMergeMessage(e.target.value)}
                className="h-9 w-full rounded-md border border-border bg-input/60 px-3 font-mono text-[12.5px] text-foreground placeholder:text-muted-foreground/70 focus:border-primary/60 focus:outline-none focus:ring-2 focus:ring-ring/30"
              />
            </div>

            <button
              onClick={handleCompleteMerge}
              disabled={commitMutation.isPending}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-gradient-primary py-2.5 text-[13px] font-semibold text-primary-foreground shadow-glow transition-transform hover:-translate-y-px disabled:opacity-50"
            >
              {commitMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              <GitMerge className="h-4 w-4" />
              Create Merge Commit
            </button>
          </div>
        )}

        {/* Conflicted merge */}
        {preview?.status === "conflict" && (
          <div className="space-y-4">
            <div className="rounded-xl border border-yellow-500/30 bg-yellow-500/5 p-4">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-yellow-400" />
                <span className="text-[13px] font-medium text-foreground">
                  Merge conflicts detected
                </span>
              </div>
              <p className="mt-1 pl-7 text-[12px] text-muted-foreground">
                {totalConflicts} conflict
                {totalConflicts !== 1 ? "s" : ""} across{" "}
                {Object.values(preview.files ?? {}).filter((f) => f.status === "conflict").length}{" "}
                file
                {Object.values(preview.files ?? {}).filter((f) => f.status === "conflict")
                  .length !== 1
                  ? "s"
                  : ""}
                . Resolve all conflicts below before completing the merge.
              </p>
            </div>

            {/* Per-file conflict blocks */}
            {Object.entries(preview.files ?? {}).map(([filePath, fileResult]) => {
              if (fileResult.status !== "conflict") return null;
              return (
                <div key={filePath} className="space-y-3">
                  <div className="flex items-center gap-2">
                    <XCircle className="h-4 w-4 text-yellow-400" />
                    <span className="font-mono text-[12px] text-foreground">{filePath}</span>
                    <span className="text-[11px] text-muted-foreground">
                      {fileResult.conflicts?.length} conflict
                      {fileResult.conflicts?.length !== 1 ? "s" : ""}
                    </span>
                  </div>

                  {fileResult.conflicts?.map((conflict, i) => {
                    const key = `${filePath}:${conflict.baseStart}`;
                    const res = resolutions.get(key);
                    return (
                      <ConflictBlock
                        key={i}
                        conflict={conflict}
                        filePath={filePath}
                        index={i}
                        resolution={res?.choice ?? null}
                        onResolve={(choice, customLines) =>
                          resolveConflict(filePath, conflict.baseStart, choice, customLines)
                        }
                      />
                    );
                  })}
                </div>
              );
            })}

            {/* Commit message and complete button */}
            <div>
              <label className="mb-1.5 block text-[11px] uppercase tracking-wider text-muted-foreground">
                Merge Commit Message
              </label>
              <input
                value={mergeMessage}
                onChange={(e) => setMergeMessage(e.target.value)}
                className="h-9 w-full rounded-md border border-border bg-input/60 px-3 font-mono text-[12.5px] text-foreground focus:border-primary/60 focus:outline-none focus:ring-2 focus:ring-ring/30"
              />
            </div>

            <button
              onClick={handleCompleteMerge}
              disabled={!allResolved || commitMutation.isPending}
              className={cn(
                "flex w-full items-center justify-center gap-2 rounded-md py-2.5 text-[13px] font-semibold transition-all",
                allResolved
                  ? "bg-gradient-primary text-primary-foreground shadow-glow hover:-translate-y-px"
                  : "cursor-not-allowed bg-secondary text-muted-foreground",
              )}
            >
              {commitMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <GitMerge className="h-4 w-4" />
              )}
              {allResolved
                ? "Complete Merge"
                : `Resolve ${totalConflicts - resolvedCount} remaining conflict${totalConflicts - resolvedCount !== 1 ? "s" : ""}`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
