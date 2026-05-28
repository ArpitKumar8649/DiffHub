import { useState } from "react";
import { Check, Edit3, ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";
import type { MergeConflict } from "@/lib/types";

interface Props {
  conflict: MergeConflict;
  filePath: string;
  index: number;
  resolution: "ours" | "theirs" | "custom" | null;
  onResolve: (choice: "ours" | "theirs" | "custom", customLines?: string[]) => void;
}

export function ConflictBlock({ conflict, filePath, index, resolution, onResolve }: Props) {
  const [showBase, setShowBase] = useState(false);
  const [customMode, setCustomMode] = useState(false);
  const [customText, setCustomText] = useState(conflict.oursLines.join("\n"));

  const isResolved = resolution !== null;

  return (
    <div
      className={cn(
        "rounded-md border font-mono text-[12px] overflow-hidden transition-colors",
        isResolved ? "border-border opacity-70" : "border-yellow-500/40",
      )}
    >
      {/* Conflict header */}
      <div className="flex items-center gap-3 border-b border-border bg-card px-4 py-2">
        <div
          className={cn(
            "h-2 w-2 rounded-full",
            isResolved ? "bg-[color:var(--diff-added-fg)]" : "bg-yellow-400",
          )}
        />
        <span className="text-[11px] text-muted-foreground">
          Conflict #{index + 1} · lines {conflict.baseStart + 1}–{conflict.baseEnd}
        </span>
        {isResolved && (
          <span className="ml-1 text-[11px] text-[color:var(--diff-added-fg)]">
            ✓ Resolved ({resolution})
          </span>
        )}

        {/* Toggle base view */}
        <button
          onClick={() => setShowBase((v) => !v)}
          className="ml-auto flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground"
        >
          {showBase ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          Base
        </button>
      </div>

      {/* Base version (collapsible) */}
      {showBase && (
        <div className="border-b border-border bg-card/50 px-4 py-2">
          <div className="mb-1 text-[10px] uppercase tracking-wider text-muted-foreground">
            Common Ancestor
          </div>
          {conflict.baseLines.length > 0 ? (
            conflict.baseLines.map((line, i) => (
              <div key={i} className="text-muted-foreground/80">
                {line || " "}
              </div>
            ))
          ) : (
            <div className="italic text-muted-foreground/60">(file did not exist)</div>
          )}
        </div>
      )}

      {/* Two-panel comparison */}
      {!customMode && (
        <div className="grid grid-cols-2">
          {/* Ours panel */}
          <div
            className={cn(
              "border-r border-border",
              resolution === "ours" && "bg-[color:var(--diff-added-bg)]/30",
            )}
          >
            <div className="flex items-center justify-between border-b border-border/60 px-3 py-1.5">
              <span className="text-[10px] uppercase tracking-wider text-[color:var(--diff-added-fg)]">
                ◀ Ours (HEAD)
              </span>
              <button
                onClick={() => onResolve("ours")}
                className={cn(
                  "flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-medium transition-colors",
                  resolution === "ours"
                    ? "bg-[color:var(--diff-added-fg)] text-white"
                    : "border border-[color:var(--diff-added-fg)]/40 text-[color:var(--diff-added-fg)] hover:bg-[color:var(--diff-added-bg)]",
                )}
              >
                {resolution === "ours" && <Check className="h-3 w-3" />}
                Keep Ours
              </button>
            </div>
            <div className="px-3 py-2">
              {conflict.oursLines.map((line, i) => (
                <div key={i} className="text-[color:var(--diff-added-fg)]/90">
                  <span className="mr-2 select-none text-muted-foreground/50">+</span>
                  {line || " "}
                </div>
              ))}
            </div>
          </div>

          {/* Theirs panel */}
          <div className={cn(resolution === "theirs" && "bg-[color:var(--diff-removed-bg)]/30")}>
            <div className="flex items-center justify-between border-b border-border/60 px-3 py-1.5">
              <span className="text-[10px] uppercase tracking-wider text-[color:var(--diff-removed-fg)]">
                Theirs (incoming) ▶
              </span>
              <button
                onClick={() => onResolve("theirs")}
                className={cn(
                  "flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-medium transition-colors",
                  resolution === "theirs"
                    ? "bg-[color:var(--diff-removed-fg)] text-white"
                    : "border border-[color:var(--diff-removed-fg)]/40 text-[color:var(--diff-removed-fg)] hover:bg-[color:var(--diff-removed-bg)]",
                )}
              >
                {resolution === "theirs" && <Check className="h-3 w-3" />}
                Keep Theirs
              </button>
            </div>
            <div className="px-3 py-2">
              {conflict.theirsLines.map((line, i) => (
                <div key={i} className="text-[color:var(--diff-removed-fg)]/90">
                  <span className="mr-2 select-none text-muted-foreground/50">+</span>
                  {line || " "}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Custom edit mode */}
      {customMode && (
        <div className="border-t border-border p-3">
          <div className="mb-2 text-[10px] uppercase tracking-wider text-muted-foreground">
            Custom Resolution
          </div>
          <textarea
            value={customText}
            onChange={(e) => setCustomText(e.target.value)}
            rows={Math.max(3, conflict.oursLines.length + 2)}
            className="w-full rounded border border-border bg-input/60 px-3 py-2 font-mono text-[12px] text-foreground focus:border-primary/60 focus:outline-none focus:ring-1 focus:ring-ring/30"
          />
          <div className="mt-2 flex gap-2">
            <button
              onClick={() => {
                onResolve("custom", customText.split("\n"));
                setCustomMode(false);
              }}
              className="flex items-center gap-1 rounded bg-primary px-3 py-1 text-[11px] font-medium text-primary-foreground"
            >
              <Check className="h-3 w-3" />
              Apply Custom
            </button>
            <button
              onClick={() => setCustomMode(false)}
              className="rounded border border-border px-3 py-1 text-[11px] text-muted-foreground hover:text-foreground"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Footer actions */}
      {!customMode && (
        <div className="flex items-center border-t border-border/60 px-3 py-1.5">
          <button
            onClick={() => setCustomMode(true)}
            className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground"
          >
            <Edit3 className="h-3 w-3" />
            Edit manually
          </button>
        </div>
      )}
    </div>
  );
}
