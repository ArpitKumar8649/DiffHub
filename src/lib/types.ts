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
  files?: Record<string, string>;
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

export interface MergeConflict {
  baseStart: number;
  baseEnd: number;
  oursLines: string[];
  theirsLines: string[];
  baseLines: string[];
}

export interface FileMergeResult {
  status: "clean" | "conflict" | "added" | "deleted";
  content?: string;
  conflicts?: MergeConflict[];
}

export interface MergePreview {
  status: "clean" | "conflict" | "fast_forward" | "up_to_date";
  mergeBaseSha?: string;
  sourceBranchName?: string;
  targetBranchName?: string;
  sourceSha?: string;
  targetSha?: string;
  files?: Record<string, FileMergeResult>;
  message?: string;
}

export interface ResolvedFiles {
  [filePath: string]: string;
}

// Tracks per-conflict resolution state in the UI
export interface ConflictResolution {
  filePath: string;
  baseStart: number;
  choice: "ours" | "theirs" | "custom";
  customLines?: string[];
}
