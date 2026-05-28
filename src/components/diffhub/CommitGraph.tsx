import { useEffect, useRef, useMemo } from "react";
import * as d3 from "d3";
import type { DAGCommit, Branch } from "@/lib/types";

interface Props {
  commits: DAGCommit[];
  branches: Branch[];
  activeSha: string | null;
  onSelectCommit: (sha: string) => void;
}

// Color palette for branch lanes — matches the dark theme
const LANE_COLORS = [
  "#8ab4ff", // primary blue — always used for main
  "#a78bfa", // violet
  "#34d399", // emerald
  "#fb923c", // orange
  "#f472b6", // pink
  "#38bdf8", // sky
];

const NODE_RADIUS = 8;
const LANE_WIDTH = 36;
const ROW_HEIGHT = 56;
const PADDING_LEFT = 20;
const PADDING_TOP = 24;

interface LayoutNode {
  commit: DAGCommit;
  lane: number;
  row: number;
  x: number;
  y: number;
  color: string;
}

function computeLayout(commits: DAGCommit[], branches: Branch[]): LayoutNode[] {
  // Assign lanes to branches — main always gets lane 0
  const laneMap = new Map<string, number>();
  const sortedBranches = [...branches].sort((a, b) => {
    if (a.name === "main") return -1;
    if (b.name === "main") return 1;
    return a.name.localeCompare(b.name);
  });
  sortedBranches.forEach((b, i) => laneMap.set(b.id, i));

  // Assign each commit to a row (chronological, newest at top)
  return commits.map((commit, row) => {
    const lane = laneMap.get(commit.branchId) ?? 0;
    return {
      commit,
      lane,
      row,
      x: PADDING_LEFT + lane * LANE_WIDTH,
      y: PADDING_TOP + row * ROW_HEIGHT,
      color: LANE_COLORS[lane % LANE_COLORS.length],
    };
  });
}

export function CommitGraph({ commits, branches, activeSha, onSelectCommit }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);

  const nodes = useMemo(() => computeLayout(commits, branches), [commits, branches]);

  const nodeMap = useMemo(() => {
    const map = new Map<string, LayoutNode>();
    nodes.forEach((n) => map.set(n.commit.sha, n));
    return map;
  }, [nodes]);

  const numLanes = Math.max(...branches.map((_, i) => i + 1), 1);
  const svgWidth = PADDING_LEFT * 2 + numLanes * LANE_WIDTH + 200;
  const svgHeight = PADDING_TOP * 2 + nodes.length * ROW_HEIGHT;

  useEffect(() => {
    if (!svgRef.current || nodes.length === 0) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    // Lane background rails
    for (let lane = 0; lane < numLanes; lane++) {
      const x = PADDING_LEFT + lane * LANE_WIDTH;
      const color = LANE_COLORS[lane % LANE_COLORS.length];
      svg
        .append("line")
        .attr("x1", x)
        .attr("y1", PADDING_TOP)
        .attr("x2", x)
        .attr("y2", svgHeight - PADDING_TOP)
        .attr("stroke", color)
        .attr("stroke-width", 1)
        .attr("stroke-opacity", 0.15)
        .attr("stroke-dasharray", "4,4");
    }

    // Draw edges (parent → child connections)
    for (const node of nodes) {
      for (const parentSha of node.commit.parentShas) {
        const parentNode = nodeMap.get(parentSha);
        if (!parentNode) continue;

        const x1 = node.x;
        const y1 = node.y;
        const x2 = parentNode.x;
        const y2 = parentNode.y;

        if (x1 === x2) {
          // Straight vertical line — same lane
          svg
            .append("line")
            .attr("x1", x1)
            .attr("y1", y1 + NODE_RADIUS)
            .attr("x2", x2)
            .attr("y2", y2 - NODE_RADIUS)
            .attr("stroke", node.color)
            .attr("stroke-width", 1.5)
            .attr("stroke-opacity", 0.6);
        } else {
          // Curved path — cross-lane (merge or branch point)
          const midY = (y1 + y2) / 2;
          const path = `M ${x1} ${y1 + NODE_RADIUS}
                        C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2 - NODE_RADIUS}`;
          svg
            .append("path")
            .attr("d", path)
            .attr("fill", "none")
            .attr("stroke", node.color)
            .attr("stroke-width", 1.5)
            .attr("stroke-opacity", 0.5);
        }
      }
    }

    // Draw commit nodes
    const nodeGroups = svg
      .selectAll<SVGGElement, LayoutNode>("g.node")
      .data(nodes)
      .enter()
      .append("g")
      .attr("class", "node")
      .attr("transform", (d) => `translate(${d.x}, ${d.y})`)
      .style("cursor", "pointer")
      .on("click", (_, d) => onSelectCommit(d.commit.sha));

    // Outer glow ring for active commit
    nodeGroups
      .filter((d) => d.commit.sha === activeSha)
      .append("circle")
      .attr("r", NODE_RADIUS + 4)
      .attr("fill", "none")
      .attr("stroke", (d) => d.color)
      .attr("stroke-width", 1.5)
      .attr("stroke-opacity", 0.5);

    // Main node circle
    nodeGroups
      .append("circle")
      .attr("r", NODE_RADIUS)
      .attr("fill", (d) => (d.commit.sha === activeSha ? d.color : "#1e1f29"))
      .attr("stroke", (d) => d.color)
      .attr("stroke-width", 2);

    // Merge commit indicator — second inner ring for 2-parent commits
    nodeGroups
      .filter((d) => d.commit.parentShas.length >= 2)
      .append("circle")
      .attr("r", 3)
      .attr("fill", (d) => d.color);

    // Commit SHA label
    nodeGroups
      .append("text")
      .attr("x", NODE_RADIUS + 8)
      .attr("y", -3)
      .attr("font-family", "JetBrains Mono, ui-monospace, monospace")
      .attr("font-size", "10px")
      .attr("fill", (d) => (d.commit.sha === activeSha ? d.color : "#a5b4fc"))
      .text((d) => d.commit.sha.slice(0, 7));

    // Commit message label
    nodeGroups
      .append("text")
      .attr("x", NODE_RADIUS + 8)
      .attr("y", 10)
      .attr("font-family", "system-ui, sans-serif")
      .attr("font-size", "11px")
      .attr("fill", "#6b7280")
      .text((d) => {
        const max = 38;
        return d.commit.message.length > max
          ? d.commit.message.slice(0, max) + "…"
          : d.commit.message;
      });

    // Branch name labels at HEAD commits
    for (const branch of branches) {
      const headNode = nodeMap.get(branch.headSha);
      if (!headNode) continue;
      const laneIndex = branches
        .sort((a, b) => (a.name === "main" ? -1 : b.name === "main" ? 1 : 0))
        .indexOf(branch);
      const color = LANE_COLORS[laneIndex % LANE_COLORS.length];

      svg
        .append("rect")
        .attr("x", headNode.x - 2)
        .attr("y", headNode.y - ROW_HEIGHT / 2 + 4)
        .attr("width", branch.name.length * 7 + 10)
        .attr("height", 16)
        .attr("rx", 3)
        .attr("fill", color)
        .attr("fill-opacity", 0.15)
        .attr("stroke", color)
        .attr("stroke-width", 0.5)
        .attr("stroke-opacity", 0.6);

      svg
        .append("text")
        .attr("x", headNode.x + 3)
        .attr("y", headNode.y - ROW_HEIGHT / 2 + 16)
        .attr("font-family", "JetBrains Mono, ui-monospace, monospace")
        .attr("font-size", "9px")
        .attr("fill", color)
        .text(branch.name);
    }
  }, [nodes, nodeMap, activeSha, numLanes, svgHeight, svgWidth, branches, onSelectCommit]);

  if (nodes.length === 0) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="font-mono text-[12px] text-muted-foreground">No commits yet</p>
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto">
      <svg ref={svgRef} width={svgWidth} height={svgHeight} className="block" />
    </div>
  );
}
