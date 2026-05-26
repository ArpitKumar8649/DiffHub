import type { Repo, Branch, Commit, CommitWithContent } from './types'

const BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: `HTTP ${res.status}` }))
    throw new Error(body.error || `Request failed: ${res.status}`)
  }
  return res.json()
}

export const api = {
  getRepo: (name: string) =>
    request<Repo & { branches: Branch[] }>(`/repos/${name}`),

  createRepo: (name: string) =>
    request<Repo & { branches: Branch[] }>('/repos', {
      method: 'POST',
      body: JSON.stringify({ name })
    }),

  getBranches: (repoId: string) =>
    request<Branch[]>(`/branches?repoId=${repoId}`),

  getBranchHead: (branchId: string) =>
    request<{ branch: Branch; headCommit: Commit; content: string }>(
      `/branches/${branchId}/head`
    ),

  getCommits: (branchId: string) =>
    request<Commit[]>(`/commits?branchId=${branchId}`),

  getCommit: (sha: string) =>
    request<CommitWithContent>(`/commits/${sha}`),

  createCommit: (payload: {
    content: string
    message: string
    parentSha: string | null
    branchId: string
    author?: string
    filePath?: string
  }) =>
    request<Commit>('/commits', {
      method: 'POST',
      body: JSON.stringify(payload)
    })
}
