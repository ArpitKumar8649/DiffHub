import { ArrowLeft, FileCode2, FilePlus, FileMinus, FileSignature } from "lucide-react";
import { useMemo, useState } from "react";
import type { CommitWithContent } from "@/lib/types";
import { myersDiff } from "@/lib/myers";

type Props = {
  commit: CommitWithContent;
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
  const oldLines = oldText.split("\n");
  const newLines = newText.split("\n");
  const diffs = myersDiff(oldLines, newLines);

  const rows: Row[] = [];
  let oldNo = 1;
  let newNo = 1;

  for (let i = 0; i < diffs.length; i++) {
    const diff = diffs[i];

    if (diff.type === "keep") {
      rows.push({
        oldNo: oldNo++,
        newNo: newNo++,
        oldText: diff.text,
        newText: diff.text,
        type: "equal",
      });
    } else if (diff.type === "delete") {
      // Check if the next operation is an insert (this is a "change")
      const nextDiff = diffs[i + 1];
      if (nextDiff && nextDiff.type === "insert") {
        rows.push({
          oldNo: oldNo++,
          newNo: newNo++,
          oldText: diff.text,
          newText: nextDiff.text,
          type: "changed",
        });
        i++; // Skip the next insert since we handled it
      } else {
        rows.push({
          oldNo: oldNo++,
          newNo: null,
          oldText: diff.text,
          newText: null,
          type: "removed",
        });
      }
    } else if (diff.type === "insert") {
      rows.push({
        oldNo: null,
        newNo: newNo++,
        oldText: null,
        newText: diff.text,
        type: "added",
      });
    }
  }
  return rows;
}

export function DiffViewer({ commit, onBack }: Props) {
  const [activeFileIndex, setActiveFileIndex] = useState(0);

  const activeDelta = commit.deltas[activeFileIndex];
  const oldContent = activeDelta?.oldContent ?? "";
  const newContent = activeDelta?.newContent ?? "";

  const rows = useMemo(() => {
    return buildRows(oldContent, newContent);
  }, [oldContent, newContent]);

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
    <div className="flex h-full flex-1 flex-col bg-background min-w-0">
      {/* Toolbar */}
      <div className="flex items-center gap-3 border-b border-border bg-gradient-surface px-5 py-3 overflow-x-auto whitespace-nowrap scrollbar-thin">
        <button
          onClick={onBack}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-border bg-secondary/60 px-3 py-1.5 text-[12px] font-medium text-foreground transition-colors hover:border-primary/60 hover:bg-primary/10 hover:text-primary"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Editor
        </button>

        <div className="ml-1 flex items-center gap-2 rounded-md border border-border bg-card px-2.5 py-1.5">
          <FileCode2 className="h-3.5 w-3.5 text-primary shrink-0" />
          <span className="font-mono text-[12px] text-foreground truncate max-w-[200px]">
            {activeDelta?.filePath ?? "unknown"}
          </span>
        </div>

        <div className="ml-2 flex items-center gap-2 shrink-0">
          <code className="rounded bg-card px-2 py-1 font-mono text-[11.5px] text-muted-foreground">
            {commit.sha.substring(0, 7)}
          </code>
          <span className="text-[12px] text-muted-foreground truncate max-w-[200px]">
            {commit.message}
          </span>
        </div>

        <div className="ml-auto flex items-center gap-3 font-mono text-[11.5px] shrink-0">
          <span className="text-[color:var(--diff-added-fg)]">+{stats.added}</span>
          <span className="text-[color:var(--diff-removed-fg)]">−{stats.removed}</span>
        </div>
      </div>

      {/* File Tabs Strip */}
      {commit.deltas.length > 1 && (
        <div className="flex border-b border-border bg-card overflow-x-auto scrollbar-thin px-2">
          {commit.deltas.map((delta, idx) => {
            const isAdded = !delta.oldContent && !!delta.newContent;
            const isRemoved = !!delta.oldContent && !delta.newContent;
            const isModified = !!delta.oldContent && !!delta.newContent;

            return (
              <button
                key={delta.id}
                onClick={() => setActiveFileIndex(idx)}
                className={`flex items-center gap-2 px-4 py-2 border-b-2 text-[12px] font-mono transition-colors whitespace-nowrap ${
                  activeFileIndex === idx
                    ? "border-primary text-foreground bg-secondary/20"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:bg-secondary/10"
                }`}
              >
                {isAdded && <FilePlus className="h-3 w-3 text-emerald-500" />}
                {isRemoved && <FileMinus className="h-3 w-3 text-red-500" />}
                {isModified && <FileSignature className="h-3 w-3 text-yellow-500" />}
                {delta.filePath.split("/").pop()}
              </button>
            );
          })}
        </div>
      )}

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
              r.type === "removed" || (r.type === "changed" && r.oldText !== null) ? "−" : " ";
            const rightMark =
              r.type === "added" || (r.type === "changed" && r.newText !== null) ? "+" : " ";

            return (
              <div key={i} className="contents">
                <div className={`flex border-r border-border ${leftBg}`}>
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
