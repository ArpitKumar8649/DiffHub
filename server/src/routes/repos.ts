import { Router } from "express";
import { prisma } from "../db/client";

export const reposRouter = Router();

reposRouter.post("/", async (req, res) => {
  try {
    const { name } = req.body;
    if (!name) return res.status(400).json({ error: "name is required" });

    const repo = await prisma.repo.upsert({
      where: { name },
      update: {},
      create: { name },
      include: { branches: true },
    });
    res.json(repo);
  } catch (error) {
    res.status(500).json({ error: "Internal server error" });
  }
});

reposRouter.get("/:name", async (req, res) => {
  try {
    const repo = await prisma.repo.findUnique({
      where: { name: req.params.name },
      include: { branches: true },
    });
    if (!repo) return res.status(404).json({ error: "Repo not found" });
    res.json(repo);
  } catch (error) {
    res.status(500).json({ error: "Internal server error" });
  }
});
