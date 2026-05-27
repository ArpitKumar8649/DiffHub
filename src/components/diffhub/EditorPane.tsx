import Editor, { type OnMount } from "@monaco-editor/react";
import { GitCommit, FileCode2, Check } from "lucide-react";
import { useState } from "react";

type Props = {
  value: string;
  onChange: (value: string) => void;
  onCommit: (message: string) => void;
};

export function EditorPane({ value, onChange, onCommit }: Props) {
  const [message, setMessage] = useState("");
  const [justCommitted, setJustCommitted] = useState(false);
  const [isCommitting, setIsCommitting] = useState(false);

  const handleCommit = async () => {
    if (isCommitting) return;
    setIsCommitting(true);
    try {
      const msg = message.trim() || "update: working changes";
      await onCommit(msg);
      setMessage("");
      setJustCommitted(true);
      setTimeout(() => setJustCommitted(false), 1400);
    } finally {
      setIsCommitting(false);
    }
  };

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
      },
    });
    monaco.editor.setTheme("diffhub-dark");
    editor.focus();
  };

  return (
    <div className="flex h-full flex-1 flex-col bg-background">
      {/* Toolbar */}
      <div className="flex items-center gap-3 border-b border-border bg-gradient-surface px-5 py-3">
        <div className="flex items-center gap-2 rounded-md border border-border bg-card px-2.5 py-1.5">
          <FileCode2 className="h-3.5 w-3.5 text-primary" />
          <span className="font-mono text-[12px] text-foreground">main.ts</span>
        </div>

        <div className="ml-2 flex flex-1 items-center gap-2">
          <input
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) handleCommit();
            }}
            placeholder="Commit message…"
            className="h-9 w-full max-w-md rounded-md border border-border bg-input/60 px-3 font-mono text-[12.5px] text-foreground placeholder:text-muted-foreground/70 focus:border-primary/60 focus:outline-none focus:ring-2 focus:ring-ring/30"
          />
        </div>

        <button
          onClick={handleCommit}
          disabled={isCommitting}
          className="group relative inline-flex items-center gap-2 overflow-hidden rounded-md bg-gradient-primary px-4 py-2 text-[12.5px] font-semibold text-primary-foreground shadow-glow transition-transform hover:-translate-y-px active:translate-y-0 disabled:opacity-70"
        >
          <span className="absolute inset-0 -translate-x-full bg-white/15 transition-transform duration-500 group-hover:translate-x-full" />
          {justCommitted ? (
            <>
              <Check className="h-3.5 w-3.5" />
              Committed
            </>
          ) : isCommitting ? (
            <>
              <GitCommit className="h-3.5 w-3.5 animate-spin" />
              Committing...
            </>
          ) : (
            <>
              <GitCommit className="h-3.5 w-3.5" />
              Commit Changes
            </>
          )}
          <kbd className="ml-1 hidden rounded border border-white/20 bg-black/20 px-1.5 py-0.5 font-mono text-[10px] text-white/80 sm:inline">
            ⌘↵
          </kbd>
        </button>
      </div>

      {/* Editor */}
      <div className="relative flex-1 overflow-hidden">
        <Editor
          height="100%"
          defaultLanguage="typescript"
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
            scrollbar: { verticalScrollbarSize: 10, horizontalScrollbarSize: 10 },
          }}
        />
      </div>

      {/* Status bar */}
      <div className="flex items-center justify-between border-t border-border bg-sidebar px-5 py-1.5 font-mono text-[11px] text-muted-foreground">
        <div className="flex items-center gap-4">
          <span className="text-primary">● main</span>
          <span>TypeScript</span>
          <span>UTF-8</span>
        </div>
        <div className="flex items-center gap-4">
          <span>Spaces: 2</span>
          <span>LF</span>
        </div>
      </div>
    </div>
  );
}
