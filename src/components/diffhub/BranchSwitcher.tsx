import { useState } from "react";
import { GitBranch, Plus, Check, ChevronDown, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Branch } from "@/lib/types";

interface Props {
  branches: Branch[];
  activeBranchId: string | null;
  onSwitch: (branch: Branch) => void;
  onCreate: (name: string) => void;
  onDelete: (branchId: string) => void;
  currentHeadSha: string | null;
}

export function BranchSwitcher({
  branches,
  activeBranchId,
  onSwitch,
  onCreate,
  onDelete,
  currentHeadSha,
}: Props) {
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");

  const activeBranch = branches.find((b) => b.id === activeBranchId);

  const handleCreate = () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    onCreate(trimmed);
    setNewName("");
    setCreating(false);
    setOpen(false);
  };

  return (
    <div className="relative">
      {/* Trigger */}
      <button
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center gap-2 px-5 py-3 text-left transition-colors hover:bg-accent/20"
      >
        <GitBranch className="h-3.5 w-3.5 text-primary" />
        <span className="font-mono text-[11px] text-foreground">
          {activeBranch?.name ?? "main"}
        </span>
        <ChevronDown
          className={cn(
            "ml-auto h-3 w-3 text-muted-foreground transition-transform",
            open && "rotate-180",
          )}
        />
      </button>

      {/* Dropdown */}
      {open && (
        <div className="absolute bottom-full left-0 right-0 z-50 mb-1 rounded-md border border-border bg-card shadow-lg">
          {/* Branch list */}
          <div className="max-h-48 overflow-y-auto py-1">
            {branches.map((branch) => (
              <div
                key={branch.id}
                className="group flex items-center gap-2 px-3 py-2 hover:bg-accent/30"
              >
                <button
                  className="flex flex-1 items-center gap-2 text-left"
                  onClick={() => {
                    onSwitch(branch);
                    setOpen(false);
                  }}
                >
                  <GitBranch
                    className={cn(
                      "h-3 w-3 shrink-0",
                      branch.id === activeBranchId ? "text-primary" : "text-muted-foreground",
                    )}
                  />
                  <span
                    className={cn(
                      "font-mono text-[12px]",
                      branch.id === activeBranchId ? "text-primary" : "text-foreground",
                    )}
                  >
                    {branch.name}
                  </span>
                  {branch.id === activeBranchId && (
                    <Check className="ml-auto h-3 w-3 text-primary" />
                  )}
                </button>

                {/* Delete button — hidden unless hovered, never shown for main */}
                {branch.name !== "main" && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(branch.id);
                      setOpen(false);
                    }}
                    className="hidden h-5 w-5 items-center justify-center rounded text-muted-foreground hover:text-destructive group-hover:flex"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* Divider */}
          <div className="border-t border-border" />

          {/* New branch form */}
          {creating ? (
            <div className="flex items-center gap-2 px-3 py-2">
              <input
                autoFocus
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleCreate();
                  if (e.key === "Escape") {
                    setCreating(false);
                    setNewName("");
                  }
                }}
                placeholder="branch-name"
                className="h-7 flex-1 rounded border border-border bg-input/60 px-2 font-mono text-[12px] text-foreground placeholder:text-muted-foreground/60 focus:border-primary/60 focus:outline-none"
              />
              <button
                onClick={handleCreate}
                className="rounded bg-primary px-2 py-1 text-[11px] font-medium text-primary-foreground"
              >
                Create
              </button>
            </div>
          ) : (
            <button
              onClick={() => setCreating(true)}
              className="flex w-full items-center gap-2 px-3 py-2 text-[12px] text-muted-foreground hover:bg-accent/30 hover:text-foreground"
            >
              <Plus className="h-3.5 w-3.5" />
              New branch from{" "}
              <code className="font-mono text-[11px]">
                {activeBranch?.headSha?.slice(0, 7) ?? "HEAD"}
              </code>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
