"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { DocumentCategory, type ProjectStatus } from "@prisma/client";
import { toast } from "sonner";
import { buildUpdatedQueryUrl } from "@/lib/search-params";
import { usePropSyncedState } from "@/lib/use-prop-synced-state";
import {
  createDocumentAction,
  deleteDocumentAction,
  updateDocumentAction,
} from "@/modules/documents/document.actions";
import type {
  AccessibleProjectOptionDTO,
  DocumentDTO,
  DocumentSprintSummaryDTO,
} from "@/modules/documents/document.types";
import { validateDocumentUrl } from "@/modules/documents/document.validation";

export interface UseDocumentLibraryParams {
  mode: "global" | "project";
  initialDocuments: DocumentDTO[];
  fixedProject?: {
    id: string;
    name: string;
    status: ProjectStatus;
    canManageDocuments: boolean;
    sprints: DocumentSprintSummaryDTO[];
  };
  accessibleProjects: AccessibleProjectOptionDTO[];
  initialFilters?: {
    search?: string;
    category?: string;
    projectId?: string;
    sprintId?: string;
  };
}

export function useDocumentLibrary({
  mode,
  initialDocuments,
  fixedProject,
  accessibleProjects,
  initialFilters,
}: UseDocumentLibraryParams) {
  const router = useRouter();
  const pathname = usePathname();
  const [isNavigating, startTransition] = React.useTransition();
  const [documents, setDocuments] = usePropSyncedState<DocumentDTO[]>(initialDocuments);

  // Filter states
  const [searchTerm, setSearchTerm] = React.useState(initialFilters?.search ?? "");
  const [categoryFilter, setCategoryFilter] = usePropSyncedState<string>(
    initialFilters?.category ?? "ALL"
  );
  const [projectFilter, setProjectFilter] = usePropSyncedState<string>(
    fixedProject ? fixedProject.id : (initialFilters?.projectId ?? "ALL")
  );
  const [sprintFilter, setSprintFilter] = usePropSyncedState<string>(
    initialFilters?.sprintId ?? "ALL"
  );

  const navigateWithQuery = React.useCallback(
    (overrides?: {
      page?: number;
      search?: string;
      category?: string;
      projectId?: string;
      sprintId?: string;
    }) => {
      const nextPage = overrides?.page ?? 1;
      const nextSearch = (overrides?.search ?? searchTerm).trim();
      const nextCategory = overrides?.category ?? categoryFilter;
      const nextProjectId = overrides?.projectId ?? projectFilter;
      const nextSprintId = overrides?.sprintId ?? sprintFilter;

      const targetUrl = buildUpdatedQueryUrl(pathname, {
        page: nextPage > 1 ? nextPage : undefined,
        search: nextSearch || undefined,
        category: nextCategory !== "ALL" ? nextCategory : undefined,
        projectId: mode === "global" && nextProjectId !== "ALL" ? nextProjectId : undefined,
        sprintId: nextSprintId !== "ALL" ? nextSprintId : undefined,
      });

      startTransition(() => {
        router.push(targetUrl);
      });
    },
    [pathname, router, mode, searchTerm, categoryFilter, projectFilter, sprintFilter]
  );

  React.useEffect(() => {
    if (!initialFilters) return;
    const trimmedCurrent = searchTerm.trim();
    const trimmedInitial = (initialFilters.search ?? "").trim();
    if (trimmedCurrent === trimmedInitial) return;

    const timer = window.setTimeout(() => {
      navigateWithQuery({ page: 1, search: trimmedCurrent });
    }, 350);

    return () => window.clearTimeout(timer);
  }, [searchTerm, initialFilters, navigateWithQuery]);

  // Create / Edit Dialog state
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingDoc, setEditingDoc] = React.useState<DocumentDTO | null>(null);
  const [formProjectId, setFormProjectId] = React.useState<string>(
    fixedProject?.id ?? accessibleProjects.find((p) => p.canManageDocuments)?.id ?? ""
  );
  const [formTitle, setFormTitle] = React.useState("");
  const [formUrl, setFormUrl] = React.useState("");
  const [formCategory, setFormCategory] = React.useState<DocumentCategory>(
    DocumentCategory.SPECIFICATION
  );
  const [formSprintId, setFormSprintId] = React.useState<string>("NONE");
  const [formDescription, setFormDescription] = React.useState("");
  const [formIsPinned, setFormIsPinned] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [pinningDocId, setPinningDocId] = React.useState<string | null>(null);

  // Delete AlertDialog state
  const [deletingDoc, setDeletingDoc] = React.useState<DocumentDTO | null>(null);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const manageableProjects = React.useMemo(
    () => accessibleProjects.filter((p) => p.canManageDocuments),
    [accessibleProjects]
  );

  const canCreateAny =
    mode === "project" ? Boolean(fixedProject?.canManageDocuments) : manageableProjects.length > 0;

  const canManageDocumentRow = React.useCallback(
    (doc: DocumentDTO): boolean => {
      if (mode === "project" && fixedProject) {
        return fixedProject.canManageDocuments;
      }
      const proj = accessibleProjects.find((p) => p.id === doc.projectId);
      return Boolean(proj?.canManageDocuments);
    },
    [mode, fixedProject, accessibleProjects]
  );

  const availableSprintsForFilter = React.useMemo(() => {
    if (mode === "project" && fixedProject) return fixedProject.sprints;
    if (projectFilter !== "ALL") {
      return accessibleProjects.find((p) => p.id === projectFilter)?.sprints ?? [];
    }
    return [];
  }, [mode, fixedProject, projectFilter, accessibleProjects]);

  const availableSprintsForForm = React.useMemo(() => {
    if (mode === "project" && fixedProject) return fixedProject.sprints;
    const targetProjectId = editingDoc ? editingDoc.projectId : formProjectId;
    return accessibleProjects.find((p) => p.id === targetProjectId)?.sprints ?? [];
  }, [mode, fixedProject, editingDoc, formProjectId, accessibleProjects]);

  const filteredDocuments = React.useMemo(() => {
    return documents.filter((doc) => {
      if (mode === "global" && projectFilter !== "ALL" && doc.projectId !== projectFilter) {
        return false;
      }
      if (categoryFilter !== "ALL" && doc.category !== categoryFilter) return false;
      if (sprintFilter === "NONE" && doc.sprintId !== null) return false;
      if (sprintFilter !== "ALL" && sprintFilter !== "NONE" && doc.sprintId !== sprintFilter) {
        return false;
      }
      if (searchTerm.trim()) {
        const q = searchTerm.trim().toLowerCase();
        const match =
          doc.title.toLowerCase().includes(q) ||
          (doc.description?.toLowerCase().includes(q) ?? false) ||
          (doc.url ?? "").toLowerCase().includes(q) ||
          doc.project.name.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [documents, mode, projectFilter, categoryFilter, sprintFilter, searchTerm]);

  function openCreateDialog() {
    setEditingDoc(null);
    const defaultProjId =
      fixedProject?.id ??
      (projectFilter !== "ALL" && manageableProjects.some((p) => p.id === projectFilter)
        ? projectFilter
        : (manageableProjects[0]?.id ?? ""));
    setFormProjectId(defaultProjId);
    setFormTitle("");
    setFormUrl("");
    setFormCategory(DocumentCategory.SPECIFICATION);
    setFormSprintId("NONE");
    setFormDescription("");
    setFormIsPinned(false);
    setFormError(null);
    setDialogOpen(true);
  }

  function openEditDialog(doc: DocumentDTO) {
    setEditingDoc(doc);
    setFormProjectId(doc.projectId);
    setFormTitle(doc.title);
    setFormUrl(doc.url ?? "");
    setFormCategory(doc.category);
    setFormSprintId(doc.sprintId ?? "NONE");
    setFormDescription(doc.description ?? "");
    setFormIsPinned(doc.isPinned);
    setFormError(null);
    setDialogOpen(true);
  }

  async function handleTogglePin(doc: DocumentDTO) {
    setPinningDocId(doc.id);
    try {
      const res = await updateDocumentAction(doc.id, { isPinned: !doc.isPinned });
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      setDocuments((prev) => prev.map((d) => (d.id === res.data.id ? res.data : d)));
      toast.success(
        res.data.isPinned
          ? `Đã ghim "${res.data.title}" lên thanh Đồ nghề.`
          : `Đã bỏ ghim "${res.data.title}".`
      );
      router.refresh();
    } finally {
      setPinningDocId(null);
    }
  }

  async function handleFormSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);

    const urlValidation = validateDocumentUrl(formUrl);
    if (!urlValidation.valid) {
      setFormError(urlValidation.reason ?? "Liên kết tài liệu không hợp lệ.");
      return;
    }

    const targetProjectId = fixedProject ? fixedProject.id : formProjectId;
    if (!targetProjectId) {
      setFormError("Vui lòng chọn Project cho tài liệu.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title: formTitle,
        url: formUrl,
        category: formCategory,
        description: formDescription || null,
        sprintId: formSprintId === "NONE" ? null : formSprintId,
        isPinned: formIsPinned,
      };
      const res = editingDoc
        ? await updateDocumentAction(editingDoc.id, payload)
        : await createDocumentAction(targetProjectId, payload);

      if (!res.ok) {
        setFormError(res.error.message);
        toast.error(res.error.message);
        return;
      }
      setDocuments((prev) =>
        editingDoc ? prev.map((d) => (d.id === res.data.id ? res.data : d)) : [res.data, ...prev]
      );
      toast.success(
        editingDoc
          ? `Đã cập nhật tài liệu "${res.data.title}".`
          : `Đã thêm tài liệu "${res.data.title}".`
      );
      setDialogOpen(false);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingDoc) return;
    setDeleteError(null);
    setDeleting(true);
    try {
      const deletedTitle = deletingDoc.title;
      const res = await deleteDocumentAction(deletingDoc.id);
      if (!res.ok) {
        setDeleteError(res.error.message);
        toast.error(res.error.message);
        return;
      }
      setDocuments((prev) => prev.filter((d) => d.id !== deletingDoc.id));
      setDeletingDoc(null);
      toast.success(`Đã xóa tài liệu "${deletedTitle}".`);
      router.refresh();
    } finally {
      setDeleting(false);
    }
  }

  return {
    isNavigating,
    searchTerm,
    setSearchTerm,
    categoryFilter,
    setCategoryFilter,
    projectFilter,
    setProjectFilter,
    sprintFilter,
    setSprintFilter,
    navigateWithQuery,
    dialogOpen,
    setDialogOpen,
    editingDoc,
    formProjectId,
    setFormProjectId,
    formTitle,
    setFormTitle,
    formUrl,
    setFormUrl,
    formCategory,
    setFormCategory,
    formSprintId,
    setFormSprintId,
    formDescription,
    setFormDescription,
    formIsPinned,
    setFormIsPinned,
    formError,
    submitting,
    pinningDocId,
    deletingDoc,
    setDeletingDoc,
    deleteError,
    setDeleteError,
    deleting,
    manageableProjects,
    canCreateAny,
    canManageDocumentRow,
    availableSprintsForFilter,
    availableSprintsForForm,
    filteredDocuments,
    openCreateDialog,
    openEditDialog,
    handleTogglePin,
    handleFormSubmit,
    handleConfirmDelete,
  };
}
