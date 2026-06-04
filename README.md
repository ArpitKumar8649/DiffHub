# DiffHub — Web-Based Version Control Engine

A full-stack version control engine built from scratch. Not a GitHub clone — a reimplementation of the core data structures and algorithms that power Git, exposed through a modern web interface.

## What This Is

Most portfolio projects wrap a CRUD app in a Git-inspired UI. DiffHub implements the actual engine:

- **Myers O(ND) diff algorithm** — the same algorithm Git uses internally, implemented from scratch
- **Merkle Tree commit hashing** — cryptographic integrity verification where one root hash commits to every file
- **Delta encoding** — stores only changed lines, achieving 90%+ storage reduction on realistic codebases
- **Directed Acyclic Graph** — commit history stored as a real DAG
- **Three-way merge** — conflict detection via hunk overlap analysis, resolution UI for each conflict region
- **BFS garbage collection** — reachability analysis to prune orphaned commits from deleted branches

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        Browser                               │
│  React + TanStack Router + React Query + D3.js + Monaco      │
│                                                             │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────┐  │
│  │ CommitSidebar│  │  EditorPane  │  │   CommitGraph    │  │
│  │ BranchSwitch │  │  FileTree    │  │   (D3.js DAG)    │  │
│  │ MergePanel   │  │  DiffViewer  │  │   GCPanel        │  │
│  └──────────────┘  └──────────────┘  └──────────────────┘  │
└─────────────────────────────┬───────────────────────────────┘
                              │ REST API (fetch + React Query)
┌─────────────────────────────▼───────────────────────────────┐
│                    Express + Node.js                         │
│                                                             │
│  POST /api/commits    GET /api/commits/:sha/history         │
│  POST /api/branches   POST /api/merge/preview               │
│  POST /api/merge/commit                                     │
│  POST /api/gc         GET /api/repos/:name/dag              │
└─────────────────────────────┬───────────────────────────────┘
                              │ Prisma ORM
┌─────────────────────────────▼───────────────────────────────┐
│                       PostgreSQL (Aiven)                       │
│                                                             │
│  Repo → Branch → Commit → Delta → Blob                     │
│                        ↘ TreeNodeRecord                     │
│                                                             │
│  Commit.parentShas: String    ← stringified JSON for arrays │
│  Blob.sha: String @id         ← content-addressed storage   │
└─────────────────────────────────────────────────────────────┘
```

---

## Algorithms

### Myers Diff — O(ND)

The core diff algorithm, implemented from scratch in `server/src/algorithms/myers.ts`. Given two arrays of lines, finds the shortest edit script — the minimum number of insertions and deletions to transform one into the other.

The key insight is the edit graph: moving right means deleting a line (cost 1), moving down means inserting a line (cost 1), moving diagonally means the lines match (cost 0). Finding the shortest diff equals finding the shortest path from (0,0) to (M,N). Myers exploits diagonal k-lines to search only reachable positions at each edit depth, reducing complexity from O(N²) LCS to O(ND) where D is usually tiny.

```
Old: ["A", "B", "C", "D"]     Edit graph diagonal k=0:
New: ["A", "C", "D", "E"]     (0,0)→(1,1) snake (A matches)
                               delete B → (2,1)
Shortest edit script:          (2,1)→(4,3) snake (C,D match)
  delete "B"                   insert "E" → (4,4)
  insert "E"
  (2 edits total)
```

### Merkle Tree Commit Hashing

Every commit's `treeSha` is the root of a Merkle tree over all files. Blob nodes are hashed from content with `sha256('blob:' + content)`. Directory nodes are hashed from their children's sorted hashes with `sha256('tree:' + childHashes)`.

**The property that matters:** Change any file anywhere, and the root hash changes. Verify the entire repository in O(1) by comparing root hashes. Locate corruption in O(log N) by walking down only branches whose hashes differ.

```
         Root Hash
        /          \
   Hash(src/)   Hash(README.md)
   /      \
Hash(main.ts)  Hash(utils.ts)

Change utils.ts → Hash(src/) changes → Root Hash changes
```

### Delta Encoding

Commits store Myers diff output rather than full file snapshots. For a 500-line file with 2 lines changed, the delta is ~80 bytes vs ~15,000 bytes for a full snapshot. Storage reduction scales with file size and commit frequency.

```
Commit stores:
{
  operations: [
    { op: "delete", index: 42 },
    { op: "insert", index: 42, text: "  const x = optimized(input)" }
  ]
}
// Not the full 500-line file — just what changed
```

### Three-Way Merge

Given ancestor A, branch B (ours), and branch C (theirs):

1. Diff A→B to get hunks for our branch
2. Diff A→C to get hunks for their branch
3. For each hunk pair, check if their base line ranges intersect
4. Non-overlapping hunks: apply both automatically (clean merge)
5. Overlapping hunks: flag as conflict, present to user

```
Base:    ["line1", "shared", "line3"]
Ours:    ["line1", "our version", "line3"]   ← changed line 2
Theirs:  ["line1", "their version", "line3"] ← changed line 2

Both changed line 2 differently → CONFLICT
User chooses: keep ours / keep theirs / write custom
```

### BFS Garbage Collection

When branches are deleted, their commits become unreachable. GC runs BFS from all branch HEAD commits simultaneously, marks every reachable commit SHA and blob SHA, then deletes everything not in the reachable set.

```
Branch HEADs: [A, B, C]          Reachable after BFS:
                                  commits: {A, A1, A2, B, B1, C}
A → A1 → A2                      blobs:   {all blobs in those commits}
B → B1 → A2 (shared)
C (orphaned after branch delete)  Deletable: {C, C's blobs}
```

---

## Database Schema (PostgreSQL)

```sql
Repo      (id, name)
Branch    (id, name, headSha, repoId)
Commit    (id, sha, message, author, timestamp, parentShas[], treeSha, branchId)
Delta     (id, commitSha, filePath, baseBlobSha, blobSha, operations JSON)
Blob      (sha PRIMARY KEY, content, repoId)
TreeNode  (id, commitSha, nodeType, path, sha, parentPath)
```

Key design decisions:
- `Blob.sha` is the primary key — content-addressed storage makes deduplication structural.
- `Commit.parentShas` is an array — natively supports merge commits with two parents.
- `Delta.operations` is JSON — queryable diff data, not opaque binary.
- DAG traversal uses PostgreSQL recursive CTEs — no application-level graph loading.

---

## Benchmark Results

Run `npm run benchmark` in the `server/` directory to reproduce.

| File Size | Commits | Full Snapshots | Delta Storage | Reduction |
|-----------|---------|----------------|---------------|-----------|
| 50 lines  | 20      | ~60.7 KB       | ~1.6 KB       | ~97.4%    |
| 250 lines | 20      | ~361.5 KB      | ~2.1 KB       | ~99.4%    |
| 500 lines | 20      | ~733.1 KB      | ~1.6 KB       | ~99.8%    |
| 1000 lines| 20      | ~1.44 MB       | ~1.8 KB       | ~99.9%    |

Multi-file project simulation (30 commits, 1-3 files changed per commit):

| Project Size       | Full History | Delta History | Reduction |
|--------------------|--------------|---------------|-----------|
| 5 files × 100 lines | ~493.6 KB   | ~4.9 KB       | ~99.0%    |
| 20 files × 300 lines| ~6.29 MB    | ~5.5 KB       | ~99.9%    |
| 50 files × 500 lines| ~26.66 MB   | ~5.1 KB       | ~100.0%   |

---

## Tech Stack

**Frontend:** React 19, TypeScript, TanStack Router, TanStack Query, D3.js, Monaco Editor, Tailwind CSS v4, Vite

**Backend:** Node.js, Express, TypeScript, Prisma ORM

**Database:** PostgreSQL (Aiven)

**Algorithms:** Myers diff (O(ND)), Merkle tree hashing, three-way merge, BFS garbage collection, delta encoding

---

## Running Locally

```bash
# 1. Clone and install dependencies
git clone <repository-url>
cd <repository-directory>
npm install

# 2. Set up the server database (PostgreSQL)
cd server
npm install
npx prisma migrate deploy
npx prisma generate
npm run seed

# 3. Run the server
npm run dev   # http://localhost:3001

# 4. In another terminal, start the frontend
cd ..
npm run dev   # http://localhost:5173

# 5. Run benchmarks
cd server && npm run benchmark
```

---

## Deployment

DiffHub is deployed on Google Cloud Platform:

- **Frontend** → [Firebase Hosting](https://YOUR-PROJECT.web.app) — globally distributed CDN
- **Backend** → [Cloud Run](https://cloud.google.com/run) — containerized Node.js, auto-scales to zero
- **Database** → [Aiven PostgreSQL](https://aiven.io) — managed PostgreSQL with SSL

### Infrastructure Diagram

```
Browser
  │
  ├─ Static assets ──→ Firebase Hosting (CDN, global edge nodes)
  │                    └─ React SPA with client-side routing
  │
  └─ API calls ──────→ Cloud Run (us-central1)
                        └─ Docker container (Node.js 22 Alpine)
                             └─ Prisma ORM
                                  └─ Aiven PostgreSQL
                                       (managed, SSL, automated backups)
```

### Deploy Your Own Instance

Deployment is fully automated via GitHub Actions (`.github/workflows/deploy.yml`).

**Prerequisites:**
- Google Cloud account with Cloud Run and Artifact Registry enabled
- Firebase project configured for hosting
- Aiven PostgreSQL database instance
- Workload Identity Federation configured in GCP for GitHub Actions

**GitHub Secrets Required:**
- `GCP_PROJECT_ID`: Your Google Cloud Project ID
- `WIF_PROVIDER`: Workload Identity Provider string
- `WIF_SERVICE_ACCOUNT`: Service account email
- `FIREBASE_PROJECT_ID`: Your Firebase Project ID
- `FIREBASE_SERVICE_ACCOUNT`: Firebase deployment service account JSON
- `VITE_API_URL`: The Cloud Run service URL for the frontend to consume

**Cloud Run Secrets Required:**
- `diffhub-database-url`: Aiven PostgreSQL connection string
- `diffhub-cors-origin`: Firebase Hosting URL

Once secrets are configured, any push to the `main` branch will:
1. Compile and containerize the backend.
2. Run database migrations via Prisma.
3. Deploy the backend to Cloud Run.
4. Build the frontend, injecting the Cloud Run API URL.
5. Deploy the static assets to Firebase Hosting.

### Environment Variables

| Variable | Where | Description |
|----------|-------|-------------|
| `DATABASE_URL` | Cloud Run (Secret Manager) | Aiven PostgreSQL connection string |
| `CORS_ORIGIN` | Cloud Run (Secret Manager) | Firebase Hosting URL |
| `NODE_ENV` | Cloud Run | `production` |
| `VITE_API_URL` | Build time | Cloud Run service URL |

## What else you can do in this project

Now that you have uploaded files, created commits, and tested file restoration, here are some of the other core version control features implemented in DiffHub that you can explore:

### 1. Branching and Switching
- You can maintain separate lines of work just like Git.
- In the `CommitSidebar` on the left, click the branch selector dropdown at the **bottom** (it usually says \`main\`).
- Click the "+ New branch from HEAD" button at the bottom of the dropdown menu.
- An input box will appear. Type a new name (e.g., \`feature/new-ui\`) and hit enter or click "Create" to spawn a new branch.
- Make a few edits to your code and commit them.
- Click the dropdown again and switch back to \`main\`. You will see the editor instantly revert your files back to the state they were in before you branched off! Switch back to \`feature/new-ui\` and your new code reappears.

### 2. Three-Way Merging and Conflict Resolution
- Once you have changes on a separate branch (e.g., `feature/new-ui`) and different changes on `main`, you can merge them.
- Click the **Merge** icon in the sidebar (or navigate to `/merge`).
- Select `main` as your target and `feature/new-ui` as your source.
- If you edited the *same line* differently on both branches, DiffHub will detect a conflict using hunk overlap analysis.
- The UI will present you with a **Conflict Resolution Block** where you can choose to "Keep Ours", "Keep Theirs", or write a custom resolution before completing the merge commit.

### 3. Visualizing the DAG (Directed Acyclic Graph)
- Click the **Graph** icon in the sidebar (or navigate to `/graph`).
- This renders a D3.js visualization of your repository's entire history.
- You can visually see how branches diverge and converge (after a merge commit). The nodes represent actual SHA-256 commits stored via Prisma recursive queries.

### 4. Garbage Collection (Pruning Orphans)
- If you delete a branch that had unique commits on it, those commits become "orphaned" (unreachable from any existing branch HEAD).
- Navigate to the **Garbage Collection (GC) Panel** (via the trash icon or `/gc`).
- It runs a dry-run BFS (Breadth-First Search) reachability algorithm to show you how many bytes of orphaned data can be reclaimed.
- Click "Run GC" to actually prune those unreachable commits and blobs from the PostgreSQL database, permanently freeing storage space.
