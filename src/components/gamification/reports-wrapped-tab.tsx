"use client";

import * as React from "react";
import { SprintStatus } from "@prisma/client";
import { Loader2, Trophy } from "lucide-react";
import { BadgesShowcase } from "@/components/gamification/badges-showcase";
import { useGamification } from "@/components/gamification/gamification-provider";
import { SprintWrappedCard } from "@/components/gamification/sprint-wrapped-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { usePropSyncedState } from "@/lib/use-prop-synced-state";
import type {
  ProjectGamificationOverviewDTO,
  SprintWrappedDTO,
} from "@/modules/gamification/gamification.service";

export interface WrappedSprintOption {
  id: string;
  name: string;
  status: SprintStatus;
}

interface ReportsWrappedTabProps {
  projectId: string;
  sprints: WrappedSprintOption[];
  initialOverview: ProjectGamificationOverviewDTO | null;
  initialSprintWrapped: SprintWrappedDTO | null;
}

export function ReportsWrappedTab({
  projectId,
  sprints,
  initialOverview,
  initialSprintWrapped,
}: ReportsWrappedTabProps) {
  const { enabled } = useGamification();
  const [selectedSprintId, setSelectedSprintId] = usePropSyncedState<string>(
    initialSprintWrapped?.sprintId ?? sprints[0]?.id ?? ""
  );
  const [wrapped, setWrapped] = usePropSyncedState<SprintWrappedDTO | null>(initialSprintWrapped);
  const [loading, setLoading] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  async function handleSprintChange(nextSprintId: string) {
    setSelectedSprintId(nextSprintId);
    setErrorMessage(null);
    setLoading(true);
    try {
      const response = await fetch(
        `/api/v1/projects/${projectId}/gamification?sprintId=${encodeURIComponent(nextSprintId)}`,
        { cache: "no-store" }
      );
      const json = await response.json();
      if (!response.ok || json.error) {
        setErrorMessage(json.error?.message ?? "Không thể tải dữ liệu Sprint Wrapped.");
        return;
      }
      setWrapped(json.data as SprintWrappedDTO);
    } catch {
      setErrorMessage("Không thể kết nối máy chủ để tải Sprint Wrapped.");
    } finally {
      setLoading(false);
    }
  }

  if (!enabled) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Trophy className="h-4 w-4 text-muted-foreground" />
            Sprint Wrapped đang tạm ẩn
          </CardTitle>
          <CardDescription>
            Bạn đang bật chế độ Nghiêm túc trên thanh công cụ phía trên. Bật lại{" "}
            <strong>Fun Mode</strong> để xem Bảng Vàng Sprint Wrapped và Huy hiệu vui của nhóm.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {sprints.length > 0 ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-foreground">
                🏆 Bảng Vàng theo từng Sprint
              </h2>
              <p className="text-xs text-muted-foreground">
                Chọn Sprint đã hoàn thành để xem Bảng Vàng chính thức hoặc chọn Sprint đang chạy để
                xem trước.
              </p>
            </div>
            <div className="w-full sm:w-72">
              <Select
                value={selectedSprintId}
                onValueChange={(val) => void handleSprintChange(val)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Chọn Sprint để xem Wrapped" />
                </SelectTrigger>
                <SelectContent>
                  {sprints.map((sprint) => (
                    <SelectItem key={sprint.id} value={sprint.id}>
                      {sprint.name} ({sprint.status})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 rounded-xl border border-border bg-card p-10 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Đang tổng hợp Bảng Vàng Sprint...</span>
            </div>
          ) : errorMessage ? (
            <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
              {errorMessage}
            </div>
          ) : wrapped ? (
            <SprintWrappedCard wrapped={wrapped} />
          ) : null}
        </div>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Chưa có Sprint nào trong Project</CardTitle>
            <CardDescription>
              Tạo và vận hành Sprint đầu tiên để mở khóa góc vinh danh Sprint Wrapped.
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      {initialOverview ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              🌟 Huy hiệu toàn Project ({initialOverview.projectName})
            </CardTitle>
            <CardDescription>
              Tổng hợp động trên toàn bộ Task, Review, Comment và Subtask của Project từ trước đến
              nay.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <BadgesShowcase badges={initialOverview.badges} />
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
