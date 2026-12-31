import "server-only";
import type { Prisma } from "@prisma/client";
import { VISIBLE_SPRINT_WHERE, VISIBLE_TASK_WHERE } from "@/lib/domain-primitives";
import { prisma } from "@/lib/prisma";

export const searchRepository = {
  async findMatchingProjects(accessibleProjectWhere: Prisma.ProjectWhereInput, query: string) {
    return prisma.project.findMany({
      where: {
        ...accessibleProjectWhere,
        name: { contains: query, mode: "insensitive" },
      },
      take: 5,
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        name: true,
        status: true,
      },
    });
  },

  async findMatchingTasks(accessibleProjectWhere: Prisma.ProjectWhereInput, query: string) {
    return prisma.task.findMany({
      where: {
        ...VISIBLE_TASK_WHERE,
        project: accessibleProjectWhere,
        title: { contains: query, mode: "insensitive" },
      },
      take: 6,
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        title: true,
        status: true,
        projectId: true,
        project: { select: { name: true } },
      },
    });
  },

  async findMatchingSprints(accessibleProjectWhere: Prisma.ProjectWhereInput, query: string) {
    return prisma.sprint.findMany({
      where: {
        ...VISIBLE_SPRINT_WHERE,
        project: accessibleProjectWhere,
        name: { contains: query, mode: "insensitive" },
      },
      take: 5,
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        name: true,
        status: true,
        projectId: true,
        project: { select: { name: true } },
      },
    });
  },

  async findMatchingDocuments(accessibleProjectWhere: Prisma.ProjectWhereInput, query: string) {
    return prisma.document.findMany({
      where: {
        deletedAt: null,
        project: accessibleProjectWhere,
        title: { contains: query, mode: "insensitive" },
      },
      take: 5,
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        title: true,
        category: true,
        projectId: true,
        project: { select: { name: true } },
      },
    });
  },
};
