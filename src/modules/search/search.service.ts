import "server-only";
import { formatTaskCode } from "@/lib/domain-primitives";
import { PERMISSIONS } from "@/modules/authorization/constants";
import { hasPermission } from "@/modules/authorization/policy.service";
import { buildAccessibleProjectsWhere } from "@/modules/authorization/project-access";
import { searchRepository } from "@/modules/search/search.repository";
import type { GlobalSearchResultDTO } from "@/modules/search/search.types";
import type { AuthContext } from "@/types/auth";

const MAX_SEARCH_QUERY_LENGTH = 100;

export async function executeGlobalSearchService(
  actor: AuthContext,
  rawQuery: string
): Promise<GlobalSearchResultDTO> {
  const trimmed = rawQuery.trim();
  if (trimmed.length < 1) {
    return {
      projects: [],
      tasks: [],
      sprints: [],
      documents: [],
    };
  }

  const q = trimmed.slice(0, MAX_SEARCH_QUERY_LENGTH);
  const accessibleProjectWhere = buildAccessibleProjectsWhere(actor);

  const [projects, tasks, sprints, documents] = await Promise.all([
    hasPermission(actor, PERMISSIONS.PROJECT_READ)
      ? searchRepository.findMatchingProjects(accessibleProjectWhere, q)
      : Promise.resolve([]),
    hasPermission(actor, PERMISSIONS.TASK_READ)
      ? searchRepository.findMatchingTasks(accessibleProjectWhere, q)
      : Promise.resolve([]),
    hasPermission(actor, PERMISSIONS.SPRINT_READ)
      ? searchRepository.findMatchingSprints(accessibleProjectWhere, q)
      : Promise.resolve([]),
    hasPermission(actor, PERMISSIONS.DOCUMENT_READ)
      ? searchRepository.findMatchingDocuments(accessibleProjectWhere, q)
      : Promise.resolve([]),
  ]);

  return {
    projects,
    tasks: tasks.map((t) => ({
      id: t.id,
      code: formatTaskCode(t.id),
      title: t.title,
      status: t.status,
      projectId: t.projectId,
      projectName: t.project.name,
    })),
    sprints: sprints.map((s) => ({
      id: s.id,
      name: s.name,
      status: s.status,
      projectId: s.projectId,
      projectName: s.project.name,
    })),
    documents: documents.map((d) => ({
      id: d.id,
      title: d.title,
      category: d.category,
      projectId: d.projectId,
      projectName: d.project.name,
    })),
  };
}
