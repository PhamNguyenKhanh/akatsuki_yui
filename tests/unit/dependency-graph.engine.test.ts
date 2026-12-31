import { TaskPriority, TaskStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  buildDependencyGraph,
  getTaskWeightHours,
  type DependencyGraphTaskInput,
} from "@/modules/tasks/dependency-graph.engine";

function makeTask(
  id: string,
  overrides: Partial<DependencyGraphTaskInput> = {}
): DependencyGraphTaskInput {
  return {
    id,
    code: `#${id.slice(0, 8)}`,
    title: `Task ${id}`,
    status: TaskStatus.TODO,
    priority: TaskPriority.MEDIUM,
    estimateHours: null,
    deadline: "2026-12-31T16:59:59.000Z",
    isOverdue: false,
    sprintId: "sprint-1",
    sprintName: "Sprint 1",
    assigneeNames: [],
    ...overrides,
  };
}

describe("Dependency Graph Engine (DAG, Critical Path & Bottleneck)", () => {
  it("defaults task weight to 1h when estimateHours is null or non-positive", () => {
    expect(getTaskWeightHours(null)).toBe(1);
    expect(getTaskWeightHours(0)).toBe(1);
    expect(getTaskWeightHours(-3)).toBe(1);
    expect(getTaskWeightHours(6)).toBe(6);
  });

  it("computes topological layers and picks the heaviest estimateHours chain as Critical Path", () => {
    // Chain 1: A (4h) -> B (6h) -> D (2h) = 12h (Critical Path!)
    // Chain 2: A (4h) -> C (1h default) -> D (2h) = 7h
    // Isolated: E (20h) — should NOT be on Critical Path when edges exist
    const tasks = [
      makeTask("A", { estimateHours: 4 }),
      makeTask("B", { estimateHours: 6 }),
      makeTask("C", { estimateHours: null }),
      makeTask("D", { estimateHours: 2 }),
      makeTask("E", { estimateHours: 20 }),
    ];
    const edges = [
      { fromTaskId: "A", toTaskId: "B" },
      { fromTaskId: "A", toTaskId: "C" },
      { fromTaskId: "B", toTaskId: "D" },
      { fromTaskId: "C", toTaskId: "D" },
    ];

    const graph = buildDependencyGraph(tasks, edges);
    const byId = new Map(graph.nodes.map((n) => [n.id, n]));

    expect(byId.get("A")?.layer).toBe(0);
    expect(byId.get("B")?.layer).toBe(1);
    expect(byId.get("C")?.layer).toBe(1);
    expect(byId.get("D")?.layer).toBe(2);
    expect(byId.get("E")?.isIsolated).toBe(true);

    expect(graph.summary.criticalPathHours).toBe(12);
    expect(new Set(graph.summary.criticalNodeIds)).toEqual(new Set(["A", "B", "D"]));
    expect(byId.get("C")?.isCritical).toBe(false);
    expect(byId.get("E")?.isCritical).toBe(false);

    // A is unfinished and blocks B and C (both unfinished) => Bottleneck!
    expect(byId.get("A")?.isBottleneck).toBe(true);
    expect(byId.get("A")?.activeBlockingCount).toBe(2);
    expect(graph.summary.bottleneckNodeIds).toEqual(["A"]);
  });

  it("does not flag a DONE task as a bottleneck even if it has >= 2 dependents", () => {
    const tasks = [
      makeTask("A", { status: TaskStatus.DONE, estimateHours: 3 }),
      makeTask("B", { status: TaskStatus.TODO, estimateHours: 2 }),
      makeTask("C", { status: TaskStatus.IN_PROGRESS, estimateHours: 4 }),
    ];
    const edges = [
      { fromTaskId: "A", toTaskId: "B" },
      { fromTaskId: "A", toTaskId: "C" },
    ];

    const graph = buildDependencyGraph(tasks, edges);
    const nodeA = graph.nodes.find((n) => n.id === "A");

    expect(nodeA?.isBottleneck).toBe(false);
    expect(nodeA?.activeBlockingCount).toBe(0);
    expect(graph.summary.bottleneckNodeIds).toEqual([]);
    expect(graph.edges.every((e) => !e.isBlockingActive)).toBe(true);
  });

  it("handles empty graph cleanly", () => {
    const graph = buildDependencyGraph([], []);
    expect(graph.nodes).toEqual([]);
    expect(graph.edges).toEqual([]);
    expect(graph.summary.totalTasks).toBe(0);
    expect(graph.summary.criticalPathHours).toBe(0);
  });
});
