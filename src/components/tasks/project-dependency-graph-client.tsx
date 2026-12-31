"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, GitBranch } from "lucide-react";
import { ProjectStatusBadge } from "@/components/shared/status-badge";
import { DependencyGraphView } from "@/components/tasks/dependency-graph-view";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ProjectDependencyGraphPageDTO } from "@/modules/tasks/dependency-graph.service";

const ALL_SPRINTS_VALUE = "ALL";

interface ProjectDependencyGraphClientProps {
  initialData: ProjectDependencyGraphPageDTO;
}

export function ProjectDependencyGraphClient({
  initialData,
}: ProjectDependencyGraphClientProps) {
  const router = useRouter();
  const currentValue = initialData.selectedSprintId ?? ALL_SPRINTS_VALUE;

  function handleSprintChange(value: string) {
    if (value === ALL_SPRINTS_VALUE) {
      router.push(`/projects/${initialData.project.id}/dependencies`);
    } else {
      router.push(`/projects/${initialData.project.id}/dependencies?sprintId=${value}`);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-foreground">
              <GitBranch className="h-6 w-6 text-primary" />
              <span>Sơ đồ Phụ thuộc · {initialData.project.name}</span>
            </h1>
            <ProjectStatusBadge status={initialData.project.status} />
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Trực quan hóa chuỗi tiền điều kiện (DAG), tự động tính Đường găng (Critical Path) và
            cảnh báo nút thắt cổ chai.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="w-[220px]">
            <Select value={currentValue} onValueChange={handleSprintChange}>
              <SelectTrigger aria-label="Lọc theo Sprint">
                <SelectValue placeholder="Toàn bộ Project" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_SPRINTS_VALUE}>Toàn bộ Project</SelectItem>
                {initialData.sprints.map((sprint) => (
                  <SelectItem key={sprint.id} value={sprint.id}>
                    {sprint.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href={`/projects/${initialData.project.id}`}>
              <ArrowLeft className="h-4 w-4" />
              <span>Quay lại Project</span>
            </Link>
          </Button>
        </div>
      </div>

      <DependencyGraphView
        projectId={initialData.project.id}
        graph={initialData.graph}
      />
    </div>
  );
}
