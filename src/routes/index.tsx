import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { CommitSidebar } from "@/components/diffhub/CommitSidebar";
import { EditorPane } from "@/components/diffhub/EditorPane";
import { DiffViewer } from "@/components/diffhub/DiffViewer";
import { HEAD_CONTENT, MOCK_COMMITS, type Commit } from "@/lib/mock-commits";
import { generateDelta, applyDelta } from "@/lib/myers";

export const Route = createFileRoute("/")({
  component: DiffHubApp,
});

function reconstructTextForCommit(commits: Commit[], targetSha: string | null): string {
  if (!targetSha) return ""; // For initial commit's parent, return empty string

  // Find the target commit index
  const targetIndex = commits.findIndex((c) => c.sha === targetSha);
  if (targetIndex === -1) return HEAD_CONTENT;

  // Find the initial commit (the one with .content)
  const initialCommitIndex = commits.findIndex((c) => c.content !== undefined);
  if (initialCommitIndex === -1) return ""; // Should not happen in a valid repo

  let currentText = commits[initialCommitIndex].content!;

  // Apply deltas chronologically from the commit AFTER the initial commit up to the target commit
  for (let i = initialCommitIndex - 1; i >= targetIndex; i--) {
    const commit = commits[i];
    if (commit.deltas) {
      currentText = applyDelta(currentText, commit.deltas);
    }
  }

  return currentText;
}

// Basic SHA-256 implementation using Web Crypto API
async function generateSHA256(message: string): Promise<string> {
  const msgBuffer = new TextEncoder().encode(message);
  const hashBuffer = await window.crypto.subtle.digest("SHA-256", msgBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
  return hashHex.slice(0, 7); // Use short SHA
}

function DiffHubApp() {
  const [commits, setCommits] = useState<Commit[]>(MOCK_COMMITS);
  const [content, setContent] = useState<string>(HEAD_CONTENT);
  const [activeSha, setActiveSha] = useState<string | null>(null);

  const activeCommit = commits.find((c) => c.sha === activeSha) ?? null;

  let oldText = "";
  let newText = "";
  if (activeCommit) {
    const commitIndex = commits.findIndex((c) => c.sha === activeCommit.sha);
    const parentCommitSha = commits[commitIndex + 1]?.sha ?? null;
    oldText = reconstructTextForCommit(commits, parentCommitSha);
    newText = reconstructTextForCommit(commits, activeCommit.sha);
  }

  const handleCommit = async (message: string) => {
    // 1. Reconstruct the previous commit's text (which is HEAD of the commits array)
    const previousText = reconstructTextForCommit(commits, commits[0]?.sha ?? null);

    // 2. Generate deltas between previous text and current editor content
    const deltas = generateDelta(previousText, content);

    // 3. Generate a real SHA-256 hash
    const now = new Date();
    const timestamp = now.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });

    const dataToHash = `${message}-${timestamp}-${JSON.stringify(deltas)}-${commits[0]?.sha ?? ""}`;
    const sha = await generateSHA256(dataToHash);

    const newCommit: Commit = {
      sha,
      message,
      timestamp,
      author: "you",
      deltas,
    };

    setCommits([newCommit, ...commits]);
  };

  const handleRestore = (sha: string) => {
    const reconstructedText = reconstructTextForCommit(commits, sha);
    setContent(reconstructedText);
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
          <DiffViewer
            commit={activeCommit}
            oldText={oldText}
            newText={newText}
            onBack={() => setActiveSha(null)}
          />
        ) : (
          <EditorPane value={content} onChange={setContent} onCommit={handleCommit} />
        )}
      </main>
    </div>
  );
}
