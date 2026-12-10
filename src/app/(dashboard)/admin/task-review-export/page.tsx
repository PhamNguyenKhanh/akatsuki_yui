import type { Metadata } from "next";
import { AdminTaskReviewExportClient } from "@/components/features/tasks/admin-task-review-export-client";
import { requireAdminOrRedirect } from "@/modules/authorization/require-auth";
import { getTaskReviewExportSummaryService } from "@/modules/tasks/task-review-export.service";

export const metadata: Metadata = {
  title: "Export Task Review (Admin)",
};

export default async function AdminTaskReviewExportPage() {
  const actor = await requireAdminOrRedirect();
  const initialSummary = await getTaskReviewExportSummaryService(actor, {
    includeArchived: true,
  });

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Task Review Export (Admin)
        </h1>
        <p className="text-sm text-muted-foreground">
          Thu thập và xuất toàn bộ dữ liệu Task trạng thái TODO, IN_PROGRESS hoặc REVIEW kèm đầy đủ
          ngữ cảnh (Project, Sprint, Assignees, Subtasks, Dependencies, Documents, Review, Result,
          Comments và History) để cung cấp đầu vào trực tiếp cho AI Agent.
        </p>
      </div>

      <AdminTaskReviewExportClient initialSummary={initialSummary} />
    </div>
  );
}
