import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function seed() {
  const repo = await prisma.repo.findFirst();
  if (!repo) return;

  const mainBranch = await prisma.branch.findFirst({ where: { repoId: repo.id, name: "main" } });
  if (!mainBranch) return;

  await prisma.branch.create({
    data: {
      name: "feature-merge",
      headSha: mainBranch.headSha,
      repoId: repo.id,
    },
  });
}

seed()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
