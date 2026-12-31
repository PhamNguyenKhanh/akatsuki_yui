import "server-only";
import { ProjectStatus, SprintStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { PERMISSIONS } from "@/modules/authorization/constants";
import { assertPermission } from "@/modules/authorization/policy.service";
import { assertProjectReadAccess, parseProjectId } from "@/modules/authorization/project-access";
import {
  buildDependencyGraph,
  type DependencyGraphDTO,
  type DependencyGraphEdgeInput,
  type DependencyGraphTaskInput,
} from "@/modules/tasks/dependency-graph.engine";
import { formatTaskCode } from "@/modules/tasks/task-stale.service";
import { VISIBLE_SPRINT_WHERE, VISIBLE_TASK_WHERE } from "@/modules/tasks/visibility";
import type { AuthContext } from "@/types/auth";

export interface ProjectDependencyGraphPageDTO {
  project: {
    id: string;
    name: string;
    status: ProjectStatus;
  };
  selectedSprintId: string | null;
  sprints: Array<{
    id: string;
    name: string;
    status: SprintStatus;
  }>;
  graph: DependencyGraphDTO;
}

export async function getProjectDependencyGraphService(
  actor: AuthContext,
  rawProjectId: string,
  sprintId?: string | null,
  now: Date = new Date()
): Promise<ProjectDependencyGraphPageDTO> {
  assertPermission(actor, PERMISSIONS.TASK_READ);
  const projectId = parseProjectId(rawProjectId);
  const project = await assertProjectReadAccess(actor, projectId);

  const validSprintId = sprintId && sprintId.trim() ? sprintId.trim() : null;

  const [sprints, tasks] = await Promise.all([
    prisma.sprint.findMany({
      where: {
        projectId,
        ...VISIBLE_SPRINT_WHERE,
      },
      orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        name: true,
        status: true,
      },
    }),
    prisma.task.findMany({
      where: {
        projectId,
        ...VISIBLE_TASK_WHERE,
        ...(validSprintId ? { sprintId: validSprintId } : {}),
      },
      select: {
        id: true,
        title: true,
        status: true,
        priority: true,
        estimateHours: true,
        deadline: true,
        sprintId: true,
        sprint: { select: { name: true } },
        assignees: {
          where: { removedAt: null },
          select: { user: { select: { fullName: true } } },
        },
        dependencies: {
          select: {
            taskId: true,
            dependsOnTaskId: true,
          },
        },
      },
      orderBy: [{ deadline: "asc" }, { createdAt: "asc" }],
    }),
  ]);

  const taskInputs: DependencyGraphTaskInput[] = tasks.map((task) => ({
    id: task.id,
    code: formatTaskCode(task.id),
    title: task.title,
    status: task.status,
    priority: task.priority,
    estimateHours: task.estimateHours,
    deadline: task.deadline.toISOString(),
    isOverdue: task.status !== "DONE" && task.deadline.getTime() < now.getTime(),
    sprintId: task.sprintId,
    sprintName: task.sprint?.name ?? null,
    assigneeNames: task.assignees.map((a) => a.user.fullName),
  }));

  const edgeInputs: DependencyGraphEdgeInput[] = [];
  for (const task of tasks) {
    for (const dep of task.dependencies) {
      edgeInputs.push({
        fromTaskId: dep.dependsOnTaskId,
        toTaskId: dep.taskId,
      });
    }
  }

  const graph = buildDependencyGraph(taskInputs, edgeInputs);

  return {
    project: {
      id: project.id,
      name: project.name,
      status: project.status,
    },
    selectedSprintId: validSprintId,
    sprints,
    graph,
  };
}
