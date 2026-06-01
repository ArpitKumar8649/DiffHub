import Editor, { type OnMount } from "@monaco-editor/react";
import { GitCommit, FileCode2, Check, Upload, FilePlus } from "lucide-react";
import { useState, useRef, useCallback } from "react";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

type Props = {
  value: string;
  onChange: (value: string) => void;
  onCommit: (message: string) => Promise<void>;
  activeFile: string;
  onFileUpload?: (name: string, content: string) => void;
};

const ACCEPTED_EXTENSIONS = [
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".py",
  ".go",
  ".rs",
  ".md",
  ".json",
  ".css",
  ".html",
  ".txt",
  ".yml",
  ".yaml",
  ".java",
  ".c",
  ".cpp",
  ".h",
  ".rb",
  ".php",
  ".swift",
];

function getLanguage(filename: string): string {
  const ext = "." + filename.split(".").pop()?.toLowerCase();
  const map: Record<string, string> = {
    ".ts": "typescript",
    ".tsx": "typescript",
    ".js": "javascript",
    ".jsx": "javascript",
    ".py": "python",
    ".go": "go",
    ".rs": "rust",
    ".md": "markdown",
    ".json": "json",
    ".css": "css",
    ".html": "html",
    ".yml": "yaml",
    ".yaml": "yaml",
    ".java": "java",
    ".c": "c",
    ".cpp": "cpp",
    ".h": "cpp",
    ".rb": "ruby",
    ".php": "php",
    ".swift": "swift",
  };
  return map[ext] ?? "plaintext";
}

export function EditorPane({ value, onChange, onCommit, activeFile, onFileUpload }: Props) {
  const [message, setMessage] = useState("");
  const [justCommitted, setJustCommitted] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const dragCounterRef = useRef(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isCommitModalOpen, setIsCommitModalOpen] = useState(false);

  // ── Commit handler ─────────────────────────────────────────
  const handleCommit = async () => {
    if (committing) return;
    const msg = message.trim() || "update: working changes";
    setCommitting(true);
    try {
      await onCommit(msg);
      setMessage("");
      setJustCommitted(true);
      setIsCommitModalOpen(false);
      setTimeout(() => setJustCommitted(false), 1400);
    } finally {
      setCommitting(false);
    }
  };

  // ── File reading utility ────────────────────────────────────
  const readFile = useCallback(
    (file: File) => {
      if (!onFileUpload) return;
      const ext = "." + file.name.split(".").pop()?.toLowerCase();
      if (!ACCEPTED_EXTENSIONS.includes(ext)) return;
      const reader = new FileReader();
      reader.onload = (e) => {
        const content = e.target?.result as string;
        onFileUpload(file.name, content);
      };
      reader.readAsText(file);
    },
    [onFileUpload],
  );

  // ── Drag-and-drop handlers ──────────────────────────────────
  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current++;
    if (e.dataTransfer.types.includes("Files")) {
      setIsDragOver(true);
    }
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current--;
    if (dragCounterRef.current === 0) {
      setIsDragOver(false);
    }
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = "copy";
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      dragCounterRef.current = 0;
      setIsDragOver(false);

      const files = Array.from(e.dataTransfer.files);
      if (files.length > 0 && onFileUpload) {
        // Load the first valid file dropped
        const validFile = files.find((f) => {
          const ext = "." + f.name.split(".").pop()?.toLowerCase();
          return ACCEPTED_EXTENSIONS.includes(ext);
        });
        if (validFile) readFile(validFile);
      }
    },
    [onFileUpload, readFile],
  );

  // ── Monaco mount ───────────────────────────────────────────
  const handleMount: OnMount = (editor, monaco) => {
    monaco.editor.defineTheme("diffhub-dark", {
      base: "vs-dark",
      inherit: true,
      rules: [],
      colors: {
        "editor.background": "#1e1f29",
        "editor.foreground": "#e5e7eb",
        "editorLineNumber.foreground": "#4b5161",
        "editorLineNumber.activeForeground": "#a5b4fc",
        "editor.lineHighlightBackground": "#262834",
        "editorCursor.foreground": "#8ab4ff",
        "editor.selectionBackground": "#3b3f55",
        "editorIndentGuide.background1": "#2a2c38",
        "editorGutter.background": "#1e1f29",
        "editorWidget.background": "#1e1f29",
        "dropdown.background": "#262834",
        "input.background": "#1e1f29",
      },
    });
    monaco.editor.setTheme("diffhub-dark");
    editor.focus();

    // Drag-and-drop onto Monaco editor surface
    editor.getDomNode()?.addEventListener("dragover", (e) => {
      e.preventDefault();
    });
    editor.getDomNode()?.addEventListener("drop", (e) => {
      e.preventDefault();
      const files = Array.from((e as DragEvent).dataTransfer?.files ?? []);
      if (files.length > 0 && onFileUpload) readFile(files[0]);
    });
  };

  const language = getLanguage(activeFile);
  const displayName = activeFile.split("/").pop() ?? activeFile;

  return (
    <div
      className={cn(
        "relative flex h-full flex-1 flex-col bg-background transition-colors duration-150",
        isDragOver && "ring-2 ring-inset ring-primary/60",
      )}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      {/* ── Drag overlay ─────────────────────────────────── */}
      {isDragOver && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-background/80 backdrop-blur-sm">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-dashed border-primary bg-primary/10">
            <FilePlus className="h-8 w-8 text-primary" />
          </div>
          <p className="font-mono text-[13px] font-medium text-primary">Drop to open file</p>
          <p className="font-mono text-[11px] text-muted-foreground">
            {ACCEPTED_EXTENSIONS.slice(0, 6).join(" ")} and more
          </p>
        </div>
      )}

      {/* ── Toolbar ──────────────────────────────────────── */}
      <div className="flex items-center gap-2 border-b border-border bg-gradient-surface px-4 py-2.5 overflow-x-auto whitespace-nowrap scrollbar-thin">
        {/* Active file tab */}
        <div className="flex items-center gap-2 rounded-md border border-border bg-card px-2.5 py-1.5">
          <FileCode2 className="h-3.5 w-3.5 text-primary shrink-0" />
          <span
            className="max-w-[160px] truncate font-mono text-[12px] text-foreground"
            title={activeFile}
          >
            {displayName}
          </span>
          <span className="shrink-0 text-[10px] text-muted-foreground/60">{language}</span>
        </div>

        {/* Upload button */}
        <button
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-1.5 rounded-md border border-border bg-secondary/60 px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:border-primary/50 hover:bg-primary/10 hover:text-primary"
          title="Upload file or drag and drop"
        >
          <Upload className="h-3 w-3" />
          Upload
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept={ACCEPTED_EXTENSIONS.join(",")}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) readFile(file);
            e.target.value = "";
          }}
        />

        <div className="flex-1" />

        {/* Commit button / Modal Trigger */}
        <Dialog open={isCommitModalOpen} onOpenChange={setIsCommitModalOpen}>
          <DialogTrigger asChild>
            <button
              disabled={committing || justCommitted}
              className="group relative inline-flex shrink-0 items-center gap-2 overflow-hidden rounded-md bg-gradient-primary px-4 py-2 text-[12.5px] font-semibold text-primary-foreground shadow-glow transition-transform hover:-translate-y-px active:translate-y-0 disabled:opacity-60"
            >
              <span className="absolute inset-0 -translate-x-full bg-white/15 transition-transform duration-500 group-hover:translate-x-full" />
              {justCommitted ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Committed
                </>
              ) : (
                <>
                  <GitCommit className="h-3.5 w-3.5" />
                  Commit
                </>
              )}
            </button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md bg-background border-border">
            <DialogHeader>
              <DialogTitle className="text-foreground">Commit Changes</DialogTitle>
            </DialogHeader>
            <div className="flex flex-col gap-4 py-4">
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) handleCommit();
                }}
                placeholder="Enter commit message... (Cmd/Ctrl + Enter to submit)"
                className="min-h-[100px] w-full rounded-md border border-border bg-input/60 p-3 font-mono text-[13px] text-foreground placeholder:text-muted-foreground/70 focus:border-primary/60 focus:outline-none focus:ring-2 focus:ring-ring/30 resize-y"
                autoFocus
              />
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setIsCommitModalOpen(false)}
                className="text-foreground border-border hover:bg-secondary/60"
              >
                Cancel
              </Button>
              <Button
                onClick={handleCommit}
                disabled={committing}
                className="bg-primary text-primary-foreground hover:bg-primary/90"
              >
                {committing ? "Committing..." : "Commit"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* ── Monaco Editor ────────────────────────────────── */}
      <div className="relative flex-1 overflow-hidden">
        <Editor
          height="100%"
          language={language}
          value={value}
          onChange={(v) => onChange(v ?? "")}
          onMount={handleMount}
          theme="diffhub-dark"
          options={{
            fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
            fontSize: 13.5,
            fontLigatures: true,
            minimap: { enabled: false },
            smoothScrolling: true,
            cursorBlinking: "smooth",
            cursorSmoothCaretAnimation: "on",
            renderLineHighlight: "all",
            scrollBeyondLastLine: false,
            padding: { top: 16, bottom: 16 },
            tabSize: 2,
            wordWrap: "off",
            scrollbar: {
              verticalScrollbarSize: 8,
              horizontalScrollbarSize: 8,
            },
            suggest: { showIcons: true },
            quickSuggestions: false,
            renderWhitespace: "selection",
          }}
        />
      </div>

      {/* ── Status bar ───────────────────────────────────── */}
      <div className="flex items-center justify-between border-t border-border bg-sidebar px-4 py-1 font-mono text-[11px] text-muted-foreground overflow-x-auto whitespace-nowrap scrollbar-thin">
        <div className="flex items-center gap-4 shrink-0">
          <span className="text-primary">
            ● {activeFile.split("/").slice(0, -1).join("/") || "root"}
          </span>
          <span>{language}</span>
          <span>UTF-8</span>
        </div>
        <div className="flex items-center gap-4">
          <span
            className="cursor-pointer text-muted-foreground/60 hover:text-muted-foreground"
            title="Drag & drop files to open"
          >
            ⇥ drag to open
          </span>
          <span>Spaces: 2</span>
          <span>LF</span>
        </div>
      </div>
    </div>
  );
}
