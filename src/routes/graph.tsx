import { createFileRoute, Link } from "@tanstack/react-router";
import React, { useState, useEffect, useRef, useCallback } from "react";
import * as d3 from "d3";
import {
  ArrowLeft,
  GitCommit,
  GitMerge,
  ZoomIn,
  ZoomOut,
  Maximize2,
  ChevronRight,
  Clock,
  User,
  GitBranch,
} from "lucide-react";
import { useDAG } from "@/hooks/useBranch";
import { useCommit } from "@/hooks/useCommits";
import { GCPanel } from "@/components/diffhub/GCPanel";
import { cn } from "@/lib/utils";
import type { DAGCommit, Branch } from "@/lib/types";

export const Route = createFileRoute("/graph")({
  component: GraphPage,
});

// ─── Layout Constants ────────────────────────────────────────────────────────
const NODE_R = 9;
const LANE_W = 44;
const ROW_H = 60;
const PAD_LEFT = 24;
const PAD_TOP = 32;
const LABEL_OFFSET = 16;

const LANE_COLORS = [
  "#8ab4ff",
  "#a78bfa",
  "#34d399",
  "#fb923c",
  "#f472b6",
  "#38bdf8",
  "#fbbf24",
  "#e879f9",
];

// ─── Layout Computation ───────────────────────────────────────────────────────
interface LayoutNode {
  commit: DAGCommit;
  lane: number;
  row: number;
  x: number;
  y: number;
  color: string;
  isMerge: boolean;
  isHead: boolean;
  branchName?: string;
}

function computeLayout(commits: DAGCommit[], branches: Branch[]): LayoutNode[] {
  const sorted = [...branches].sort((a, b) => {
    if (a.name === "main") return -1;
    if (b.name === "main") return 1;
    return a.name.localeCompare(b.name);
  });

  const laneMap = new Map<string, number>();
  sorted.forEach((b, i) => laneMap.set(b.id, i));

  const headShas = new Set(branches.map((b) => b.headSha));

  const branchByHead = new Map<string, Branch>();
  branches.forEach((b) => branchByHead.set(b.headSha, b));

  return commits.map((commit, row) => {
    const lane = laneMap.get(commit.branchId) ?? 0;
    const isHead = headShas.has(commit.sha);
    const headBranch = branchByHead.get(commit.sha);
    return {
      commit,
      lane,
      row,
      x: PAD_LEFT + lane * LANE_W,
      y: PAD_TOP + row * ROW_H,
      color: LANE_COLORS[lane % LANE_COLORS.length],
      isMerge: commit.parentShas.length >= 2,
      isHead,
      branchName: headBranch?.name,
    };
  });
}

// ─── Commit Detail Panel ──────────────────────────────────────────────────────
interface DetailPanelProps {
  sha: string;
  nodes: LayoutNode[];
  onClose: () => void;
  onNavigate: (sha: string) => void;
}

function CommitDetailPanel({ sha, nodes, onClose, onNavigate }: DetailPanelProps) {
  const { data: commit, isLoading } = useCommit(sha);
  const node = nodes.find((n) => n.commit.sha === sha);

  if (!node) return null;

  return (
    <div className="flex w-80 shrink-0 flex-col border-l border-border bg-sidebar">
      {/* Header */}
      <div className="flex items-center gap-3 border-b border-border px-4 py-3">
        <div
          className="flex h-7 w-7 items-center justify-center rounded-full border-2"
          style={{ borderColor: node.color, backgroundColor: `${node.color}22` }}
        >
          {node.isMerge ? (
            <GitMerge className="h-3.5 w-3.5" style={{ color: node.color }} />
          ) : (
            <GitCommit className="h-3.5 w-3.5" style={{ color: node.color }} />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <code className="font-mono text-[13px] font-semibold" style={{ color: node.color }}>
            {sha.slice(0, 7)}
          </code>
          {node.isMerge && (
            <span className="ml-2 rounded bg-primary/20 px-1.5 py-0.5 font-mono text-[10px] text-primary">
              MERGE
            </span>
          )}
        </div>
        <button
          onClick={onClose}
          className="rounded p-1 text-muted-foreground hover:text-foreground"
        >
          ✕
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
        {/* Commit info */}
        <div>
          <p className="text-[13px] text-foreground leading-relaxed">{node.commit.message}</p>
        </div>

        <div className="space-y-2 font-mono text-[11px]">
          <div className="flex items-center gap-2 text-muted-foreground">
            <User className="h-3 w-3" />
            <span>{node.commit.author}</span>
          </div>
          <div className="flex items-center gap-2 text-muted-foreground">
            <Clock className="h-3 w-3" />
            <span>
              {new Date(node.commit.timestamp).toLocaleString([], {
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          </div>
          {node.branchName && (
            <div className="flex items-center gap-2" style={{ color: node.color }}>
              <GitBranch className="h-3 w-3" />
              <span>{node.branchName}</span>
              <span className="text-muted-foreground">(HEAD)</span>
            </div>
          )}
        </div>

        {/* Parents */}
        {node.commit.parentShas.length > 0 && (
          <div>
            <div className="mb-2 text-[10px] uppercase tracking-wider text-muted-foreground">
              {node.isMerge ? "Merge Parents" : "Parent"}
            </div>
            <div className="space-y-1">
              {node.commit.parentShas.map((parentSha, i) => {
                const parentNode = nodes.find((n) => n.commit.sha === parentSha);
                return (
                  <button
                    key={parentSha}
                    onClick={() => onNavigate(parentSha)}
                    className="flex w-full items-center gap-2 rounded border border-border bg-card px-3 py-2 text-left transition-colors hover:border-primary/40 hover:bg-accent/30"
                  >
                    <div
                      className="h-2 w-2 rounded-full"
                      style={{
                        backgroundColor: parentNode?.color ?? "#6b7280",
                      }}
                    />
                    <code className="font-mono text-[11px] text-foreground">
                      {parentSha.slice(0, 7)}
                    </code>
                    {node.isMerge && (
                      <span className="text-[10px] text-muted-foreground">
                        {i === 0 ? "ours" : "theirs"}
                      </span>
                    )}
                    <ChevronRight className="ml-auto h-3 w-3 text-muted-foreground" />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Changed files */}
        {isLoading ? (
          <div className="text-[11px] text-muted-foreground">Loading files...</div>
        ) : commit?.deltas && commit.deltas.length > 0 ? (
          <div>
            <div className="mb-2 text-[10px] uppercase tracking-wider text-muted-foreground">
              Changed Files ({commit.deltas.length})
            </div>
            <div className="space-y-1">
              {commit.deltas.map((delta: { id: string; filePath: string; changeType: string }) => (
                <div
                  key={delta.id}
                  className="flex items-center gap-2 rounded border border-border/60 bg-card px-3 py-1.5"
                >
                  <span
                    className={cn(
                      "font-mono text-[10px] font-bold",
                      delta.changeType === "added"
                        ? "text-[color:var(--diff-added-fg)]"
                        : delta.changeType === "deleted"
                          ? "text-[color:var(--diff-removed-fg)]"
                          : "text-yellow-400",
                    )}
                  >
                    {delta.changeType === "added"
                      ? "A"
                      : delta.changeType === "deleted"
                        ? "D"
                        : "M"}
                  </span>
                  <span className="font-mono text-[11px] text-foreground truncate">
                    {delta.filePath}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {/* Full SHA */}
        <div>
          <div className="mb-1 text-[10px] uppercase tracking-wider text-muted-foreground">
            Full SHA
          </div>
          <code className="block break-all font-mono text-[10px] text-muted-foreground">{sha}</code>
        </div>
      </div>
    </div>
  );
}

// ─── Interactive Graph Canvas ─────────────────────────────────────────────────
interface GraphCanvasProps {
  commits: DAGCommit[];
  branches: Branch[];
  activeSha: string | null;
  onSelectCommit: (sha: string) => void;
}

function GraphCanvas({ commits, branches, activeSha, onSelectCommit }: GraphCanvasProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const gRef = useRef<SVGGElement>(null);
  const zoomRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);

  const nodes = React.useMemo(() => computeLayout(commits, branches), [commits, branches]);
  const nodeMap = React.useMemo(() => new Map(nodes.map((n) => [n.commit.sha, n])), [nodes]);

  const numLanes = Math.max(...branches.map((_, i) => i + 1), 1);
  const svgW = PAD_LEFT * 2 + numLanes * LANE_W + 320;
  const svgH = PAD_TOP * 2 + nodes.length * ROW_H;

  // Zoom controls
  const zoomIn = useCallback(() => {
    if (!svgRef.current || !zoomRef.current) return;
    d3.select(svgRef.current).transition().call(zoomRef.current.scaleBy, 1.4);
  }, []);

  const zoomOut = useCallback(() => {
    if (!svgRef.current || !zoomRef.current) return;
    d3.select(svgRef.current).transition().call(zoomRef.current.scaleBy, 0.7);
  }, []);

  const resetZoom = useCallback(() => {
    if (!svgRef.current || !zoomRef.current) return;
    d3.select(svgRef.current)
      .transition()
      .duration(400)
      .call(zoomRef.current.transform, d3.zoomIdentity);
  }, []);

  // Keyboard navigation
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (!activeSha) return;
      const currentIndex = nodes.findIndex((n) => n.commit.sha === activeSha);
      if (e.key === "ArrowDown" && currentIndex < nodes.length - 1) {
        onSelectCommit(nodes[currentIndex + 1].commit.sha);
      }
      if (e.key === "ArrowUp" && currentIndex > 0) {
        onSelectCommit(nodes[currentIndex - 1].commit.sha);
      }
      if (e.key === "Escape") onSelectCommit("");
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [activeSha, nodes, onSelectCommit]);

  useEffect(() => {
    if (!svgRef.current || !gRef.current || nodes.length === 0) return;

    const svg = d3.select(svgRef.current);
    const g = d3.select(gRef.current);
    g.selectAll("*").remove();

    // Setup zoom behavior
    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.2, 3])
      .on("zoom", (e) => {
        g.attr("transform", e.transform.toString());
      });

    svg.call(zoom);
    zoomRef.current = zoom;

    // ── Lane rails ──────────────────────────────────────────────────
    for (let lane = 0; lane < numLanes; lane++) {
      const x = PAD_LEFT + lane * LANE_W;
      const color = LANE_COLORS[lane % LANE_COLORS.length];
      g.append("line")
        .attr("x1", x)
        .attr("y1", PAD_TOP)
        .attr("x2", x)
        .attr("y2", svgH - PAD_TOP)
        .attr("stroke", color)
        .attr("stroke-width", 1)
        .attr("stroke-opacity", 0.12)
        .attr("stroke-dasharray", "3,5");
    }

    // ── Edges ────────────────────────────────────────────────────────
    for (const node of nodes) {
      for (const parentSha of node.commit.parentShas) {
        const parentNode = nodeMap.get(parentSha);
        if (!parentNode) continue;

        const x1 = node.x;
        const y1 = node.y;
        const x2 = parentNode.x;
        const y2 = parentNode.y;
        const isCrossLane = x1 !== x2;
        const isMergeEdge = node.isMerge;

        if (!isCrossLane) {
          g.append("line")
            .attr("x1", x1)
            .attr("y1", y1 + NODE_R)
            .attr("x2", x2)
            .attr("y2", y2 - NODE_R)
            .attr("stroke", node.color)
            .attr("stroke-width", isMergeEdge ? 2 : 1.5)
            .attr("stroke-opacity", 0.55);
        } else {
          const cp1x = x1;
          const cp1y = y1 + ROW_H * 0.5;
          const cp2x = x2;
          const cp2y = y2 - ROW_H * 0.5;
          const path = `M ${x1} ${y1 + NODE_R} C ${cp1x} ${cp1y} ${cp2x} ${cp2y} ${x2} ${y2 - NODE_R}`;
          g.append("path")
            .attr("d", path)
            .attr("fill", "none")
            .attr("stroke", isMergeEdge ? node.color : parentNode.color)
            .attr("stroke-width", 1.5)
            .attr("stroke-opacity", 0.45)
            .attr("stroke-dasharray", isMergeEdge ? "" : "4,3");
        }
      }
    }

    // ── Nodes ────────────────────────────────────────────────────────
    const nodeGroups = g
      .selectAll<SVGGElement, LayoutNode>("g.commit-node")
      .data(nodes)
      .enter()
      .append("g")
      .attr("class", "commit-node")
      .attr("transform", (d) => `translate(${d.x},${d.y})`)
      .style("cursor", "pointer")
      .on("click", (_, d) => onSelectCommit(d.commit.sha));

    // Active node outer glow ring
    nodeGroups
      .filter((d) => d.commit.sha === activeSha)
      .append("circle")
      .attr("r", NODE_R + 5)
      .attr("fill", "none")
      .attr("stroke", (d) => d.color)
      .attr("stroke-width", 1.5)
      .attr("stroke-opacity", 0.45)
      .attr("class", "glow-ring");

    // HEAD indicator ring (gold ring for branch tips)
    nodeGroups
      .filter((d) => d.isHead)
      .append("circle")
      .attr("r", NODE_R + 3)
      .attr("fill", "none")
      .attr("stroke", (d) => d.color)
      .attr("stroke-width", 1)
      .attr("stroke-opacity", 0.35);

    // Main circle
    nodeGroups
      .append("circle")
      .attr("r", NODE_R)
      .attr("fill", (d) => (d.commit.sha === activeSha ? d.color : "#1e1f29"))
      .attr("stroke", (d) => d.color)
      .attr("stroke-width", (d) => (d.isMerge ? 2.5 : 2))
      .style("transition", "fill 0.15s ease");

    // Merge node inner diamond
    nodeGroups
      .filter((d) => d.isMerge)
      .append("polygon")
      .attr("points", `0,-4 4,0 0,4 -4,0`)
      .attr("fill", (d) => d.color)
      .attr("fill-opacity", 0.9);

    // Normal node center dot
    nodeGroups
      .filter((d) => !d.isMerge)
      .append("circle")
      .attr("r", 2.5)
      .attr("fill", (d) => (d.commit.sha === activeSha ? "#1e1f29" : d.color))
      .attr("fill-opacity", 0.8);

    // SHA label
    nodeGroups
      .append("text")
      .attr("x", NODE_R + LABEL_OFFSET)
      .attr("y", -4)
      .attr("font-family", "JetBrains Mono, ui-monospace, monospace")
      .attr("font-size", "11px")
      .attr("font-weight", (d) => (d.commit.sha === activeSha ? "600" : "400"))
      .attr("fill", (d) => (d.commit.sha === activeSha ? d.color : "#8899bb"))
      .text((d) => d.commit.sha.slice(0, 7));

    // Message label
    nodeGroups
      .append("text")
      .attr("x", NODE_R + LABEL_OFFSET)
      .attr("y", 11)
      .attr("font-family", "system-ui, -apple-system, sans-serif")
      .attr("font-size", "11.5px")
      .attr("fill", (d) => (d.commit.sha === activeSha ? "#e5e7eb" : "#6b7280"))
      .text((d) => {
        const max = 44;
        return d.commit.message.length > max
          ? d.commit.message.slice(0, max) + "…"
          : d.commit.message;
      });

    // ── Branch HEAD labels ────────────────────────────────────────────
    for (const node of nodes.filter((n) => n.isHead && n.branchName)) {
      const labelText = node.branchName!;
      const labelW = labelText.length * 7 + 12;

      g.append("rect")
        .attr("x", node.x - labelW / 2)
        .attr("y", node.y - ROW_H * 0.55)
        .attr("width", labelW)
        .attr("height", 17)
        .attr("rx", 3)
        .attr("fill", node.color)
        .attr("fill-opacity", 0.13)
        .attr("stroke", node.color)
        .attr("stroke-width", 0.8)
        .attr("stroke-opacity", 0.55);

      g.append("text")
        .attr("x", node.x)
        .attr("y", node.y - ROW_H * 0.55 + 12)
        .attr("text-anchor", "middle")
        .attr("font-family", "JetBrains Mono, ui-monospace, monospace")
        .attr("font-size", "9.5px")
        .attr("fill", node.color)
        .text(labelText);
    }
  }, [nodes, activeSha, numLanes, svgH, svgW, nodeMap, onSelectCommit]);

  return (
    <div className="relative flex h-full flex-col overflow-hidden">
      {/* Zoom controls */}
      <div className="absolute right-4 top-4 z-10 flex flex-col gap-1.5">
        <button
          onClick={zoomIn}
          className="flex h-8 w-8 items-center justify-center rounded border border-border bg-card text-muted-foreground shadow-sm transition-colors hover:text-foreground"
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={zoomOut}
          className="flex h-8 w-8 items-center justify-center rounded border border-border bg-card text-muted-foreground shadow-sm transition-colors hover:text-foreground"
        >
          <ZoomOut className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={resetZoom}
          className="flex h-8 w-8 items-center justify-center rounded border border-border bg-card text-muted-foreground shadow-sm transition-colors hover:text-foreground"
        >
          <Maximize2 className="h-3 w-3" />
        </button>
      </div>

      {/* Keyboard hint */}
      <div className="absolute bottom-4 left-4 z-10 font-mono text-[10px] text-muted-foreground/60">
        ↑↓ navigate · scroll to zoom · drag to pan
      </div>

      {/* Empty state */}
      {nodes.length === 0 ? (
        <div className="flex h-full items-center justify-center">
          <p className="font-mono text-[12px] text-muted-foreground">No commits yet</p>
        </div>
      ) : (
        <svg ref={svgRef} className="h-full w-full" style={{ background: "transparent" }}>
          <g ref={gRef} />
        </svg>
      )}
    </div>
  );
}
// ─── Graph Page ───────────────────────────────────────────────────────────────
function GraphPage() {
  const repoName = new URLSearchParams(window.location.search).get("repoId");
  const { data: dag, isLoading } = useDAG(repoName || "");
  const [activeSha, setActiveSha] = useState<string | null>(null);
  const [showGC, setShowGC] = useState(false);

  const handleSelectCommit = useCallback((sha: string) => {
    setActiveSha(sha === "" ? null : sha);
  }, []);

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <p className="font-mono text-sm text-muted-foreground">Loading commit graph...</p>
      </div>
    );
  }

  const nodes = dag ? computeLayout(dag.commits, dag.branches) : [];

  return (
    <div className="flex h-screen flex-col bg-background text-foreground">
      {/* Toolbar */}
      <div className="flex items-center gap-3 border-b border-border bg-sidebar px-5 py-2.5">
        <Link
          to={`/editor?repoId=${repoName}`}
          className="inline-flex items-center gap-1.5 rounded-md border border-border bg-secondary/60 px-3 py-1.5 text-[12px] font-medium text-foreground transition-colors hover:border-primary/60 hover:bg-primary/10 hover:text-primary"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Editor
        </Link>

        <div className="h-4 w-px bg-border" />

        <span className="font-mono text-[12px] text-muted-foreground">
          {dag?.commits.length ?? 0} commits · {dag?.branches.length ?? 0} branches
        </span>
        {/* Legend */}
        <div className="ml-2 flex items-center gap-3 font-mono text-[10px] text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <div className="h-2.5 w-2.5 rounded-full border-2 border-[#8ab4ff] bg-[#1e1f29]" />
            commit
          </div>
          <div className="flex items-center gap-1.5">
            <div className="h-2.5 w-2.5 rounded-full border-2 border-[#a78bfa] bg-[#a78bfa]" />
            merge
          </div>
          <div className="flex items-center gap-1.5">
            <div className="h-2.5 w-2.5 rounded-full border border-[#8ab4ff]" />
            HEAD
          </div>
        </div>

        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={() => setShowGC((v) => !v)}
            className={cn(
              "rounded px-2.5 py-1 text-[11px] font-medium transition-colors",
              showGC ? "bg-primary/20 text-primary" : "text-muted-foreground hover:text-foreground",
            )}
          >
            GC
          </button>
        </div>
      </div>

      {/* Main layout */}
      <div className="flex flex-1 overflow-hidden">
        {/* Graph canvas */}
        <div className="flex-1 overflow-hidden">
          {dag && (
            <GraphCanvas
              commits={dag.commits}
              branches={dag.branches}
              activeSha={activeSha}
              onSelectCommit={handleSelectCommit}
            />
          )}
        </div>

        {/* Commit detail panel */}
        {activeSha && (
          <CommitDetailPanel
            sha={activeSha}
            nodes={nodes}
            onClose={() => setActiveSha(null)}
            onNavigate={setActiveSha}
          />
        )}

        {/* GC panel */}
        {showGC && (
          <div className="w-72 shrink-0 overflow-y-auto border-l border-border bg-sidebar p-4">
            <GCPanel />
          </div>
        )}
      </div>
    </div>
  );
}
