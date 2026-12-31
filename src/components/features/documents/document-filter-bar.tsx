"use client";

import * as React from "react";
import { DocumentCategory, ProjectStatus } from "@prisma/client";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import type {
  AccessibleProjectOptionDTO,
  DocumentSprintSummaryDTO,
} from "@/modules/documents/document.types";
import { DOCUMENT_CATEGORY_LABELS } from "./document-table";

interface DocumentFilterBarProps {
  mode: "global" | "project";
  searchTerm: string;
  onSearchTermChange: (value: string) => void;
  onSearchEnter: (value: string) => void;
  projectFilter: string;
  onProjectFilterChange: (value: string) => void;
  categoryFilter: string;
  onCategoryFilterChange: (value: string) => void;
  sprintFilter: string;
  onSprintFilterChange: (value: string) => void;
  accessibleProjects: AccessibleProjectOptionDTO[];
  availableSprintsForFilter: DocumentSprintSummaryDTO[];
}

export function DocumentFilterBar({
  mode,
  searchTerm,
  onSearchTermChange,
  onSearchEnter,
  projectFilter,
  onProjectFilterChange,
  categoryFilter,
  onCategoryFilterChange,
  sprintFilter,
  onSprintFilterChange,
  accessibleProjects,
  availableSprintsForFilter,
}: DocumentFilterBarProps) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Tìm theo tiêu đề, mô tả, URL..."
          value={searchTerm}
          onChange={(e) => onSearchTermChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              onSearchEnter(e.currentTarget.value);
            }
          }}
          className="pl-9"
        />
      </div>

      {mode === "global" && (
        <select
          value={projectFilter}
          onChange={(e) => onProjectFilterChange(e.target.value)}
          aria-label="Lọc theo Project"
          className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        >
          <option value="ALL">Tất cả Project ({accessibleProjects.length})</option>
          {accessibleProjects.map((proj) => (
            <option key={proj.id} value={proj.id}>
              {proj.name} {proj.status === ProjectStatus.ARCHIVED ? "(Archived)" : ""}
            </option>
          ))}
        </select>
      )}

      <select
        value={categoryFilter}
        onChange={(e) => onCategoryFilterChange(e.target.value)}
        aria-label="Lọc theo danh mục"
        className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
      >
        <option value="ALL">Tất cả danh mục</option>
        {(Object.keys(DOCUMENT_CATEGORY_LABELS) as DocumentCategory[]).map((cat) => (
          <option key={cat} value={cat}>
            {DOCUMENT_CATEGORY_LABELS[cat]}
          </option>
        ))}
      </select>

      {(mode === "project" || projectFilter !== "ALL") && (
        <select
          value={sprintFilter}
          onChange={(e) => onSprintFilterChange(e.target.value)}
          aria-label="Lọc theo Sprint"
          className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        >
          <option value="ALL">Tất cả Sprint</option>
          <option value="NONE">Tài liệu chung (Không gắn Sprint)</option>
          {availableSprintsForFilter.map((sp) => (
            <option key={sp.id} value={sp.id}>
              Sprint: {sp.name}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
