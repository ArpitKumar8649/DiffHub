import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { GitGraph, GitMerge, Menu } from "lucide-react";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import { CommitSidebar } from "@/components/diffhub/CommitSidebar";
import { MergePanel } from "@/components/diffhub/MergePanel";
import { EditorPane } from "@/components/diffhub/EditorPane";
import { DiffViewer } from "@/components/diffhub/DiffViewer";
import { FileTree, type FileEntry } from "@/components/diffhub/FileTree";
import { api } from "@/lib/api";
import { useRepo, useCreateRepo } from "@/hooks/useRepo";
import { useCommits, useCommit, useCreateCommit } from "@/hooks/useCommits";
import { useBranches, useBranchHead, useCreateBranch, useDeleteBranch } from "@/hooks/useBranch";
import type { Branch, Commit } from "@/lib/types";

export const Route = createFileRoute("/editor")({
  component: DiffHubApp,
});

const DEFAULT_FILE = "src/main.ts";

function DiffHubApp() {
  const [activeSha, setActiveSha] = useState<string | null>(null);
  const [files, setFiles] = useState<Record<string, string>>({});
  const [activeFile, setActiveFile] = useState<string>(DEFAULT_FILE);
  const [currentBranchId, setCurrentBranchId] = useState<string | null>(null);
  const [loadedBranchId, setLoadedBranchId] = useState<string | null>(null);
  const [initialized, setInitialized] = useState(false);
  const [mergeMode, setMergeMode] = useState(false);

  // Repo initialization
  const repoName = new URLSearchParams(window.location.search).get("repoId");
  const { data: repo } = useRepo(repoName || "");
  const createRepo = useCreateRepo();

  useEffect(() => {
    if (!initialized) {
      if (repoName) {
        createRepo.mutate(repoName);
      }
      setInitialized(true);
    }
  }, [initialized, createRepo, repoName]);

  // Branch management
  const { data: branches = [] } = useBranches(repo?.id);
  const createBranch = useCreateBranch();
  const deleteBranch = useDeleteBranch();

  useEffect(() => {
    if (branches.length > 0 && !currentBranchId) {
      setCurrentBranchId(branches[0].id);
    }
  }, [branches, currentBranchId]);

  const sourceBranchForMerge = branches.find((b) => b.id !== currentBranchId) ?? null;

  // Data fetching
  const { data: commits = [], isLoading } = useCommits(currentBranchId ?? undefined);
  const { data: activeCommitDetail } = useCommit(activeSha);
  const { data: headData } = useBranchHead(currentBranchId ?? undefined);
  const createCommit = useCreateCommit();

  // Load HEAD files into working directory when branch changes
  useEffect(() => {
    if (currentBranchId && currentBranchId !== loadedBranchId && headData) {
      if (headData.files && Object.keys(headData.files).length > 0) {
        setFiles(headData.files);
        const firstFile = Object.keys(headData.files)[0];
        setActiveFile(firstFile);
      } else if (headData.content) {
        setFiles({ [DEFAULT_FILE]: headData.content });
        setActiveFile(DEFAULT_FILE);
      }
      setLoadedBranchId(currentBranchId);
    }
  }, [headData, currentBranchId, loadedBranchId]);

  const handleSwitchBranch = (branch: Branch) => {
    setCurrentBranchId(branch.id);
    setActiveSha(null);
    setFiles({}); // Clear — useEffect above will reload from new HEAD
  };

  const handleCreateBranch = (name: string) => {
    if (!repo?.id) return;
    const headSha = commits[0]?.sha;
    if (!headSha) return;
    createBranch.mutate(
      { name, fromSha: headSha, repoId: repo.id },
      {
        onSuccess: (branch) => {
          setCurrentBranchId(branch.id);
        },
      },
    );
  };

  const handleDeleteBranch = (branchId: string) => {
    deleteBranch.mutate(branchId, {
      onSuccess: () => {
        if (branchId === currentBranchId) {
          const main = branches.find((b) => b.name === "main");
          if (main) setCurrentBranchId(main.id);
        }
      },
    });
  };

  const handleCommit = async (message: string) => {
    if (!currentBranchId || Object.keys(files).length === 0) return;
    const parentSha = commits[0]?.sha ?? null;
    await createCommit.mutateAsync({
      files,
      message,
      parentSha,
      branchId: currentBranchId,
      author: "you",
    });
  };

  const handleFileChange = (content: string) => {
    setFiles((prev) => ({ ...prev, [activeFile]: content }));
  };

  const handleFileUpload = (name: string, content: string) => {
    const path = name.includes("/") ? name : `src/${name}`;
    setFiles((prev) => ({ ...prev, [path]: content }));
    setActiveFile(path);
  };

  const handleRestore = async (sha: string) => {
    try {
      const commitDetail = await api.getCommit(sha);

      // If the API provided the full file map, completely replace the workspace.
      if (commitDetail.files && Object.keys(commitDetail.files).length > 0) {
        setFiles(commitDetail.files);
        const firstFile = Object.keys(commitDetail.files)[0];
        setActiveFile(firstFile);
      } else {
        // Fallback to delta merging for legacy endpoints/commits without files
        const newFiles: Record<string, string> = {};
        let firstFile: string | null = null;
        for (const delta of commitDetail.deltas) {
          if (delta?.newContent !== null && delta?.newContent !== undefined) {
            newFiles[delta.filePath] = delta.newContent;
            if (!firstFile) firstFile = delta.filePath;
          }
        }
        if (Object.keys(newFiles).length > 0) {
          setFiles((prev) => ({ ...prev, ...newFiles }));
          setActiveFile(firstFile!);
        }
      }
      setActiveSha(null);
    } catch (e) {
      console.error("Failed to restore commit", e);
    }
  };

  const getFileEntries = (): FileEntry[] => {
    const headCommit = commits[0];
    const changedPaths = new Set(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      headCommit?.deltas?.map((d: any) => d.filePath) ?? [],
    );
    return Object.keys(files).map((path) => ({
      path,
      changeType: changedPaths.has(path) ? "modified" : "unchanged",
    }));
  };

  const activeCommitFileEntries: FileEntry[] = activeCommitDetail
    ? // eslint-disable-next-line @typescript-eslint/no-explicit-any
      activeCommitDetail.deltas.map((d: any) => ({
        path: d.filePath,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        changeType: (d as any).changeType ?? "modified",
      }))
    : [];

  const currentHeadSha = commits[0]?.sha ?? null;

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
        branches={branches}
        activeBranchId={currentBranchId}
        onSwitchBranch={handleSwitchBranch}
        onCreateBranch={handleCreateBranch}
        onDeleteBranch={handleDeleteBranch}
        currentHeadSha={currentHeadSha}
        className="hidden md:flex"
      />

      <main className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-2 border-b border-border bg-sidebar px-4 py-1.5">
          <div className="flex items-center md:hidden">
            <Sheet>
              <SheetTrigger asChild>
                <button className="flex h-8 w-8 items-center justify-center rounded-md border border-border bg-card text-muted-foreground hover:text-foreground">
                  <Menu className="h-4 w-4" />
                </button>
              </SheetTrigger>
              <SheetContent side="left" className="w-[320px] p-0 border-r-0 sm:w-[400px]">
                <SheetTitle className="sr-only">Menu</SheetTitle>
                <div className="flex h-full w-full flex-col">
                  {/* Give the FileTree a small section on mobile inside the drawer */}
                  <div className="h-1/3 border-b border-sidebar-border overflow-y-auto bg-sidebar shrink-0">
                    <FileTree
                      files={
                        activeSha && activeCommitDetail ? activeCommitFileEntries : getFileEntries()
                      }
                      activePath={
                        activeSha && activeCommitDetail
                          ? (activeCommitDetail.deltas[0]?.filePath ?? null)
                          : activeFile
                      }
                      onSelect={activeSha && activeCommitDetail ? () => {} : setActiveFile}
                    />
                  </div>
                  <CommitSidebar
                    commits={commits}
                    activeSha={activeSha}
                    onSelect={setActiveSha}
                    onRestore={handleRestore}
                    branches={branches}
                    activeBranchId={currentBranchId}
                    onSwitchBranch={handleSwitchBranch}
                    onCreateBranch={handleCreateBranch}
                    onDeleteBranch={handleDeleteBranch}
                    currentHeadSha={currentHeadSha}
                    className="flex-1 border-r-0 w-full"
                  />
                </div>
              </SheetContent>
            </Sheet>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <Link
              to={`/graph?repoId=${repoName}`}
              className="inline-flex items-center gap-1.5 rounded px-2 py-1 text-[11px] text-muted-foreground transition-colors hover:text-foreground"
            >
              <GitGraph className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">View Graph</span>
            </Link>
            <button
              onClick={() => setMergeMode(true)}
              disabled={branches.length < 2}
              className="inline-flex items-center gap-1.5 rounded px-2 py-1 text-[11px] text-muted-foreground transition-colors hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
            >
              <GitMerge className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Merge</span>
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex min-h-0 flex-1">
          {mergeMode && sourceBranchForMerge && currentBranchId ? (
            <MergePanel
              sourceBranch={sourceBranchForMerge}
              targetBranch={branches.find((b) => b.id === currentBranchId)!}
              onComplete={() => {
                setMergeMode(false);
                setFiles({});
              }}
              onCancel={() => setMergeMode(false)}
            />
          ) : activeSha && activeCommitDetail ? (
            <>
              <div className="hidden md:block w-48 shrink-0 border-r border-border bg-sidebar overflow-y-auto">
                <FileTree
                  files={activeCommitFileEntries}
                  activePath={activeCommitDetail.deltas[0]?.filePath ?? null}
                  onSelect={() => {}}
                />
              </div>
              <DiffViewer
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                commit={activeCommitDetail as any}
                onBack={() => setActiveSha(null)}
              />
            </>
          ) : (
            <>
              <div className="hidden md:block w-48 shrink-0 border-r border-border bg-sidebar overflow-y-auto">
                <FileTree
                  files={getFileEntries()}
                  activePath={activeFile}
                  onSelect={setActiveFile}
                />
              </div>
              <EditorPane
                value={files[activeFile] ?? ""}
                onChange={handleFileChange}
                onCommit={handleCommit}
                activeFile={activeFile}
                onFileUpload={handleFileUpload}
              />
            </>
          )}
        </div>
      </main>
    </div>
  );
}
