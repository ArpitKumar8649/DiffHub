import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { CommitSidebar } from "@/components/diffhub/CommitSidebar";
import { EditorPane } from "@/components/diffhub/EditorPane";
import { DiffViewer } from "@/components/diffhub/DiffViewer";
import { useRepo, useCreateRepo } from "@/hooks/useRepo";
import { useCommits, useCommit, useCreateCommit } from "@/hooks/useCommits";
import { useBranches, useBranchHead } from "@/hooks/useBranch";
import { api } from "@/lib/api";

export const Route = createFileRoute("/")({
  component: DiffHubApp,
});

const REPO_NAME = "diffhub-demo";

function DiffHubApp() {
  const [activeSha, setActiveSha] = useState<string | null>(null);
  const [content, setContent] = useState<string>("");
  const [currentBranchId, setCurrentBranchId] = useState<string | null>(null);
  const [initialized, setInitialized] = useState(false);

  const { data: repo } = useRepo(REPO_NAME);
  const createRepo = useCreateRepo();

  useEffect(() => {
    if (!initialized) {
      createRepo.mutate(REPO_NAME);
      setInitialized(true);
    }
  }, [initialized, createRepo]);

  const { data: branches } = useBranches(repo?.id);

  useEffect(() => {
    if (branches && branches.length > 0 && !currentBranchId) {
      setCurrentBranchId(branches[0].id);
    }
  }, [branches, currentBranchId]);

  const { data: commits = [], isLoading } = useCommits(currentBranchId ?? undefined);
  const { data: activeCommitDetail } = useCommit(activeSha);
  const { data: headData } = useBranchHead(currentBranchId ?? undefined);
  const createCommit = useCreateCommit();

  useEffect(() => {
    if (headData?.content && !content) {
      setContent(headData.content);
    }
  }, [headData, content]);

  const handleCommit = async (message: string) => {
    if (!currentBranchId) return;
    const parentSha = commits[0]?.sha ?? null;
    await createCommit.mutateAsync({
      content,
      message,
      parentSha,
      branchId: currentBranchId,
      author: "you",
      filePath: "main.ts",
    });
  };

  const handleRestore = async (sha: string) => {
    try {
      const commitDetail = await api.getCommit(sha);
      const delta = commitDetail.deltas[0];
      if (delta?.newContent) setContent(delta.newContent);
      setActiveSha(null);
    } catch (e) {
      console.error("Failed to restore commit", e);
    }
  };

  if (isLoading && commits.length === 0) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <p className="font-mono text-sm text-muted-foreground">Connecting to repository...</p>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background text-foreground">
      <CommitSidebar
        commits={commits}
        activeSha={activeSha}
        onSelect={setActiveSha}
        onRestore={handleRestore}
      />
      <main className="flex min-w-0 flex-1 flex-col">
        {activeSha && activeCommitDetail ? (
          <DiffViewer
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            commit={activeCommitDetail as any}
            onBack={() => setActiveSha(null)}
          />
        ) : (
          <EditorPane value={content} onChange={setContent} onCommit={handleCommit} />
        )}
      </main>
    </div>
  );
}
