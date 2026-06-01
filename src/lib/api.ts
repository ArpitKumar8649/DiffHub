import type {
  Repo,
  Branch,
  Commit,
  CommitWithContent,
  CreateBranchPayload,
  DAGData,
} from "./types";

const BASE = import.meta.env.VITE_API_URL || "http://localhost:3001/api";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  // Try to retrieve our custom JWT first
  let token = localStorage.getItem("auth_token");

  // Fallback to Firebase token
  if (!token) {
    try {
      const { auth } = await import("./firebase");
      if (auth.currentUser) {
        token = await auth.currentUser.getIdToken();
      }
    } catch (e) {
      // Ignored
    }
  }

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${BASE}${path}`, {
    headers,
    ...options,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
    throw new Error(body.error || `Request failed: ${res.status}`);
  }
  return res.json();
}

export const api = {
  getRepo: (name: string) => request<Repo & { branches: Branch[] }>(`/repos/${name}`),

  createRepo: (name: string) =>
    request<Repo & { branches: Branch[] }>("/repos", {
      method: "POST",
      body: JSON.stringify({ name }),
    }),

  getBranches: (repoId: string) => request<Branch[]>(`/branches?repoId=${repoId}`),

  getBranchHead: (branchId: string) =>
    request<{ branch: Branch; headCommit: Commit; files: Record<string, string> }>(
      `/branches/${branchId}/head`,
    ),

  getCommits: (branchId: string) => request<Commit[]>(`/commits?branchId=${branchId}`),

  getCommit: (sha: string) => request<CommitWithContent>(`/commits/${sha}`),

  createCommit: (payload: {
    files?: Record<string, string>;
    content?: string;
    message: string;
    parentSha: string | null;
    branchId: string;
    author?: string;
    filePath?: string;
  }) =>
    request<Commit>("/commits", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  createBranch: (payload: CreateBranchPayload) =>
    request<Branch>("/branches", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  deleteBranch: (branchId: string) =>
    request<{ deleted: boolean }>(`/branches/${branchId}`, {
      method: "DELETE",
    }),

  switchBranchHead: (branchId: string, sha: string) =>
    request<Branch>(`/branches/${branchId}/switch`, {
      method: "POST",
      body: JSON.stringify({ sha }),
    }),

  getDAG: (repoName: string) => request<DAGData>(`/repos/${repoName}/dag`),

  getMergePreview: (sourceBranchId: string, targetBranchId: string) =>
    request<import("./types").MergePreview>("/merge/preview", {
      method: "POST",
      body: JSON.stringify({ sourceBranchId, targetBranchId }),
    }),

  createMergeCommit: (payload: {
    sourceBranchId: string;
    targetBranchId: string;
    mergeBaseSha: string | null;
    resolvedFiles: import("./types").ResolvedFiles;
    message?: string;
  }) =>
    request<{ commit: Commit; mergedInto: string; message: string }>("/merge/commit", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  fastForwardMerge: (targetBranchId: string, toSha: string) =>
    request<Branch>("/merge/fast-forward", {
      method: "POST",
      body: JSON.stringify({ targetBranchId, toSha }),
    }),
};
