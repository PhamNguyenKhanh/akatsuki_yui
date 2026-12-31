"use client";

import * as React from "react";
import { ProjectStatus } from "@prisma/client";
import { Archive, FileText, Plus } from "lucide-react";
import { UrlPaginationControls } from "@/components/shared/url-pagination-controls";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type {
  AccessibleProjectOptionDTO,
  DocumentDTO,
  DocumentSprintSummaryDTO,
} from "@/modules/documents/document.types";
import { DocumentDeleteDialog } from "./document-delete-dialog";
import { DocumentFilterBar } from "./document-filter-bar";
import { DocumentFormDialog } from "./document-form-dialog";
import { DOCUMENT_CATEGORY_LABELS, DocumentTable } from "./document-table";
import { useDocumentLibrary } from "./use-document-library";

export { DOCUMENT_CATEGORY_LABELS };

interface DocumentLibraryClientProps {
  mode: "global" | "project";
  initialDocuments: DocumentDTO[];
  fixedProject?: {
    id: string;
    name: string;
    status: ProjectStatus;
    canManageDocuments: boolean;
    sprints: DocumentSprintSummaryDTO[];
  };
  accessibleProjects?: AccessibleProjectOptionDTO[];
  initialPagination?: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
  initialFilters?: {
    search?: string;
    category?: string;
    projectId?: string;
    sprintId?: string;
  };
}

export function DocumentLibraryClient({
  mode,
  initialDocuments,
  fixedProject,
  accessibleProjects = [],
  initialPagination,
  initialFilters,
}: DocumentLibraryClientProps) {
  const lib = useDocumentLibrary({
    mode,
    initialDocuments,
    fixedProject,
    accessibleProjects,
    initialFilters,
  });

  return (
    <div className="space-y-6">
      {mode === "project" && fixedProject?.status === ProjectStatus.ARCHIVED && (
        <Alert>
          <Archive className="h-4 w-4" />
          <AlertTitle>Project đang ở trạng thái Lưu trữ (ARCHIVED)</AlertTitle>
          <AlertDescription>
            Thư viện tài liệu của Project này đang ở chế độ chỉ đọc (Read-only). Mọi thao tác thêm,
            cập nhật hoặc xóa tài liệu đã bị khóa theo quy tắc.
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileText className="h-5 w-5 text-slate-700" />
              <span>
                {mode === "project"
                  ? `Tài liệu Project (${initialPagination?.totalItems ?? lib.filteredDocuments.length})`
                  : `Danh mục Tài liệu (${initialPagination?.totalItems ?? lib.filteredDocuments.length})`}
              </span>
            </CardTitle>
            <CardDescription>
              Lưu trữ và phân loại liên kết tài liệu chính thức trên Google Drive / Google Docs.
            </CardDescription>
          </div>

          {lib.canCreateAny && (
            <Button onClick={lib.openCreateDialog} size="sm">
              <Plus className="h-4 w-4" />
              <span>Thêm tài liệu</span>
            </Button>
          )}
        </CardHeader>

        <CardContent className="space-y-4">
          <DocumentFilterBar
            mode={mode}
            searchTerm={lib.searchTerm}
            onSearchTermChange={lib.setSearchTerm}
            onSearchEnter={(val) => lib.navigateWithQuery({ page: 1, search: val })}
            projectFilter={lib.projectFilter}
            onProjectFilterChange={(nextProj) => {
              lib.setProjectFilter(nextProj);
              lib.setSprintFilter("ALL");
              if (initialFilters) {
                lib.navigateWithQuery({ page: 1, projectId: nextProj, sprintId: "ALL" });
              }
            }}
            categoryFilter={lib.categoryFilter}
            onCategoryFilterChange={(nextCategory) => {
              lib.setCategoryFilter(nextCategory);
              if (initialFilters) lib.navigateWithQuery({ page: 1, category: nextCategory });
            }}
            sprintFilter={lib.sprintFilter}
            onSprintFilterChange={(nextSprint) => {
              lib.setSprintFilter(nextSprint);
              if (initialFilters) lib.navigateWithQuery({ page: 1, sprintId: nextSprint });
            }}
            accessibleProjects={accessibleProjects}
            availableSprintsForFilter={lib.availableSprintsForFilter}
          />

          <DocumentTable
            mode={mode}
            documents={lib.filteredDocuments}
            pinningDocId={lib.pinningDocId}
            canManageDocumentRow={lib.canManageDocumentRow}
            onTogglePin={lib.handleTogglePin}
            onEdit={lib.openEditDialog}
            onRequestDelete={(doc) => {
              lib.setDeleteError(null);
              lib.setDeletingDoc(doc);
            }}
          />

          {initialPagination && (
            <UrlPaginationControls
              page={initialPagination.page}
              pageSize={initialPagination.pageSize}
              totalItems={initialPagination.totalItems}
              totalPages={initialPagination.totalPages}
              itemLabel="tài liệu"
              isLoading={lib.isNavigating}
              onPageChange={(nextPage) => lib.navigateWithQuery({ page: nextPage })}
            />
          )}
        </CardContent>
      </Card>

      <DocumentFormDialog
        open={lib.dialogOpen}
        onOpenChange={lib.setDialogOpen}
        form={{
          projectId: lib.formProjectId,
          title: lib.formTitle,
          url: lib.formUrl,
          category: lib.formCategory,
          sprintId: lib.formSprintId,
          description: lib.formDescription,
          isPinned: lib.formIsPinned,
          error: lib.formError,
          submitting: lib.submitting,
        }}
        options={{
          mode,
          editingDoc: lib.editingDoc,
          manageableProjects: lib.manageableProjects,
          availableSprintsForForm: lib.availableSprintsForForm,
        }}
        actions={{
          onProjectIdChange: lib.setFormProjectId,
          onTitleChange: lib.setFormTitle,
          onUrlChange: lib.setFormUrl,
          onCategoryChange: lib.setFormCategory,
          onSprintIdChange: lib.setFormSprintId,
          onDescriptionChange: lib.setFormDescription,
          onIsPinnedChange: lib.setFormIsPinned,
          onSubmit: lib.handleFormSubmit,
        }}
      />

      <DocumentDeleteDialog
        deletingDoc={lib.deletingDoc}
        deleteError={lib.deleteError}
        deleting={lib.deleting}
        onClose={() => lib.setDeletingDoc(null)}
        onConfirm={lib.handleConfirmDelete}
      />
    </div>
  );
}
