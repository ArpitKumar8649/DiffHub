export interface Repo {
  id: string;
  name: string;
  createdAt: string;
  branches: Branch[];
}

export interface Branch {
  id: string;
  name: string;
  headSha: string;
  repoId: string;
}

export interface Commit {
  id: string;
  sha: string;
  message: string;
  author: string;
  timestamp: string;
  parentShas: string[];
  treeSha: string;
  branchId: string;
  deltas: Delta[];
}

export interface Delta {
  id: string;
  commitSha: string;
  filePath: string;
  baseBlobSha: string | null;
  blobSha: string;
  operations: DeltaOperation[];
  oldContent?: string;
  newContent?: string;
}

export interface DeltaOperation {
  op: "insert" | "delete";
  index: number;
  text?: string;
}

export interface CommitWithContent extends Commit {
  deltas: Array<Delta & { oldContent: string; newContent: string }>;
}

export interface DAGCommit {
  sha: string;
  message: string;
  author: string;
  timestamp: string;
  parentShas: string[];
  branchId: string;
  branchName: string;
}

export interface DAGData {
  commits: DAGCommit[];
  branches: Branch[];
}

export interface CreateBranchPayload {
  name: string;
  fromSha: string;
  repoId: string;
}
