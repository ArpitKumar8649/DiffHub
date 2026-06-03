import { useRef, useEffect } from "react";
import { GitBranch, GitCommit, GitMerge, RotateCcw, Plus } from "lucide-react";
import type { Commit, Branch } from "@/lib/types";
import { cn } from "@/lib/utils";
import { BranchSwitcher } from "./BranchSwitcher";
import { Link } from "@tanstack/react-router";

const LANE_COLORS = ["#8ab4ff", "#a78bfa", "#34d399", "#fb923c", "#f472b6", "#38bdf8"];

type Props = {
  commits: Commit[];
  activeSha: string | null;
  onSelect: (sha: string) => void;
  onRestore: (sha: string) => void;
  branches: Branch[];
  activeBranchId: string | null;
  onSwitchBranch: (branch: Branch) => void;
  onCreateBranch: (name: string) => void;
  onDeleteBranch: (branchId: string) => void;
  currentHeadSha: string | null;
  className?: string;
};

// Determine which lane (color) a commit belongs to based on branch order
function getLaneIndex(commit: Commit, branches: Branch[], activeBranchId: string | null): number {
  const sorted = [...branches].sort((a, b) => {
    if (a.name === "main") return -1;
    if (b.name === "main") return 1;
    return a.name.localeCompare(b.name);
  });
  const idx = sorted.findIndex((b) => b.id === commit.branchId);
  return idx === -1 ? 0 : idx;
}

export function CommitSidebar({
  commits,
  activeSha,
  onSelect,
  onRestore,
  branches,
  activeBranchId,
  onSwitchBranch,
  onCreateBranch,
  onDeleteBranch,
  currentHeadSha,
  className,
}: Props) {
  const activeBranch = branches.find((b) => b.id === activeBranchId);
  const headShas = new Set(branches.map((b) => b.headSha));
  const activeRef = useRef<HTMLLIElement | null>(null);

  // Scroll active commit into view when it changes
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [activeSha]);

  return (
    <aside
      className={cn(
        "flex h-full w-80 shrink-0 flex-col border-r border-sidebar-border bg-sidebar",
        className,
      )}
    >
      {/* ── Header ──────────────────────────────────────────── */}
      <div className="flex items-center gap-2 border-b border-sidebar-border px-5 py-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-white shadow-lg shadow-white/10 shrink-0">
          <div className="w-3 h-3 bg-black rounded-sm -rotate-45" />
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="text-sm font-semibold tracking-tight text-sidebar-foreground">DiffHub</h1>
          <p className="text-[11px] text-muted-foreground truncate">
            {activeBranch?.name ?? "main"} · {commits.length} commits
          </p>
        </div>
        <Link
          to="/graph"
          className="flex h-7 w-7 items-center justify-center rounded border border-border text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary"
          title="View commit graph"
        >
          <GitMerge className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* ── History label ────────────────────────────────────── */}
      <div className="flex items-center justify-between px-5 py-2.5 text-[11px] uppercase tracking-wider text-muted-foreground">
        <span>History</span>
        <span className="font-mono">{commits.length}</span>
      </div>

      {/* ── Commit list ──────────────────────────────────────── */}
      <div className="scrollbar-thin relative flex-1 overflow-y-auto px-3 pb-4">
        {commits.length === 0 ? (
          <div className="flex flex-col items-center gap-2 pt-8 text-center">
            <GitCommit className="h-8 w-8 text-muted-foreground/40" />
            <p className="text-[12px] text-muted-foreground">No commits yet</p>
            <p className="text-[11px] text-muted-foreground/60">
              Make your first change and commit
            </p>
          </div>
        ) : (
          <ul className="space-y-0.5">
            {commits.map((c, index) => {
              const isActive = c.sha === activeSha;
              const isMerge = Array.isArray(c.parentShas) && c.parentShas.length >= 2;
              const isHead = headShas.has(c.sha);
              const laneIdx = getLaneIndex(c, branches, activeBranchId);
              const laneColor = LANE_COLORS[laneIdx % LANE_COLORS.length];
              const isLast = index === commits.length - 1;

              // Find branch name if this is a HEAD commit
              const headBranch = branches.find((b) => b.headSha === c.sha);

              return (
                <li key={c.sha} ref={isActive ? activeRef : null} className="relative">
                  {/* ── Timeline connector ─────────────────── */}
                  {!isLast && (
                    <div
                      className="absolute left-[23px] top-[28px] w-px"
                      style={{
                        height: "calc(100% - 4px)",
                        backgroundColor: laneColor,
                        opacity: 0.25,
                      }}
                    />
                  )}

                  {/* ── Merge parent lines ──────────────────── */}
                  {isMerge && (
                    <>
                      <div
                        className="absolute left-[34px] top-[14px] h-px w-3"
                        style={{
                          backgroundColor: LANE_COLORS[(laneIdx + 1) % LANE_COLORS.length],
                          opacity: 0.5,
                        }}
                      />
                      <div
                        className="absolute left-[34px] top-[14px] h-4 w-px"
                        style={{
                          left: "46px",
                          backgroundColor: LANE_COLORS[(laneIdx + 1) % LANE_COLORS.length],
                          opacity: 0.3,
                        }}
                      />
                    </>
                  )}

                  <button
                    onClick={() => onSelect(c.sha)}
                    className={cn(
                      "group relative flex w-full items-start gap-3 rounded-md px-2 py-2.5 text-left transition-colors",
                      isActive ? "bg-accent/60" : "hover:bg-accent/25",
                    )}
                  >
                    {/* ── Commit node ────────────────────────── */}
                    <div className="relative z-10 mt-0.5 shrink-0">
                      {isMerge ? (
                        // Merge commit — diamond shape using overlapping circles
                        <div
                          className="flex h-5 w-5 items-center justify-center rounded-full border-2"
                          style={{
                            borderColor: laneColor,
                            backgroundColor: isActive ? laneColor : "#1e1f29",
                          }}
                        >
                          <GitMerge
                            className="h-2.5 w-2.5"
                            style={{
                              color: isActive ? "#1e1f29" : laneColor,
                            }}
                          />
                        </div>
                      ) : (
                        <div
                          className="flex h-5 w-5 items-center justify-center rounded-full border-2 transition-colors"
                          style={{
                            borderColor: isActive
                              ? laneColor
                              : isHead
                                ? laneColor
                                : "hsl(var(--border))",
                            backgroundColor: isActive ? laneColor : "#1e1f29",
                            boxShadow: isActive
                              ? `0 0 8px ${laneColor}55`
                              : isHead
                                ? `0 0 4px ${laneColor}33`
                                : "none",
                          }}
                        >
                          <GitCommit
                            className="h-2.5 w-2.5"
                            style={{
                              color: isActive
                                ? "#1e1f29"
                                : isHead
                                  ? laneColor
                                  : "hsl(var(--muted-foreground))",
                            }}
                          />
                        </div>
                      )}
                    </div>

                    {/* ── Commit content ─────────────────────── */}
                    <div className="min-w-0 flex-1">
                      {/* Branch HEAD label */}
                      {headBranch && (
                        <div className="mb-1 flex items-center gap-1">
                          <span
                            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] font-medium"
                            style={{
                              backgroundColor: `${laneColor}22`,
                              color: laneColor,
                              border: `1px solid ${laneColor}44`,
                            }}
                          >
                            <GitBranch className="h-2.5 w-2.5" />
                            {headBranch.name}
                          </span>
                        </div>
                      )}

                      {/* SHA + timestamp row */}
                      <div className="flex items-center justify-between gap-2">
                        <code
                          className="font-mono text-[12px] font-medium"
                          style={{
                            color: isActive ? laneColor : "hsl(var(--foreground))",
                          }}
                        >
                          {c.sha.substring(0, 7)}
                        </code>
                        <span className="font-mono text-[10px] text-muted-foreground shrink-0">
                          {new Date(c.timestamp).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>

                      {/* Merge badge + message */}
                      <p className="mt-0.5 truncate text-[12.5px] text-muted-foreground group-hover:text-foreground/90">
                        {isMerge && (
                          <span className="mr-1.5 inline-flex items-center rounded bg-primary/15 px-1 py-0.5 font-mono text-[9px] font-bold text-primary">
                            MERGE
                          </span>
                        )}
                        {c.message}
                      </p>

                      {/* Changed files count */}
                      {c.deltas && c.deltas.length > 0 && (
                        <div className="mt-1 flex items-center gap-1.5 text-[10px] text-muted-foreground/70">
                          <span>
                            {c.deltas.length} file
                            {c.deltas.length !== 1 ? "s" : ""} changed
                          </span>
                        </div>
                      )}

                      {/* Author + restore row */}
                      <div className="mt-1.5 flex items-center gap-2">
                        <span className="text-[10px] text-muted-foreground">{c.author}</span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onRestore(c.sha);
                          }}
                          className="ml-auto inline-flex items-center gap-1 rounded border border-border bg-secondary/60 px-2 py-0.5 text-[10.5px] font-medium text-foreground/90 transition-colors hover:border-primary/60 hover:bg-primary/10 hover:text-primary"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Restore
                        </button>
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* ── Branch switcher footer ────────────────────────────── */}
      <div className="border-t border-sidebar-border">
        <BranchSwitcher
          branches={branches}
          activeBranchId={activeBranchId}
          onSwitch={onSwitchBranch}
          onCreate={onCreateBranch}
          onDelete={onDeleteBranch}
          currentHeadSha={currentHeadSha}
        />
      </div>
    </aside>
  );
}
