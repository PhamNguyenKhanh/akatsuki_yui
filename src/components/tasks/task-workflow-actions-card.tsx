"use client";

import * as React from "react";
import { ExternalLink } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { sanitizeExternalHttpUrl } from "@/lib/safe-url";
import { formatHcmDateTimeVi, formatHcmDateVi } from "@/lib/timezone";

export function formatTaskDateVi(value: Date | string | null): string {
  if (!value) return "Chưa thiết lập";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "Chưa thiết lập";
  return formatHcmDateVi(date);
}

export function formatTaskDateTimeVi(value: Date | string | null): string {
  if (!value) return "Chưa thiết lập";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "Chưa thiết lập";
  return formatHcmDateTimeVi(date);
}

interface TaskWorkflowActionsCardProps {
  referenceLinks: string[];
  progressNotes: string | null;
  progressNotesInput: string;
  referenceLinksText: string;
  canEditProgress: boolean;
  progressBusy: boolean;
  progressError: string | null;
  onProgressNotesChange: (value: string) => void;
  onReferenceLinksTextChange: (value: string) => void;
  onSubmitProgress: (event: React.FormEvent<HTMLFormElement>) => void;
}

export function TaskWorkflowActionsCard({
  referenceLinks,
  progressNotes,
  progressNotesInput,
  referenceLinksText,
  canEditProgress,
  progressBusy,
  progressError,
  onProgressNotesChange,
  onReferenceLinksTextChange,
  onSubmitProgress,
}: TaskWorkflowActionsCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Tiến độ thực hiện &amp; Liên kết tham chiếu</CardTitle>
        <CardDescription>
          Thành viên được phân công có thể cập nhật ghi chú tiến độ và đường dẫn PR/tài liệu tại
          đây.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {referenceLinks.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Liên kết hiện tại ({referenceLinks.length})
            </p>
            <ul className="space-y-1">
              {referenceLinks.map((link) => {
                const safeLink = sanitizeExternalHttpUrl(link);
                if (!safeLink) {
                  return null;
                }
                return (
                  <li key={safeLink} className="text-sm">
                    <a
                      href={safeLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 break-all text-primary underline"
                    >
                      <span>{safeLink}</span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {canEditProgress ? (
          <form onSubmit={onSubmitProgress} className="space-y-3 border-t border-border pt-3">
            {progressError && (
              <Alert variant="destructive">
                <AlertDescription>{progressError}</AlertDescription>
              </Alert>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="progress-notes">Ghi chú tiến độ</Label>
              <Textarea
                id="progress-notes"
                rows={3}
                value={progressNotesInput}
                onChange={(e) => onProgressNotesChange(e.target.value)}
                placeholder="Cập nhật kết quả công việc, vướng mắc hiện tại hoặc checklist đã xong..."
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="progress-links">
                Liên kết tham chiếu (mỗi dòng 1 URL http/https, tối đa 20)
              </Label>
              <Textarea
                id="progress-links"
                rows={2}
                value={referenceLinksText}
                onChange={(e) => onReferenceLinksTextChange(e.target.value)}
                placeholder="https://github.com/org/repo/pull/12"
              />
            </div>
            <div className="flex justify-end">
              <Button type="submit" size="sm" disabled={progressBusy}>
                {progressBusy ? "Đang lưu..." : "Lưu tiến độ"}
              </Button>
            </div>
          </form>
        ) : (
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Ghi chú tiến độ
            </p>
            <p className="whitespace-pre-wrap text-sm text-slate-700">
              {progressNotes ?? "Chưa có ghi chú tiến độ."}
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
