import { useState } from "react";
import { Trash2, ShieldCheck, Loader2, AlertTriangle, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface GCStats {
  dryRun: boolean;
  reachableCommits: number;
  reachableBlobs: number;
  unreachableCommits: number;
  unreachableBlobs: number;
  bytesReclaimed: number;
  deletedCommits?: number;
  deletedBlobs?: number;
  message: string;
}

interface GCStatus {
  totalCommits: number;
  totalBlobs: number;
  reachableCommits: number;
  reachableBlobs: number;
  orphanedCommits: number;
  orphanedBlobs: number;
  bytesReclaimableFormatted: string;
  healthy: boolean;
}

export function GCPanel() {
  const [status, setStatus] = useState<GCStatus | null>(null);
  const [result, setResult] = useState<GCStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const BASE = import.meta.env.VITE_API_URL || "http://localhost:3001/api";

  const fetchStatus = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${BASE}/gc/status`);
      const data = await res.json();
      setStatus(data);
    } catch (e) {
      setError("Failed to fetch GC status");
    } finally {
      setLoading(false);
    }
  };

  const runGC = async (dryRun: boolean) => {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch(`${BASE}/gc`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dryRun }),
      });
      const data = await res.json();
      setResult(data);
      // Refresh status after live GC
      if (!dryRun) await fetchStatus();
    } catch (e) {
      setError("GC operation failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="mb-4 flex items-center gap-2">
        <Trash2 className="h-4 w-4 text-primary" />
        <span className="text-[13px] font-semibold text-foreground">Garbage Collection</span>
      </div>

      {/* Status section */}
      {!status && !loading && (
        <button
          onClick={fetchStatus}
          className="w-full rounded-md border border-border bg-secondary/60 py-2 text-[12px] font-medium text-foreground transition-colors hover:border-primary/60 hover:bg-primary/10 hover:text-primary"
        >
          Check Storage Health
        </button>
      )}

      {loading && (
        <div className="flex items-center justify-center gap-2 py-4">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          <span className="font-mono text-[12px] text-muted-foreground">Running...</span>
        </div>
      )}

      {status && !loading && (
        <div className="space-y-3">
          {/* Health indicator */}
          <div
            className={cn(
              "flex items-center gap-2 rounded-md p-3",
              status.healthy
                ? "bg-[color:var(--diff-added-bg)]/20 border border-[color:var(--diff-added-fg)]/20"
                : "bg-yellow-500/5 border border-yellow-500/20",
            )}
          >
            {status.healthy ? (
              <CheckCircle2 className="h-4 w-4 text-[color:var(--diff-added-fg)]" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-yellow-400" />
            )}
            <span className="text-[12px] text-foreground">
              {status.healthy
                ? "Repository is clean — no orphaned objects"
                : `${status.orphanedCommits} orphaned commits, ${status.orphanedBlobs} orphaned blobs (${status.bytesReclaimableFormatted} reclaimable)`}
            </span>
          </div>

          {/* Stats grid */}
          <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
            <div className="rounded border border-border bg-background p-2">
              <div className="text-muted-foreground">Total Commits</div>
              <div className="text-foreground">{status.totalCommits}</div>
            </div>
            <div className="rounded border border-border bg-background p-2">
              <div className="text-muted-foreground">Total Blobs</div>
              <div className="text-foreground">{status.totalBlobs}</div>
            </div>
            <div className="rounded border border-border bg-background p-2">
              <div className="text-muted-foreground">Reachable</div>
              <div className="text-[color:var(--diff-added-fg)]">
                {status.reachableCommits} commits
              </div>
            </div>
            <div className="rounded border border-border bg-background p-2">
              <div className="text-muted-foreground">Orphaned</div>
              <div
                className={cn(
                  status.orphanedCommits > 0 ? "text-yellow-400" : "text-muted-foreground",
                )}
              >
                {status.orphanedCommits} commits
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex gap-2">
            <button
              onClick={() => runGC(true)}
              className="flex-1 rounded-md border border-border bg-secondary/60 py-2 text-[12px] font-medium text-foreground transition-colors hover:border-primary/60 hover:bg-primary/10 hover:text-primary"
            >
              Dry Run
            </button>
            <button
              onClick={() => runGC(false)}
              disabled={status.healthy}
              className={cn(
                "flex-1 rounded-md py-2 text-[12px] font-medium transition-colors",
                status.healthy
                  ? "cursor-not-allowed bg-secondary text-muted-foreground opacity-50"
                  : "bg-destructive/80 text-white hover:bg-destructive",
              )}
            >
              Run GC
            </button>
          </div>
        </div>
      )}

      {/* GC result */}
      {result && (
        <div className="mt-3 rounded-md border border-border bg-background p-3 font-mono text-[11px]">
          <div className="mb-1 text-[10px] uppercase tracking-wider text-muted-foreground">
            {result.dryRun ? "Dry Run Result" : "GC Result"}
          </div>
          <div className="text-foreground">{result.message}</div>
          {!result.dryRun && (
            <div className="mt-1 text-muted-foreground">
              Deleted: {result.deletedCommits} commits, {result.deletedBlobs} blobs
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="mt-3 rounded-md border border-destructive/30 bg-destructive/10 p-3 font-mono text-[11px] text-destructive">
          {error}
        </div>
      )}
    </div>
  );
}
