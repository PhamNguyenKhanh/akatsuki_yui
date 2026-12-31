"use client";

import * as React from "react";
import Link from "next/link";
import { ProjectMeetingStatus } from "@prisma/client";
import {
  Ban,
  Calendar,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  ListPlus,
  Pencil,
  Plus,
  Trash2,
  Users,
  Video,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatHcmDateVi } from "@/lib/timezone";
import { formatMeetingZaloSummary } from "@/lib/zalo-summary";
import { CopyZaloButton } from "@/components/shared/copy-zalo-button";
import { FreeSlotFinderDialog } from "@/components/schedule/free-slot-finder-dialog";
import type { ProjectMeetingDTO } from "@/modules/meetings/meeting.types";
import type { MeetingFilter } from "./meeting-client-helpers";

interface MeetingListCardsProps {
  projectId: string;
  isArchived: boolean;
  canManage: boolean;
  submitting: boolean;
  filter: MeetingFilter;
  onFilterChange: (filter: MeetingFilter) => void;
  visibleMeetings: ProjectMeetingDTO[];
  referenceNowMs: number;
  onOpenCreate: () => void;
  onOpenEdit: (meeting: ProjectMeetingDTO) => void;
  onCancel: (meetingId: string) => Promise<void>;
  onDelete: (meetingId: string) => Promise<void>;
  onCopyUrl: (url: string) => Promise<void>;
}

export function MeetingListCards({
  projectId,
  isArchived,
  canManage,
  submitting,
  filter,
  onFilterChange,
  visibleMeetings,
  referenceNowMs,
  onOpenCreate,
  onOpenEdit,
  onCancel,
  onDelete,
  onCopyUrl,
}: MeetingListCardsProps) {
  return (
    <div className="space-y-4 lg:col-span-2">
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Video className="h-5 w-5 text-primary" />
              <span>Lịch cuộc họp ({visibleMeetings.length})</span>
            </CardTitle>
            <CardDescription>
              Hệ thống tự động chặn tạo cuộc họp trong quá khứ hoặc trùng lịch bận Schedule.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <FreeSlotFinderDialog projectId={projectId} />
            {canManage && (
              <Button type="button" size="sm" onClick={onOpenCreate}>
                <Plus className="h-4 w-4" />
                <span>Tạo cuộc họp mới</span>
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="inline-flex rounded-md border border-border bg-muted/40 p-1">
            {(
              [
                { key: "UPCOMING", label: "Sắp tới" },
                { key: "ALL", label: "Tất cả" },
                { key: "CANCELLED", label: "Đã hủy" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => onFilterChange(tab.key)}
                className={`cursor-pointer rounded px-3 py-1 text-xs font-medium transition-colors ${
                  filter === tab.key
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {visibleMeetings.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              Chưa có cuộc họp nào trong danh mục này.
            </div>
          ) : (
            <div className="space-y-3">
              {visibleMeetings.map((meeting) => {
                const isCancelled = meeting.status === ProjectMeetingStatus.CANCELLED;
                const startMs = new Date(meeting.startAt).getTime();
                const endMs = new Date(meeting.endAt).getTime();
                const isPast = endMs < referenceNowMs;
                const isOngoing =
                  !isCancelled && startMs <= referenceNowMs && endMs >= referenceNowMs;

                return (
                  <div
                    key={meeting.id}
                    className="space-y-3 rounded-lg border border-border bg-card p-4"
                  >
                    <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-semibold text-foreground">{meeting.title}</h3>
                          {isCancelled ? (
                            <Badge variant="destructive">Đã hủy</Badge>
                          ) : isOngoing ? (
                            <Badge variant="default">Đang diễn ra</Badge>
                          ) : isPast ? (
                            <Badge variant="secondary">Đã kết thúc</Badge>
                          ) : (
                            <Badge variant="outline">Sắp diễn ra</Badge>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5" />
                            {formatHcmDateVi(meeting.date)}
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono">
                            <Clock className="h-3.5 w-3.5" />
                            {meeting.startTime} – {meeting.endTime}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Users className="h-3.5 w-3.5" />
                            {meeting.participants.length} thành viên
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {!isCancelled && (
                          <Button asChild size="sm" variant="default">
                            <a href={meeting.meetUrl} target="_blank" rel="noreferrer noopener">
                              <Video className="h-3.5 w-3.5" />
                              <span>Tham gia Meet</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => void onCopyUrl(meeting.meetUrl)}
                          title="Sao chép link Meet"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </Button>
                        <CopyZaloButton
                          getText={() =>
                            formatMeetingZaloSummary({
                              title: meeting.title,
                              status: meeting.status,
                              isOngoing,
                              isPast,
                              dateText: formatHcmDateVi(meeting.date),
                              startTime: meeting.startTime,
                              endTime: meeting.endTime,
                              meetUrl: meeting.meetUrl,
                              participantNames: meeting.participants.map((p) => p.fullName),
                              description: meeting.description,
                              meetingsUrl:
                                typeof window !== "undefined"
                                  ? `${window.location.origin}/projects/${projectId}/meetings`
                                  : undefined,
                            })
                          }
                          successMessage="Đã copy biên bản cuộc họp chuẩn Zalo."
                        />
                        {!isArchived && (
                          <Button asChild size="sm" variant="outline" title="Tạo Task từ cuộc họp">
                            <Link
                              href={`/projects/${projectId}/tasks/new?title=${encodeURIComponent(
                                `[Họp] ${meeting.title}`
                              )}${
                                meeting.description
                                  ? `&description=${encodeURIComponent(meeting.description)}`
                                  : ""
                              }`}
                            >
                              <ListPlus className="h-3.5 w-3.5" />
                              <span>Tạo Task</span>
                            </Link>
                          </Button>
                        )}
                        {!isCancelled && (
                          <Button asChild size="sm" variant="outline" title="Tạo biên bản họp">
                            <Link href={`/projects/${projectId}/minutes?meetingId=${meeting.id}`}>
                              <FileText className="h-3.5 w-3.5" />
                              <span>Tạo biên bản</span>
                            </Link>
                          </Button>
                        )}
                        {canManage && !isCancelled && !isPast && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => onOpenEdit(meeting)}
                            title="Sửa cuộc họp"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        {canManage && !isCancelled && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={submitting}
                            onClick={() => void onCancel(meeting.id)}
                            title="Hủy cuộc họp"
                          >
                            <Ban className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        {canManage && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={submitting}
                            onClick={() => void onDelete(meeting.id)}
                            title="Xóa cuộc họp"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        )}
                      </div>
                    </div>

                    {meeting.description && (
                      <p className="whitespace-pre-line text-xs text-muted-foreground">
                        {meeting.description}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-1.5">
                      {meeting.participants.map((p) => (
                        <Badge key={p.userId} variant="secondary" className="text-[11px]">
                          {p.fullName}
                        </Badge>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
