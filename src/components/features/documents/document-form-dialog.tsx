"use client";

import * as React from "react";
import { DocumentCategory } from "@prisma/client";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type {
  AccessibleProjectOptionDTO,
  DocumentDTO,
  DocumentSprintSummaryDTO,
} from "@/modules/documents/document.types";
import { DOCUMENT_CATEGORY_LABELS } from "./document-table";

export interface DocumentFormDialogFormState {
  projectId: string;
  title: string;
  url: string;
  category: DocumentCategory;
  sprintId: string;
  description: string;
  isPinned: boolean;
  error: string | null;
  submitting: boolean;
}

export interface DocumentFormDialogOptions {
  mode: "global" | "project";
  editingDoc: DocumentDTO | null;
  manageableProjects: AccessibleProjectOptionDTO[];
  availableSprintsForForm: DocumentSprintSummaryDTO[];
}

export interface DocumentFormDialogActions {
  onProjectIdChange: (value: string) => void;
  onTitleChange: (value: string) => void;
  onUrlChange: (value: string) => void;
  onCategoryChange: (value: DocumentCategory) => void;
  onSprintIdChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  onIsPinnedChange: (value: boolean) => void;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
}

interface DocumentFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  form: DocumentFormDialogFormState;
  options: DocumentFormDialogOptions;
  actions: DocumentFormDialogActions;
}

export function DocumentFormDialog({
  open,
  onOpenChange,
  form,
  options,
  actions,
}: DocumentFormDialogProps) {
  const { mode, editingDoc, manageableProjects, availableSprintsForForm } = options;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {editingDoc ? "Cập nhật tài liệu / đồ nghề" : "Thêm tài liệu / đồ nghề dự án"}
          </DialogTitle>
          <DialogDescription>
            Hỗ trợ liên kết HTTPS an toàn: Google Drive/Docs, Figma, GitHub, Postman, Notion, Canva,
            Vercel, Miro, Swagger hoặc Web Link khác.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={actions.onSubmit} className="space-y-4">
          {form.error && (
            <Alert variant="destructive">
              <AlertDescription>{form.error}</AlertDescription>
            </Alert>
          )}

          {mode === "global" && !editingDoc && (
            <div className="space-y-1.5">
              <Label htmlFor="doc-project">Project *</Label>
              <select
                id="doc-project"
                value={form.projectId}
                onChange={(e) => {
                  actions.onProjectIdChange(e.target.value);
                  actions.onSprintIdChange("NONE");
                }}
                required
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                <option value="" disabled>
                  -- Chọn Project --
                </option>
                {manageableProjects.map((proj) => (
                  <option key={proj.id} value={proj.id}>
                    {proj.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="doc-title">Tiêu đề tài liệu *</Label>
            <Input
              id="doc-title"
              value={form.title}
              onChange={(e) => actions.onTitleChange(e.target.value)}
              placeholder="VD: Đặc tả yêu cầu phần mềm SRS v1.2"
              maxLength={200}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="doc-url">Liên kết HTTPS (Drive, Figma, GitHub, Postman...) *</Label>
            <Input
              id="doc-url"
              type="url"
              value={form.url}
              onChange={(e) => actions.onUrlChange(e.target.value)}
              placeholder="https://www.figma.com/file/... hoặc https://docs.google.com/..."
              required
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="doc-category">Danh mục *</Label>
              <select
                id="doc-category"
                value={form.category}
                onChange={(e) => actions.onCategoryChange(e.target.value as DocumentCategory)}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                {(Object.keys(DOCUMENT_CATEGORY_LABELS) as DocumentCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {DOCUMENT_CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="doc-sprint">Gắn với Sprint (Tùy chọn)</Label>
              <select
                id="doc-sprint"
                value={form.sprintId}
                onChange={(e) => actions.onSprintIdChange(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                <option value="NONE">Không gắn Sprint (Tài liệu chung)</option>
                {availableSprintsForForm.map((sp) => (
                  <option key={sp.id} value={sp.id}>
                    {sp.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="doc-description">Mô tả ngắn (Tùy chọn)</Label>
            <Textarea
              id="doc-description"
              value={form.description}
              onChange={(e) => actions.onDescriptionChange(e.target.value)}
              placeholder="Ghi chú phiên bản, nội dung chính hoặc tài khoản test..."
              rows={3}
              maxLength={2000}
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 rounded-md border border-border bg-muted/30 px-3 py-2 text-sm">
            <input
              type="checkbox"
              checked={form.isPinned}
              onChange={(e) => actions.onIsPinnedChange(e.target.checked)}
              className="h-4 w-4 rounded border-input accent-primary"
            />
            <span>Ghim lên thanh &quot;Đồ nghề dự án&quot; ở đầu trang</span>
          </label>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={form.submitting}
            >
              Hủy
            </Button>
            <Button type="submit" disabled={form.submitting}>
              {form.submitting ? "Đang lưu..." : editingDoc ? "Lưu thay đổi" : "Thêm tài liệu"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
