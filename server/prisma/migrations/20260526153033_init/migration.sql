-- CreateTable
CREATE TABLE "Repo" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Branch" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "headSha" TEXT NOT NULL,
    "repoId" TEXT NOT NULL,
    CONSTRAINT "Branch_repoId_fkey" FOREIGN KEY ("repoId") REFERENCES "Repo" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Commit" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sha" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "author" TEXT NOT NULL,
    "timestamp" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "parentShas" TEXT NOT NULL,
    "treeSha" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    CONSTRAINT "Commit_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Delta" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "commitSha" TEXT NOT NULL,
    "filePath" TEXT NOT NULL,
    "baseBlobSha" TEXT,
    "blobSha" TEXT NOT NULL,
    "operations" TEXT NOT NULL,
    CONSTRAINT "Delta_commitSha_fkey" FOREIGN KEY ("commitSha") REFERENCES "Commit" ("sha") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Blob" (
    "sha" TEXT NOT NULL PRIMARY KEY,
    "content" TEXT NOT NULL,
    "repoId" TEXT NOT NULL,
    CONSTRAINT "Blob_repoId_fkey" FOREIGN KEY ("repoId") REFERENCES "Repo" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "Repo_name_key" ON "Repo"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Branch_repoId_name_key" ON "Branch"("repoId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Commit_sha_key" ON "Commit"("sha");
