import { GitBranch, GitCommit, RotateCcw } from "lucide-react";
import type { Commit, Branch } from "@/lib/types";
import { cn } from "@/lib/utils";
import { BranchSwitcher } from "./BranchSwitcher";

type Props = {
  commits: Commit[];
  activeSha: string | null;
  onSelect: (sha: string) => void;
  onRestore: (sha: string) => void;
  // New branch props
  branches: Branch[];
  activeBranchId: string | null;
  onSwitchBranch: (branch: Branch) => void;
  onCreateBranch: (name: string) => void;
  onDeleteBranch: (branchId: string) => void;
  currentHeadSha: string | null;
};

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
}: Props) {
  const activeBranch = branches.find((b) => b.id === activeBranchId);

  return (
    <aside className="flex h-full w-80 flex-col border-r border-sidebar-border bg-sidebar">
      <div className="flex items-center gap-2 border-b border-sidebar-border px-5 py-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-gradient-primary shadow-glow">
          <GitBranch className="h-4 w-4 text-primary-foreground" />
        </div>
        <div>
          <h1 className="text-sm font-semibold tracking-tight text-sidebar-foreground">DiffHub</h1>
          <p className="text-[11px] text-muted-foreground">
            {activeBranch?.name ?? "main"} · timeline
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between px-5 py-3 text-[11px] uppercase tracking-wider text-muted-foreground">
        <span>History</span>
        <span>{commits.length} commits</span>
      </div>

      <div className="scrollbar-thin relative flex-1 overflow-y-auto px-3 pb-6">
        {/* timeline rail */}
        <div className="absolute left-[26px] top-1 bottom-6 w-px bg-border" />

        <ul className="space-y-1">
          {commits.map((c) => {
            const isActive = c.sha === activeSha;
            return (
              <li key={c.sha} className="relative">
                <button
                  onClick={() => onSelect(c.sha)}
                  className={cn(
                    "group relative flex w-full items-start gap-3 rounded-md px-2 py-2.5 text-left transition-colors",
                    isActive ? "bg-accent/60" : "hover:bg-accent/30",
                  )}
                >
                  <div
                    className={cn(
                      "z-10 mt-0.5 flex h-5 w-5 items-center justify-center rounded-full border bg-sidebar transition-colors",
                      isActive
                        ? "border-primary text-primary shadow-glow"
                        : "border-border text-muted-foreground group-hover:border-primary/50",
                    )}
                  >
                    <GitCommit className="h-3 w-3" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <code className="font-mono text-[12px] font-medium text-foreground">
                        {c.sha.substring(0, 7)}
                      </code>
                      <span className="font-mono text-[10px] text-muted-foreground">
                        {new Date(c.timestamp).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[12.5px] text-muted-foreground group-hover:text-foreground/90">
                      {c.message}
                    </p>

                    <div className="mt-2 flex items-center gap-2">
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
      </div>

      {/* Branch switcher — replaces hardcoded footer */}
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
