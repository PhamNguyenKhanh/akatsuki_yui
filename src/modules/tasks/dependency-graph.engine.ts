import { TaskPriority, TaskStatus } from "@prisma/client";

export interface DependencyGraphTaskInput {
  id: string;
  code: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  estimateHours: number | null;
  deadline: string;
  isOverdue: boolean;
  sprintId: string | null;
  sprintName: string | null;
  assigneeNames: string[];
}

export interface DependencyGraphEdgeInput {
  /** Predecessor task (must be completed first) */
  fromTaskId: string;
  /** Dependent task (blocked until predecessor is DONE) */
  toTaskId: string;
}

export interface DependencyGraphNodeDTO extends DependencyGraphTaskInput {
  weightHours: number;
  layer: number;
  orderInLayer: number;
  x: number;
  y: number;
  inDegree: number;
  outDegree: number;
  activeBlockingCount: number;
  isIsolated: boolean;
  isCritical: boolean;
  isBottleneck: boolean;
}

export interface DependencyGraphEdgeDTO {
  id: string;
  fromTaskId: string;
  toTaskId: string;
  isCritical: boolean;
  isBlockingActive: boolean;
}

export interface DependencyGraphDTO {
  nodes: DependencyGraphNodeDTO[];
  edges: DependencyGraphEdgeDTO[];
  summary: {
    totalTasks: number;
    connectedTasks: number;
    isolatedTasks: number;
    totalEdges: number;
    criticalNodeIds: string[];
    criticalPathHours: number;
    bottleneckNodeIds: string[];
    layerCount: number;
  };
  dimensions: {
    width: number;
    height: number;
    nodeWidth: number;
    nodeHeight: number;
  };
}

export const GRAPH_NODE_WIDTH = 244;
export const GRAPH_NODE_HEIGHT = 96;
const LAYER_GAP_X = 92;
const NODE_GAP_Y = 24;
const PADDING_X = 28;
const PADDING_Y = 28;

export function getTaskWeightHours(estimateHours: number | null | undefined): number {
  if (typeof estimateHours === "number" && Number.isFinite(estimateHours) && estimateHours > 0) {
    return estimateHours;
  }
  return 1;
}

/**
 * Pure DAG layout, Critical Path (longest weighted path by estimateHours, default 1h),
 * and Bottleneck detector (unfinished task blocking >= 2 unfinished downstream tasks).
 */
export function buildDependencyGraph(
  tasks: readonly DependencyGraphTaskInput[],
  rawEdges: readonly DependencyGraphEdgeInput[]
): DependencyGraphDTO {
  const taskMap = new Map<string, DependencyGraphTaskInput>();
  for (const task of tasks) {
    taskMap.set(task.id, task);
  }

  // Keep only edges whose both endpoints exist in the current scope (and ignore self-loops)
  const validEdges: DependencyGraphEdgeInput[] = [];
  const edgeSet = new Set<string>();
  for (const edge of rawEdges) {
    if (edge.fromTaskId === edge.toTaskId) continue;
    if (!taskMap.has(edge.fromTaskId) || !taskMap.has(edge.toTaskId)) continue;
    const key = `${edge.fromTaskId}->${edge.toTaskId}`;
    if (edgeSet.has(key)) continue;
    edgeSet.add(key);
    validEdges.push(edge);
  }

  const adjOut = new Map<string, string[]>();
  const adjIn = new Map<string, string[]>();
  const inDegree = new Map<string, number>();

  for (const task of tasks) {
    adjOut.set(task.id, []);
    adjIn.set(task.id, []);
    inDegree.set(task.id, 0);
  }

  for (const edge of validEdges) {
    adjOut.get(edge.fromTaskId)!.push(edge.toTaskId);
    adjIn.get(edge.toTaskId)!.push(edge.fromTaskId);
    inDegree.set(edge.toTaskId, (inDegree.get(edge.toTaskId) ?? 0) + 1);
  }

  // Kahn's topological sort (deterministic tie-break by deadline then code)
  const remainingIn = new Map(inDegree);
  const queue: string[] = [];
  const sortedTasks = [...tasks].sort((a, b) => {
    const d = a.deadline.localeCompare(b.deadline);
    return d !== 0 ? d : a.code.localeCompare(b.code);
  });

  for (const task of sortedTasks) {
    if ((remainingIn.get(task.id) ?? 0) === 0) {
      queue.push(task.id);
    }
  }

  const topoOrder: string[] = [];
  let head = 0;
  while (head < queue.length) {
    const u = queue[head++]!;
    topoOrder.push(u);
    for (const v of adjOut.get(u) ?? []) {
      const next = (remainingIn.get(v) ?? 1) - 1;
      remainingIn.set(v, next);
      if (next === 0) {
        queue.push(v);
      }
    }
  }

  // Defensive fallback if any unexpected cycle exists in legacy data
  if (topoOrder.length < tasks.length) {
    const visited = new Set(topoOrder);
    for (const task of sortedTasks) {
      if (!visited.has(task.id)) {
        topoOrder.push(task.id);
      }
    }
  }

  // 1. Topological layering (longest-path layer from sources)
  const layerMap = new Map<string, number>();
  for (const id of topoOrder) {
    const preds = adjIn.get(id) ?? [];
    if (preds.length === 0) {
      layerMap.set(id, 0);
    } else {
      let maxPredLayer = 0;
      for (const p of preds) {
        const pLayer = layerMap.get(p) ?? 0;
        if (pLayer > maxPredLayer) maxPredLayer = pLayer;
      }
      layerMap.set(id, maxPredLayer + 1);
    }
  }

  // 2. Critical Path via DP on DAG (weighted by estimateHours, default 1h)
  // Only compute critical path across connected tasks if at least 1 edge exists
  const dpDist = new Map<string, number>();
  const dpPrev = new Map<string, string | null>();

  for (const id of topoOrder) {
    const task = taskMap.get(id)!;
    const weight = getTaskWeightHours(task.estimateHours);
    const preds = adjIn.get(id) ?? [];
    if (preds.length === 0) {
      dpDist.set(id, weight);
      dpPrev.set(id, null);
    } else {
      let bestPred: string | null = null;
      let bestDist = -1;
      for (const p of preds) {
        const cand = dpDist.get(p) ?? 0;
        if (cand > bestDist) {
          bestDist = cand;
          bestPred = p;
        }
      }
      dpDist.set(id, bestDist + weight);
      dpPrev.set(id, bestPred);
    }
  }

  const criticalNodeIdSet = new Set<string>();
  const criticalEdgeKeySet = new Set<string>();
  let criticalPathHours = 0;

  if (validEdges.length > 0) {
    let bestEndNode: string | null = null;
    let bestTotal = -1;

    for (const id of topoOrder) {
      const isConnected = (adjIn.get(id)?.length ?? 0) > 0 || (adjOut.get(id)?.length ?? 0) > 0;
      if (!isConnected) continue;
      const dist = dpDist.get(id) ?? 0;
      if (dist > bestTotal) {
        bestTotal = dist;
        bestEndNode = id;
      }
    }

    if (bestEndNode) {
      criticalPathHours = Math.round(bestTotal * 10) / 10;
      let curr: string | null = bestEndNode;
      while (curr) {
        criticalNodeIdSet.add(curr);
        const prev: string | null = dpPrev.get(curr) ?? null;
        if (prev) {
          criticalEdgeKeySet.add(`${prev}->${curr}`);
        }
        curr = prev;
      }
    }
  }

  // 3. Group nodes by layer & compute coordinates
  const layers = new Map<number, string[]>();
  let maxLayer = 0;
  for (const id of topoOrder) {
    const layer = layerMap.get(id) ?? 0;
    if (layer > maxLayer) maxLayer = layer;
    const bucket = layers.get(layer) ?? [];
    bucket.push(id);
    layers.set(layer, bucket);
  }

  // Sort nodes inside each layer: critical first, then connected before isolated, then deadline
  for (const [, bucket] of layers) {
    bucket.sort((aId, bId) => {
      const aCrit = criticalNodeIdSet.has(aId) ? 0 : 1;
      const bCrit = criticalNodeIdSet.has(bId) ? 0 : 1;
      if (aCrit !== bCrit) return aCrit - bCrit;

      const aIso =
        (adjIn.get(aId)?.length ?? 0) === 0 && (adjOut.get(aId)?.length ?? 0) === 0 ? 1 : 0;
      const bIso =
        (adjIn.get(bId)?.length ?? 0) === 0 && (adjOut.get(bId)?.length ?? 0) === 0 ? 1 : 0;
      if (aIso !== bIso) return aIso - bIso;

      const aTask = taskMap.get(aId)!;
      const bTask = taskMap.get(bId)!;
      return aTask.deadline.localeCompare(bTask.deadline);
    });
  }

  const nodes: DependencyGraphNodeDTO[] = [];
  const bottleneckNodeIds: string[] = [];
  let maxNodesInAnyLayer = 0;
  let connectedTasks = 0;
  let isolatedTasks = 0;

  for (let layer = 0; layer <= maxLayer; layer++) {
    const bucket = layers.get(layer) ?? [];
    if (bucket.length > maxNodesInAnyLayer) {
      maxNodesInAnyLayer = bucket.length;
    }

    bucket.forEach((id, orderInLayer) => {
      const task = taskMap.get(id)!;
      const inDeg = adjIn.get(id)?.length ?? 0;
      const outIds = adjOut.get(id) ?? [];
      const outDeg = outIds.length;
      const isIsolated = inDeg === 0 && outDeg === 0;
      if (isIsolated) isolatedTasks++;
      else connectedTasks++;

      const activeBlockingCount =
        task.status === TaskStatus.DONE
          ? 0
          : outIds.filter((targetId) => taskMap.get(targetId)?.status !== TaskStatus.DONE).length;

      const isBottleneck = task.status !== TaskStatus.DONE && activeBlockingCount >= 2;
      if (isBottleneck) {
        bottleneckNodeIds.push(id);
      }

      const x = PADDING_X + layer * (GRAPH_NODE_WIDTH + LAYER_GAP_X);
      const y = PADDING_Y + orderInLayer * (GRAPH_NODE_HEIGHT + NODE_GAP_Y);

      nodes.push({
        ...task,
        weightHours: getTaskWeightHours(task.estimateHours),
        layer,
        orderInLayer,
        x,
        y,
        inDegree: inDeg,
        outDegree: outDeg,
        activeBlockingCount,
        isIsolated,
        isCritical: criticalNodeIdSet.has(id),
        isBottleneck,
      });
    });
  }

  const edges: DependencyGraphEdgeDTO[] = validEdges.map((edge) => {
    const key = `${edge.fromTaskId}->${edge.toTaskId}`;
    const fromTask = taskMap.get(edge.fromTaskId)!;
    const toTask = taskMap.get(edge.toTaskId)!;
    return {
      id: key,
      fromTaskId: edge.fromTaskId,
      toTaskId: edge.toTaskId,
      isCritical: criticalEdgeKeySet.has(key),
      isBlockingActive:
        fromTask.status !== TaskStatus.DONE && toTask.status !== TaskStatus.DONE,
    };
  });

  const layerCount = tasks.length === 0 ? 0 : maxLayer + 1;
  const width =
    layerCount === 0
      ? 600
      : PADDING_X * 2 + layerCount * GRAPH_NODE_WIDTH + Math.max(0, layerCount - 1) * LAYER_GAP_X;
  const height =
    maxNodesInAnyLayer === 0
      ? 240
      : PADDING_Y * 2 +
        maxNodesInAnyLayer * GRAPH_NODE_HEIGHT +
        Math.max(0, maxNodesInAnyLayer - 1) * NODE_GAP_Y;

  return {
    nodes,
    edges,
    summary: {
      totalTasks: tasks.length,
      connectedTasks,
      isolatedTasks,
      totalEdges: edges.length,
      criticalNodeIds: Array.from(criticalNodeIdSet),
      criticalPathHours,
      bottleneckNodeIds,
      layerCount,
    },
    dimensions: {
      width,
      height,
      nodeWidth: GRAPH_NODE_WIDTH,
      nodeHeight: GRAPH_NODE_HEIGHT,
    },
  };
}
