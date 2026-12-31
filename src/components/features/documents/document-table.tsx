"use client";

import * as React from "react";
import Link from "next/link";
import { DocumentCategory } from "@prisma/client";
import {
  ExternalLink,
  FileText,
  FolderKanban,
  Layers,
  Pencil,
  Pin,
  PinOff,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { detectDocumentBrand } from "@/lib/document-brand";
import { sanitizeDocumentReadUrl } from "@/lib/safe-url";
import { cn } from "@/lib/utils";
import type { DocumentDTO } from "@/modules/documents/document.types";

export const DOCUMENT_CATEGORY_LABELS: Record<DocumentCategory, string> = {
  SPECIFICATION: "Đặc tả (Specification)",
  DESIGN: "Thiết kế (Design)",
  REPORT: "Báo cáo (Report)",
  OTHER: "Khác (Other)",
};

function getCategoryBadgeVariant(
  category: DocumentCategory
): "default" | "secondary" | "outline" | "destructive" {
  switch (category) {
    case DocumentCategory.SPECIFICATION:
      return "default";
    case DocumentCategory.DESIGN:
      return "secondary";
    case DocumentCategory.REPORT:
      return "outline";
    default:
      return "outline";
  }
}

function formatDateTime(isoString: string): string {
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(isoString));
}

interface DocumentTableProps {
  mode: "global" | "project";
  documents: DocumentDTO[];
  pinningDocId: string | null;
  canManageDocumentRow: (doc: DocumentDTO) => boolean;
  onTogglePin: (doc: DocumentDTO) => Promise<void>;
  onEdit: (doc: DocumentDTO) => void;
  onRequestDelete: (doc: DocumentDTO) => void;
}

export function DocumentTable({
  mode,
  documents,
  pinningDocId,
  canManageDocumentRow,
  onTogglePin,
  onEdit,
  onRequestDelete,
}: DocumentTableProps) {
  if (documents.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border p-8 text-center">
        <FileText className="mx-auto h-8 w-8 text-muted-foreground" />
        <p className="mt-2 text-sm font-medium text-slate-900">Chưa có tài liệu nào phù hợp</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Hãy thêm liên kết Google Drive hoặc Google Docs để chia sẻ tài liệu với nhóm.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-md border border-border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Tài liệu</TableHead>
            {mode === "global" && <TableHead>Project</TableHead>}
            <TableHead>Danh mục</TableHead>
            <TableHead>Sprint liên kết</TableHead>
            <TableHead>Người đăng</TableHead>
            <TableHead>Cập nhật</TableHead>
            <TableHead className="text-right">Thao tác</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {documents.map((doc) => {
            const rowManageable = canManageDocumentRow(doc);
            const safeDocUrl = sanitizeDocumentReadUrl(doc.url);
            const brand = detectDocumentBrand(safeDocUrl);
            return (
              <TableRow key={doc.id}>
                <TableCell className="max-w-xs space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={cn(
                        "inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-medium",
                        brand.badgeClassName
                      )}
                    >
                      {brand.label}
                    </span>
                    {doc.isPinned && (
                      <Badge variant="secondary" className="gap-1 px-1.5 py-0 text-[10px]">
                        <Pin className="h-2.5 w-2.5" />
                        <span>Đã ghim</span>
                      </Badge>
                    )}
                  </div>
                  {safeDocUrl ? (
                    <a
                      href={safeDocUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex items-center gap-1.5 font-medium text-slate-900 hover:text-primary hover:underline"
                    >
                      <span>{doc.title}</span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    </a>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 font-medium text-slate-900">
                      <span>{doc.title}</span>
                      <Badge variant="outline" className="text-[10px]">
                        Liên kết không hợp lệ
                      </Badge>
                    </span>
                  )}
                  {doc.description && (
                    <p className="line-clamp-2 text-xs text-muted-foreground">{doc.description}</p>
                  )}
                </TableCell>

                {mode === "global" && (
                  <TableCell>
                    <Link
                      href={`/projects/${doc.projectId}/documents`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:underline"
                    >
                      <FolderKanban className="h-3.5 w-3.5 text-muted-foreground" />
                      <span>{doc.project.name}</span>
                    </Link>
                  </TableCell>
                )}

                <TableCell>
                  <Badge variant={getCategoryBadgeVariant(doc.category)}>
                    {DOCUMENT_CATEGORY_LABELS[doc.category]}
                  </Badge>
                </TableCell>

                <TableCell className="text-xs text-slate-700">
                  {doc.sprint ? (
                    <Link
                      href={`/projects/${doc.projectId}/sprints/${doc.sprint.id}`}
                      className="inline-flex items-center gap-1 hover:underline"
                    >
                      <Layers className="h-3.5 w-3.5 text-muted-foreground" />
                      <span>{doc.sprint.name}</span>
                    </Link>
                  ) : (
                    <span className="text-muted-foreground">Chung toàn Project</span>
                  )}
                </TableCell>

                <TableCell className="text-xs">
                  <div className="font-medium text-slate-900">{doc.uploadedBy.fullName}</div>
                  <div className="text-muted-foreground">{doc.uploadedBy.email}</div>
                </TableCell>

                <TableCell className="text-xs text-muted-foreground">
                  {formatDateTime(doc.updatedAt)}
                </TableCell>

                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-1">
                    {safeDocUrl && (
                      <Button asChild variant="ghost" size="sm">
                        <a
                          href={safeDocUrl}
                          target="_blank"
                          rel="noreferrer noopener"
                          title={`Mở trên ${brand.label}`}
                        >
                          <ExternalLink className="h-4 w-4" />
                          <span className="sr-only">Mở liên kết</span>
                        </a>
                      </Button>
                    )}

                    {rowManageable && (
                      <>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={pinningDocId === doc.id}
                          onClick={() => void onTogglePin(doc)}
                          title={
                            doc.isPinned
                              ? "Bỏ ghim khỏi thanh Đồ nghề"
                              : "Ghim lên thanh Đồ nghề dự án"
                          }
                          className={doc.isPinned ? "text-primary" : undefined}
                        >
                          {doc.isPinned ? (
                            <PinOff className="h-4 w-4" />
                          ) : (
                            <Pin className="h-4 w-4" />
                          )}
                          <span className="sr-only">{doc.isPinned ? "Bỏ ghim" : "Ghim"}</span>
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onEdit(doc)}
                          title="Chỉnh sửa tài liệu"
                        >
                          <Pencil className="h-4 w-4" />
                          <span className="sr-only">Chỉnh sửa</span>
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => onRequestDelete(doc)}
                          title="Xóa tài liệu"
                        >
                          <Trash2 className="h-4 w-4" />
                          <span className="sr-only">Xóa</span>
                        </Button>
                      </>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
