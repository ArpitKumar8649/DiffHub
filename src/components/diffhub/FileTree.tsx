import { File, FolderOpen, Circle } from "lucide-react";
import { cn } from "@/lib/utils";

export interface FileEntry {
  path: string;
  changeType?: "added" | "modified" | "deleted" | "unchanged";
}

type TreeItem =
  | { kind: "file"; name: string; path: string; changeType: FileEntry["changeType"] }
  | { kind: "dir"; name: string; path: string; children: TreeItem[] };

function buildDisplayTree(files: FileEntry[]): TreeItem[] {
  const root: TreeItem[] = [];

  for (const file of files) {
    const parts = file.path.split("/");
    let current = root;

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      const isLast = i === parts.length - 1;

      if (isLast) {
        current.push({
          kind: "file",
          name: part,
          path: file.path,
          changeType: file.changeType,
        });
      } else {
        let dir = current.find(
          (item): item is TreeItem & { kind: "dir" } => item.kind === "dir" && item.name === part,
        );
        if (!dir) {
          dir = { kind: "dir", name: part, path: parts.slice(0, i + 1).join("/"), children: [] };
          current.push(dir);
        }
        current = dir.children;
      }
    }
  }

  return root;
}

const changeColors: Record<NonNullable<FileEntry["changeType"]>, string> = {
  added: "text-[color:var(--diff-added-fg)]",
  modified: "text-yellow-400",
  deleted: "text-[color:var(--diff-removed-fg)] line-through opacity-60",
  unchanged: "text-muted-foreground",
};

interface TreeNodeProps {
  item: TreeItem;
  activePath: string | null;
  onSelect: (path: string) => void;
  depth: number;
}

function TreeNodeItem({ item, activePath, onSelect, depth }: TreeNodeProps) {
  const indent = depth * 12;

  if (item.kind === "dir") {
    const hasChangedChild = item.children.some(
      (c) => c.kind === "file" && c.changeType && c.changeType !== "unchanged",
    );
    return (
      <div>
        <div
          className="flex items-center gap-1.5 px-2 py-1 text-[12px] text-muted-foreground"
          style={{ paddingLeft: `${8 + indent}px` }}
        >
          <FolderOpen className="h-3.5 w-3.5 shrink-0 text-primary/60" />
          <span>{item.name}</span>
          {hasChangedChild && (
            <Circle className="ml-auto h-1.5 w-1.5 fill-yellow-400 text-yellow-400" />
          )}
        </div>
        {item.children.map((child, i) => (
          <TreeNodeItem
            key={i}
            item={child}
            activePath={activePath}
            onSelect={onSelect}
            depth={depth + 1}
          />
        ))}
      </div>
    );
  }

  const isActive = item.path === activePath;
  const colorClass = changeColors[item.changeType ?? "unchanged"];

  return (
    <button
      onClick={() => onSelect(item.path)}
      className={cn(
        "flex w-full items-center gap-1.5 rounded-sm px-2 py-1 text-left text-[12px] transition-colors",
        isActive ? "bg-accent/60 text-foreground" : "hover:bg-accent/30",
        !isActive && colorClass,
      )}
      style={{ paddingLeft: `${8 + indent}px` }}
    >
      <File className="h-3.5 w-3.5 shrink-0 text-muted-foreground/70" />
      <span className="truncate">{item.name}</span>
      {item.changeType && item.changeType !== "unchanged" && (
        <span className={cn("ml-auto text-[10px] font-medium", colorClass)}>
          {item.changeType === "added" ? "A" : item.changeType === "modified" ? "M" : "D"}
        </span>
      )}
    </button>
  );
}

interface Props {
  files: FileEntry[];
  activePath: string | null;
  onSelect: (path: string) => void;
}

export function FileTree({ files, activePath, onSelect }: Props) {
  const tree = buildDisplayTree(files);

  return (
    <div className="flex flex-col">
      <div className="px-4 py-2 text-[11px] uppercase tracking-wider text-muted-foreground">
        Files
      </div>
      <div className="pb-2">
        {tree.map((item, i) => (
          <TreeNodeItem key={i} item={item} activePath={activePath} onSelect={onSelect} depth={0} />
        ))}
      </div>
    </div>
  );
}
