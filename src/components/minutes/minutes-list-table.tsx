"use client";

import * as React from "react";
import {
  CalendarClock,
  Download,
  FileText,
  Pencil,
  Plus,
  Settings2,
  Trash2,
  Users,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateDdMmYyyy } from "@/modules/minutes/minutes.matcher";
import type { MeetingMinutesDTO, ProjectMinutesBundleDTO } from "@/modules/minutes/minutes.types";

interface MinutesListTableProps {
  projectId: string;
  config: ProjectMinutesBundleDTO["config"];
  minutesList: MeetingMinutesDTO[];
  capabilities: ProjectMinutesBundleDTO["capabilities"];
  deletingId: string | null;
  onOpenConfig: () => void;
  onOpenCreate: () => void;
  onOpenEdit: (minutes: MeetingMinutesDTO) => void;
  onDelete: (minutes: MeetingMinutesDTO) => void;
}

export function MinutesListTable({
  projectId,
  config,
  minutesList,
  capabilities,
  deletingId,
  onOpenConfig,
  onOpenCreate,
  onOpenEdit,
  onDelete,
}: MinutesListTableProps) {
  const [confirmingDelete, setConfirmingDelete] = React.useState<MeetingMinutesDTO | null>(null);

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2 text-lg">
            <FileText className="h-5 w-5 text-primary" />
            <span>Danh sách Biên bản họp ({minutesList.length})</span>
          </CardTitle>
          <CardDescription>
            Lưu trữ biên bản hướng dẫn đồ án theo mẫu chuẩn, tự động điền thông tin từ cuộc họp
            &amp; cấu hình MSSV, hỗ trợ xuất file Word (.docx).
          </CardDescription>
        </div>
        <div className="flex flex-wrap gap-2">
          {capabilities.canEditConfig && (
            <Button type="button" variant="outline" size="sm" onClick={onOpenConfig}>
              <Settings2 className="h-4 w-4" />
              <span>Cấu hình lớp &amp; MSSV</span>
            </Button>
          )}
          {capabilities.canEditMinutes && (
            <Button type="button" size="sm" onClick={onOpenCreate}>
              <Plus className="h-4 w-4" />
              <span>Tạo biên bản mới</span>
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {config.studentRoster.length === 0 && (
          <Alert>
            <AlertTitle>Chưa có cấu hình danh sách MSSV</AlertTitle>
            <AlertDescription>
              Admin hoặc Project Leader có thể bấm &ldquo;Cấu hình lớp &amp; MSSV&rdquo; để điền sẵn
              mã lớp, tên đề tài, GVHD và họ tên đầy đủ + MSSV của từng thành viên để hệ thống tự
              động đối chiếu khi tạo biên bản.
            </AlertDescription>
          </Alert>
        )}

        {minutesList.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            Chưa có biên bản họp nào cho Project này. Hãy tạo biên bản mới hoặc bấm &ldquo;Tạo biên
            bản&rdquo; từ một cuộc họp.
          </div>
        ) : (
          <div className="space-y-3">
            {minutesList.map((item) => (
              <div
                key={item.id}
                className="rounded-lg border border-border bg-card p-4 transition-colors hover:bg-muted/20"
              >
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-foreground">{item.title}</h3>
                      {item.classCode && <Badge variant="secondary">{item.classCode}</Badge>}
                      {item.meetingTitle && (
                        <Badge variant="outline">Từ: {item.meetingTitle}</Badge>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <CalendarClock className="h-3.5 w-3.5" />
                        {item.startTime} – {item.endTime} ({item.durationText}),{" "}
                        {formatDateDdMmYyyy(item.meetingDate)}
                      </span>
                      <span>Địa điểm: {item.location}</span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" />
                        {item.students.length} sinh viên
                      </span>
                      <span>File: {item.fileName}.docx</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button asChild size="sm" variant="default">
                      <a
                        href={`/api/v1/projects/${projectId}/minutes/${item.id}/export`}
                        download={`${item.fileName}.docx`}
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Xuất .docx</span>
                      </a>
                    </Button>
                    {capabilities.canEditMinutes && (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => onOpenEdit(item)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>Sửa</span>
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={deletingId === item.id}
                          aria-label={`Xóa biên bản ${item.title}`}
                          onClick={() => setConfirmingDelete(item)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>

                <div className="mt-3 grid gap-2 rounded-md bg-muted/30 p-3 text-xs text-muted-foreground sm:grid-cols-2">
                  <div>
                    <span className="font-medium text-foreground">GVHD:</span>{" "}
                    {item.supervisingLecturer || "Chưa điền"}
                  </div>
                  <div>
                    <span className="font-medium text-foreground">Đề tài:</span>{" "}
                    {item.proposedTitle || "Chưa điền"}
                  </div>
                  <div className="sm:col-span-2">
                    <span className="font-medium text-foreground">Nội dung thảo luận:</span>{" "}
                    <span className="line-clamp-2 whitespace-pre-line">{item.guidanceContent}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      <AlertDialog
        open={confirmingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmingDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xác nhận xóa biên bản họp?</AlertDialogTitle>
            <AlertDialogDescription>
              Bạn có chắc chắn muốn xóa biên bản <strong>{confirmingDelete?.title}</strong>? Hành
              động này không thể hoàn tác.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletingId !== null}>Hủy</AlertDialogCancel>
            <AlertDialogAction
              disabled={deletingId !== null}
              onClick={(e) => {
                e.preventDefault();
                if (!confirmingDelete) return;
                const target = confirmingDelete;
                setConfirmingDelete(null);
                onDelete(target);
              }}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {deletingId !== null ? "Đang xóa..." : "Xác nhận xóa"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
