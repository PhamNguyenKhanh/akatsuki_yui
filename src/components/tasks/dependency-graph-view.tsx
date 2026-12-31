"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { TaskStatus } from "@prisma/client";
import { Flame, GitBranch, Maximize2, Route, ZoomIn, ZoomOut } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  GRAPH_NODE_HEIGHT,
  GRAPH_NODE_WIDTH,
  type DependencyGraphDTO,
  type DependencyGraphNodeDTO,
} from "@/modules/tasks/dependency-graph.engine";

const STATUS_META: Record<TaskStatus, { label: string; accent: string; badgeClass: string }> = {
  [TaskStatus.TODO]: {
    label: "To Do",
    accent: "#64748b",
    badgeClass: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
  },
  [TaskStatus.IN_PROGRESS]: {
    label: "In Progress",
    accent: "#0284c7",
    badgeClass: "bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300",
  },
  [TaskStatus.REVIEW]: {
    label: "Review",
    accent: "#d97706",
    badgeClass: "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300",
  },
  [TaskStatus.DONE]: {
    label: "Done",
    accent: "#059669",
    badgeClass: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300",
  },
};

function computeConnectedChain(startId: string, edges: DependencyGraphDTO["edges"]): Set<string> {
  const result = new Set<string>([startId]);

  // Traverse upstream (predecessors)
  const upQueue = [startId];
  while (upQueue.length > 0) {
    const curr = upQueue.shift()!;
    for (const edge of edges) {
      if (edge.toTaskId === curr && !result.has(edge.fromTaskId)) {
        result.add(edge.fromTaskId);
        upQueue.push(edge.fromTaskId);
      }
    }
  }

  // Traverse downstream (dependents)
  const downQueue = [startId];
  while (downQueue.length > 0) {
    const curr = downQueue.shift()!;
    for (const edge of edges) {
      if (edge.fromTaskId === curr && !result.has(edge.toTaskId)) {
        result.add(edge.toTaskId);
        downQueue.push(edge.toTaskId);
      }
    }
  }

  return result;
}

interface DependencyGraphViewProps {
  projectId: string;
  graph: DependencyGraphDTO;
  title?: string;
  description?: string;
  compact?: boolean;
}

export function DependencyGraphView({
  projectId,
  graph,
  title = "Sơ đồ Phụ thuộc (DAG & Critical Path)",
  description = "Mũi tên đi từ Task tiền điều kiện → Task phụ thuộc. Hover để xem chuỗi liên kết, click vào node để mở chi tiết Task.",
  compact = false,
}: DependencyGraphViewProps) {
  const router = useRouter();
  const [connectedOnly, setConnectedOnly] = React.useState(graph.summary.totalEdges > 0);
  const [criticalOnlyHighlight, setCriticalOnlyHighlight] = React.useState(false);
  const [hoveredNodeId, setHoveredNodeId] = React.useState<string | null>(null);
  const [pinnedNodeId, setPinnedNodeId] = React.useState<string | null>(null);
  const [zoom, setZoom] = React.useState(1);

  const activeFocusId = hoveredNodeId ?? pinnedNodeId;

  // Compact layout when hiding isolated nodes so there are no vertical gaps
  const { visibleNodes, positionedMap, canvasWidth, canvasHeight } = React.useMemo(() => {
    const filtered = connectedOnly ? graph.nodes.filter((node) => !node.isIsolated) : graph.nodes;

    const byLayer = new Map<number, DependencyGraphNodeDTO[]>();
    let maxLayer = 0;
    for (const node of filtered) {
      if (node.layer > maxLayer) maxLayer = node.layer;
      const list = byLayer.get(node.layer) ?? [];
      list.push(node);
      byLayer.set(node.layer, list);
    }

    const posMap = new Map<string, { x: number; y: number }>();
    const padX = 28;
    const padY = 28;
    const gapX = 92;
    const gapY = 22;
    let maxRows = 0;

    for (let layer = 0; layer <= maxLayer; layer++) {
      const list = byLayer.get(layer) ?? [];
      if (list.length > maxRows) maxRows = list.length;
      list.forEach((node, idx) => {
        posMap.set(node.id, {
          x: padX + layer * (GRAPH_NODE_WIDTH + gapX),
          y: padY + idx * (GRAPH_NODE_HEIGHT + gapY),
        });
      });
    }

    const layerCount = filtered.length === 0 ? 0 : maxLayer + 1;
    const width =
      layerCount === 0
        ? 600
        : padX * 2 + layerCount * GRAPH_NODE_WIDTH + Math.max(0, layerCount - 1) * gapX;
    const height =
      maxRows === 0
        ? 220
        : padY * 2 + maxRows * GRAPH_NODE_HEIGHT + Math.max(0, maxRows - 1) * gapY;

    return {
      visibleNodes: filtered,
      positionedMap: posMap,
      canvasWidth: width,
      canvasHeight: height,
    };
  }, [graph.nodes, connectedOnly]);

  const highlightedSet = React.useMemo(() => {
    if (activeFocusId) {
      return computeConnectedChain(activeFocusId, graph.edges);
    }
    if (criticalOnlyHighlight && graph.summary.criticalNodeIds.length > 0) {
      return new Set(graph.summary.criticalNodeIds);
    }
    return null;
  }, [activeFocusId, criticalOnlyHighlight, graph.edges, graph.summary.criticalNodeIds]);

  const bottleneckNodes = React.useMemo(
    () => graph.nodes.filter((n) => n.isBottleneck),
    [graph.nodes]
  );

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 pb-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle className="flex flex-wrap items-center gap-2 text-base">
              <GitBranch className="h-4 w-4 text-primary" />
              <span>{title}</span>
            </CardTitle>
            <CardDescription className="mt-0.5">{description}</CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={connectedOnly ? "default" : "outline"}
              className="h-7 px-2.5 text-xs"
              onClick={() => setConnectedOnly((prev) => !prev)}
            >
              Chỉ hiện Task có liên kết ({graph.summary.connectedTasks})
            </Button>
            {graph.summary.criticalNodeIds.length > 0 && (
              <Button
                type="button"
                size="sm"
                variant={criticalOnlyHighlight ? "destructive" : "outline"}
                className="h-7 px-2.5 text-xs"
                onClick={() => {
                  setPinnedNodeId(null);
                  setCriticalOnlyHighlight((prev) => !prev);
                }}
              >
                <Route className="mr-1 h-3.5 w-3.5" />
                Tô Đường găng
              </Button>
            )}
            <div className="flex items-center rounded-md border border-border bg-card">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 px-2"
                onClick={() => setZoom((z) => Math.max(0.6, Math.round((z - 0.15) * 100) / 100))}
                aria-label="Thu nhỏ sơ đồ"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </Button>
              <button
                type="button"
                onClick={() => setZoom(1)}
                className="px-1.5 font-mono text-[11px] text-muted-foreground hover:text-foreground"
                title="Đặt lại 100%"
              >
                {Math.round(zoom * 100)}%
              </button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 px-2"
                onClick={() => setZoom((z) => Math.min(1.45, Math.round((z + 0.15) * 100) / 100))}
                aria-label="Phóng to sơ đồ"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge variant="outline">
            {graph.summary.totalTasks} Task · {graph.summary.totalEdges} phụ thuộc
          </Badge>
          {graph.summary.criticalNodeIds.length > 0 && (
            <Badge
              variant="outline"
              className="border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800/70 dark:bg-rose-950/55 dark:text-rose-300"
            >
              <Route className="mr-1 h-3 w-3" />
              Đường găng: {graph.summary.criticalNodeIds.length} Task ·{" "}
              {graph.summary.criticalPathHours}h
            </Badge>
          )}
          {bottleneckNodes.length > 0 && (
            <Badge
              variant="outline"
              className="border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/55 dark:text-amber-300"
            >
              <Flame className="mr-1 h-3 w-3" />
              {bottleneckNodes.length} nút thắt cổ chai
            </Badge>
          )}
          {pinnedNodeId && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-6 px-2 text-xs"
              onClick={() => setPinnedNodeId(null)}
            >
              <Maximize2 className="mr-1 h-3 w-3" />
              Bỏ ghim highlight
            </Button>
          )}
        </div>

        {/* Bottleneck quick-focus chips */}
        {bottleneckNodes.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-amber-300/70 bg-amber-50/60 px-3 py-2 text-xs dark:border-amber-800/60 dark:bg-amber-950/30">
            <span className="flex items-center gap-1 font-semibold text-amber-900 dark:text-amber-300">
              <Flame className="h-3.5 w-3.5" />
              Nút thắt cổ chai cần ưu tiên:
            </span>
            {bottleneckNodes.map((node) => {
              const isPinned = pinnedNodeId === node.id;
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => setPinnedNodeId(isPinned ? null : node.id)}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors",
                    isPinned
                      ? "border-amber-600 bg-amber-600 text-white"
                      : "border-amber-300 bg-card text-foreground hover:bg-amber-100 dark:border-amber-700 dark:hover:bg-amber-900/50"
                  )}
                >
                  <span className="font-mono">{node.code}</span>
                  <span className="max-w-[160px] truncate">{node.title}</span>
                  <span className="font-semibold text-amber-700 dark:text-amber-300">
                    (chặn {node.activeBlockingCount})
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </CardHeader>

      <CardContent className="pt-0">
        {visibleNodes.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            {graph.summary.totalTasks === 0
              ? "Chưa có Task nào trong phạm vi này."
              : "Chưa có liên kết phụ thuộc (TaskDependency) nào giữa các Task. Bạn có thể tắt bộ lọc 'Chỉ hiện Task có liên kết' để xem toàn bộ Task độc lập."}
          </div>
        ) : (
          <div
            className={cn(
              "w-full overflow-auto rounded-lg border border-border bg-muted/20",
              compact ? "max-h-[460px]" : "max-h-[680px]"
            )}
          >
            <svg
              width={Math.round(canvasWidth * zoom)}
              height={Math.round(canvasHeight * zoom)}
              viewBox={`0 0 ${canvasWidth} ${canvasHeight}`}
              role="img"
              aria-label="Sơ đồ phụ thuộc công việc (DAG)"
              className="block select-none"
            >
              <defs>
                <marker
                  id="dag-arrow-default"
                  viewBox="0 0 10 10"
                  refX="9"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#94a3b8" />
                </marker>
                <marker
                  id="dag-arrow-critical"
                  viewBox="0 0 10 10"
                  refX="9"
                  refY="5"
                  markerWidth="7"
                  markerHeight="7"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#f43f5e" />
                </marker>
                <marker
                  id="dag-arrow-active"
                  viewBox="0 0 10 10"
                  refX="9"
                  refY="5"
                  markerWidth="6.5"
                  markerHeight="6.5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#f59e0b" />
                </marker>
              </defs>

              {/* Edges */}
              <g>
                {graph.edges.map((edge) => {
                  const fromPos = positionedMap.get(edge.fromTaskId);
                  const toPos = positionedMap.get(edge.toTaskId);
                  if (!fromPos || !toPos) return null;

                  const x1 = fromPos.x + GRAPH_NODE_WIDTH;
                  const y1 = fromPos.y + GRAPH_NODE_HEIGHT / 2;
                  const x2 = toPos.x;
                  const y2 = toPos.y + GRAPH_NODE_HEIGHT / 2;
                  const dx = Math.max(40, (x2 - x1) * 0.45);
                  const pathD = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;

                  const isHighlighted =
                    !highlightedSet ||
                    (highlightedSet.has(edge.fromTaskId) && highlightedSet.has(edge.toTaskId));

                  const strokeColor = edge.isCritical
                    ? "#f43f5e"
                    : edge.isBlockingActive
                      ? "#f59e0b"
                      : "#94a3b8";

                  const markerEnd = edge.isCritical
                    ? "url(#dag-arrow-critical)"
                    : edge.isBlockingActive
                      ? "url(#dag-arrow-active)"
                      : "url(#dag-arrow-default)";

                  return (
                    <path
                      key={edge.id}
                      d={pathD}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth={edge.isCritical ? 2.5 : 1.75}
                      strokeDasharray={
                        !edge.isBlockingActive && !edge.isCritical ? "4 3" : undefined
                      }
                      markerEnd={markerEnd}
                      opacity={isHighlighted ? 0.95 : 0.16}
                      style={{ transition: "opacity 150ms ease" }}
                    />
                  );
                })}
              </g>

              {/* Nodes */}
              <g>
                {visibleNodes.map((node) => {
                  const pos = positionedMap.get(node.id);
                  if (!pos) return null;
                  const statusMeta = STATUS_META[node.status];
                  const isHighlighted = !highlightedSet || highlightedSet.has(node.id);

                  return (
                    <g
                      key={node.id}
                      transform={`translate(${pos.x}, ${pos.y})`}
                      opacity={isHighlighted ? 1 : 0.22}
                      style={{ transition: "opacity 150ms ease", cursor: "pointer" }}
                      onMouseEnter={() => setHoveredNodeId(node.id)}
                      onMouseLeave={() => setHoveredNodeId(null)}
                      onClick={() => router.push(`/projects/${projectId}/tasks/${node.id}`)}
                    >
                      <foreignObject
                        width={GRAPH_NODE_WIDTH}
                        height={GRAPH_NODE_HEIGHT}
                        className="overflow-visible"
                      >
                        <div
                          className={cn(
                            "flex h-full w-full flex-col justify-between rounded-lg border bg-card p-2.5 shadow-xs transition-all",
                            node.isCritical
                              ? "border-rose-500 ring-1 ring-rose-500/40"
                              : node.isBottleneck
                                ? "border-amber-500 ring-1 ring-amber-500/35"
                                : "border-border hover:border-primary/60"
                          )}
                          style={{
                            borderLeftWidth: "4px",
                            borderLeftColor: statusMeta.accent,
                          }}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono text-[11px] font-semibold text-muted-foreground">
                              {node.code}
                            </span>
                            <div className="flex items-center gap-1">
                              {node.isBottleneck && (
                                <span className="rounded bg-amber-100 px-1 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                                  🔥 Chặn {node.activeBlockingCount}
                                </span>
                              )}
                              {node.isCritical && (
                                <span className="rounded bg-rose-100 px-1 py-0.5 text-[10px] font-semibold text-rose-800 dark:bg-rose-950/70 dark:text-rose-300">
                                  Găng
                                </span>
                              )}
                              <span
                                className={cn(
                                  "rounded px-1.5 py-0.5 text-[10px] font-medium",
                                  statusMeta.badgeClass
                                )}
                              >
                                {statusMeta.label}
                              </span>
                            </div>
                          </div>

                          <p
                            className="line-clamp-2 text-xs font-medium leading-snug text-foreground"
                            title={node.title}
                          >
                            {node.title}
                          </p>

                          <div className="flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
                            <span className="truncate">
                              {node.assigneeNames.length > 0
                                ? node.assigneeNames.slice(0, 2).join(", ")
                                : "Chưa gán"}
                            </span>
                            <span className="shrink-0 font-mono">
                              {node.estimateHours ? `${node.estimateHours}h` : "1h*"}
                            </span>
                          </div>
                        </div>
                      </foreignObject>
                    </g>
                  );
                })}
              </g>
            </svg>
          </div>
        )}

        {/* Legend */}
        <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-500" /> To Do
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-sky-600" /> In Progress
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-600" /> Review
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" /> Done
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 bg-rose-500" /> Đường găng (Critical Path)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 bg-amber-500" /> Đang chặn
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 border-t border-dashed border-slate-400" /> Đã gỡ chặn (Done)
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
