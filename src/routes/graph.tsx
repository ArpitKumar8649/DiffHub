import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { CommitGraph } from "@/components/diffhub/CommitGraph";
import { GCPanel } from "@/components/diffhub/GCPanel";
import { useDAG } from "@/hooks/useBranch";
import { useState } from "react";

export const Route = createFileRoute("/graph")({
  component: GraphPage,
});

const REPO_NAME = "diffhub-demo";

function GraphPage() {
  const { data: dag, isLoading } = useDAG(REPO_NAME);
  const [activeSha, setActiveSha] = useState<string | null>(null);

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <p className="font-mono text-sm text-muted-foreground">Loading commit graph...</p>
      </div>
    );
  }

  const activeCommit = dag?.commits.find((c) => c.sha === activeSha);

  return (
    <div className="flex h-screen flex-col bg-background text-foreground">
      {/* Toolbar */}
      <div className="flex items-center gap-4 border-b border-border bg-sidebar px-5 py-3">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 rounded-md border border-border bg-secondary/60 px-3 py-1.5 text-[12px] font-medium text-foreground transition-colors hover:border-primary/60 hover:bg-primary/10 hover:text-primary"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Editor
        </Link>
        <span className="font-mono text-[12px] text-muted-foreground">
          Commit Graph · {dag?.commits.length ?? 0} commits · {dag?.branches.length ?? 0} branches
        </span>
        {activeCommit && (
          <div className="ml-auto flex items-center gap-3 font-mono text-[11px]">
            <code className="rounded bg-card px-2 py-1 text-primary">
              {activeCommit.sha.slice(0, 7)}
            </code>
            <span className="text-muted-foreground">{activeCommit.message}</span>
          </div>
        )}
      </div>

      {/* Main content with GC sidebar */}
      <div className="flex flex-1 overflow-hidden">
        <div className="flex-1 overflow-hidden">
          {dag && (
            <CommitGraph
              commits={dag.commits}
              branches={dag.branches}
              activeSha={activeSha}
              onSelectCommit={setActiveSha}
            />
          )}
        </div>

        {/* GC sidebar */}
        <div className="w-72 shrink-0 overflow-y-auto border-l border-border bg-sidebar p-4">
          <GCPanel />
        </div>
      </div>
    </div>
  );
}
