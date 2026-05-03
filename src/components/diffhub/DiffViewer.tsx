import { ArrowLeft, FileCode2 } from "lucide-react";
import { diffLines } from "diff";
import { useMemo } from "react";
import type { Commit } from "@/lib/mock-commits";

type Props = {
  commit: Commit;
  onBack: () => void;
};

type Row = {
  oldNo: number | null;
  newNo: number | null;
  oldText: string | null;
  newText: string | null;
  type: "equal" | "added" | "removed" | "changed";
};

function buildRows(oldText: string, newText: string): Row[] {
  const parts = diffLines(oldText, newText);
  const rows: Row[] = [];
  let oldNo = 1;
  let newNo = 1;

  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    const next = parts[i + 1];
    const lines = p.value.replace(/\n$/, "").split("\n");

    if (p.removed && next?.added) {
      const nextLines = next.value.replace(/\n$/, "").split("\n");
      const max = Math.max(lines.length, nextLines.length);
      for (let j = 0; j < max; j++) {
        rows.push({
          oldNo: lines[j] !== undefined ? oldNo++ : null,
          newNo: nextLines[j] !== undefined ? newNo++ : null,
          oldText: lines[j] ?? null,
          newText: nextLines[j] ?? null,
          type: "changed",
        });
      }
      i++; // consume next
    } else if (p.removed) {
      for (const line of lines) {
        rows.push({
          oldNo: oldNo++,
          newNo: null,
          oldText: line,
          newText: null,
          type: "removed",
        });
      }
    } else if (p.added) {
      for (const line of lines) {
        rows.push({
          oldNo: null,
          newNo: newNo++,
          oldText: null,
          newText: line,
          type: "added",
        });
      }
    } else {
      for (const line of lines) {
        rows.push({
          oldNo: oldNo++,
          newNo: newNo++,
          oldText: line,
          newText: line,
          type: "equal",
        });
      }
    }
  }
  return rows;
}

export function DiffViewer({ commit, onBack }: Props) {
  const rows = useMemo(
    () => buildRows(commit.oldContent, commit.newContent),
    [commit]
  );

  const stats = useMemo(() => {
    let added = 0;
    let removed = 0;
    for (const r of rows) {
      if (r.type === "added") added++;
      else if (r.type === "removed") removed++;
      else if (r.type === "changed") {
        if (r.oldText !== null) removed++;
        if (r.newText !== null) added++;
      }
    }
    return { added, removed };
  }, [rows]);

  return (
    <div className="flex h-full flex-1 flex-col bg-background">
      {/* Toolbar */}
      <div className="flex items-center gap-3 border-b border-border bg-gradient-surface px-5 py-3">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-md border border-border bg-secondary/60 px-3 py-1.5 text-[12px] font-medium text-foreground transition-colors hover:border-primary/60 hover:bg-primary/10 hover:text-primary"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Editor
        </button>

        <div className="ml-1 flex items-center gap-2 rounded-md border border-border bg-card px-2.5 py-1.5">
          <FileCode2 className="h-3.5 w-3.5 text-primary" />
          <span className="font-mono text-[12px] text-foreground">main.ts</span>
        </div>

        <div className="ml-2 flex items-center gap-2">
          <code className="rounded bg-card px-2 py-1 font-mono text-[11.5px] text-muted-foreground">
            {commit.sha}
          </code>
          <span className="text-[12px] text-muted-foreground">
            {commit.message}
          </span>
        </div>

        <div className="ml-auto flex items-center gap-3 font-mono text-[11.5px]">
          <span className="text-[color:var(--diff-added-fg)]">
            +{stats.added}
          </span>
          <span className="text-[color:var(--diff-removed-fg)]">
            −{stats.removed}
          </span>
        </div>
      </div>

      {/* Header row */}
      <div className="grid grid-cols-2 border-b border-border bg-sidebar text-[11px] uppercase tracking-wider text-muted-foreground">
        <div className="flex items-center gap-2 border-r border-border px-5 py-2">
          <span className="h-1.5 w-1.5 rounded-full bg-[color:var(--diff-removed-fg)]" />
          Old Version
        </div>
        <div className="flex items-center gap-2 px-5 py-2">
          <span className="h-1.5 w-1.5 rounded-full bg-[color:var(--diff-added-fg)]" />
          New Version
        </div>
      </div>

      {/* Diff body */}
      <div className="scrollbar-thin flex-1 overflow-auto font-mono text-[12.5px] leading-[1.55]">
        <div className="grid grid-cols-2">
          {rows.map((r, i) => {
            const leftBg =
              r.type === "removed" || (r.type === "changed" && r.oldText !== null)
                ? "bg-[color:var(--diff-removed-bg)]"
                : "";
            const rightBg =
              r.type === "added" || (r.type === "changed" && r.newText !== null)
                ? "bg-[color:var(--diff-added-bg)]"
                : "";
            const leftMark =
              r.type === "removed" || (r.type === "changed" && r.oldText !== null)
                ? "−"
                : " ";
            const rightMark =
              r.type === "added" || (r.type === "changed" && r.newText !== null)
                ? "+"
                : " ";

            return (
              <div key={i} className="contents">
                <div
                  className={`flex border-r border-border ${leftBg}`}
                >
                  <span className="w-10 select-none border-r border-border/60 px-2 text-right text-muted-foreground/70">
                    {r.oldNo ?? ""}
                  </span>
                  <span className="w-5 select-none text-center text-[color:var(--diff-removed-fg)]/80">
                    {r.oldText !== null ? leftMark : ""}
                  </span>
                  <pre className="flex-1 overflow-x-auto whitespace-pre px-2 text-foreground/90">
                    {r.oldText ?? ""}
                  </pre>
                </div>
                <div className={`flex ${rightBg}`}>
                  <span className="w-10 select-none border-r border-border/60 px-2 text-right text-muted-foreground/70">
                    {r.newNo ?? ""}
                  </span>
                  <span className="w-5 select-none text-center text-[color:var(--diff-added-fg)]/80">
                    {r.newText !== null ? rightMark : ""}
                  </span>
                  <pre className="flex-1 overflow-x-auto whitespace-pre px-2 text-foreground/90">
                    {r.newText ?? ""}
                  </pre>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
