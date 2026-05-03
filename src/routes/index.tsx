import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { CommitSidebar } from "@/components/diffhub/CommitSidebar";
import { EditorPane } from "@/components/diffhub/EditorPane";
import { DiffViewer } from "@/components/diffhub/DiffViewer";
import { HEAD_CONTENT, MOCK_COMMITS, type Commit } from "@/lib/mock-commits";

export const Route = createFileRoute("/")({
  component: DiffHubApp,
});

function DiffHubApp() {
  const [commits, setCommits] = useState<Commit[]>(MOCK_COMMITS);
  const [content, setContent] = useState<string>(HEAD_CONTENT);
  const [activeSha, setActiveSha] = useState<string | null>(null);

  const activeCommit = commits.find((c) => c.sha === activeSha) ?? null;

  const handleCommit = (message: string) => {
    const sha = Math.random().toString(16).slice(2, 9);
    const now = new Date();
    const timestamp = now.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
    const previous = commits[0]?.newContent ?? HEAD_CONTENT;
    const newCommit: Commit = {
      sha,
      message,
      timestamp,
      author: "you",
      oldContent: previous,
      newContent: content,
    };
    setCommits([newCommit, ...commits]);
  };

  const handleRestore = (sha: string) => {
    const c = commits.find((x) => x.sha === sha);
    if (!c) return;
    setContent(c.newContent);
    setActiveSha(null);
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background text-foreground">
      <CommitSidebar
        commits={commits}
        activeSha={activeSha}
        onSelect={setActiveSha}
        onRestore={handleRestore}
      />
      <main className="flex min-w-0 flex-1 flex-col">
        {activeCommit ? (
          <DiffViewer commit={activeCommit} onBack={() => setActiveSha(null)} />
        ) : (
          <EditorPane
            value={content}
            onChange={setContent}
            onCommit={handleCommit}
          />
        )}
      </main>
    </div>
  );
}
