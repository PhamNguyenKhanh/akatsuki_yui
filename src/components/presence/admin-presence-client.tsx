"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  Clock,
  ExternalLink,
  Globe,
  MessageSquare,
  Radio,
  RefreshCw,
  CheckSquare,
} from "lucide-react";
import { useWorkspacePresence } from "@/components/presence/workspace-presence-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatHcmDateTimeVi } from "@/lib/timezone";
import { usePropSyncedState } from "@/lib/use-prop-synced-state";
import { cn } from "@/lib/utils";
import type { AdminPresenceOverviewDTO } from "@/modules/presence/presence.service";

interface AdminPresenceClientProps {
  initialData: AdminPresenceOverviewDTO;
}

function formatDateTimeVi(iso: string | null): string {
  if (!iso) return "Chưa có dữ liệu";
  return formatHcmDateTimeVi(iso);
}

export function AdminPresenceClient({ initialData }: AdminPresenceClientProps) {
  const router = useRouter();
  const { onlineUserIds, isUserOnline } = useWorkspacePresence();
  const [data, setData] = usePropSyncedState<AdminPresenceOverviewDTO>(initialData);
  const [loadingUserId, setLoadingUserId] = React.useState<string | null>(null);
  const [refreshing, setRefreshing] = React.useState(false);

  const sortedMembers = React.useMemo(() => {
    return [...data.members].sort((a, b) => {
      const aOnline = onlineUserIds.has(a.id) ? 1 : 0;
      const bOnline = onlineUserIds.has(b.id) ? 1 : 0;
      if (aOnline !== bOnline) return bOnline - aOnline;
      const aTime = a.lastSeenAt ? Date.parse(a.lastSeenAt) : 0;
      const bTime = b.lastSeenAt ? Date.parse(b.lastSeenAt) : 0;
      if (aTime !== bTime) return bTime - aTime;
      return a.fullName.localeCompare(b.fullName, "vi");
    });
  }, [data.members, onlineUserIds]);

  const onlineMembersCount = React.useMemo(
    () => data.members.filter((m) => onlineUserIds.has(m.id)).length,
    [data.members, onlineUserIds]
  );

  const selectedMember = React.useMemo(
    () => data.members.find((m) => m.id === data.selectedUserId) ?? null,
    [data.members, data.selectedUserId]
  );

  async function handleSelectMember(userId: string) {
    setLoadingUserId(userId);
    try {
      const response = await fetch(`/api/v1/admin/presence?userId=${encodeURIComponent(userId)}`, {
        cache: "no-store",
      });
      if (!response.ok) return;
      const payload = (await response.json()) as { data?: AdminPresenceOverviewDTO };
      if (payload?.data) {
        setData(payload.data);
        router.replace(`/admin/presence?userId=${userId}`, { scroll: false });
      }
    } finally {
      setLoadingUserId(null);
    }
  }

  async function handleRefresh() {
    setRefreshing(true);
    try {
      const query = data.selectedUserId ? `?userId=${encodeURIComponent(data.selectedUserId)}` : "";
      const response = await fetch(`/api/v1/admin/presence${query}`, { cache: "no-store" });
      if (!response.ok) return;
      const payload = (await response.json()) as { data?: AdminPresenceOverviewDTO };
      if (payload?.data) {
        setData(payload.data);
      }
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-slate-900">
            <Radio className="h-6 w-6 text-emerald-600" />
            Trực tuyến & Hoạt động
          </h1>
          <p className="text-sm text-muted-foreground">
            Theo dõi realtime thành viên đang mở web (Pusher Presence), 5 mốc truy cập gần nhất mỗi
            người và các thao tác công việc gần đây.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge
            variant="outline"
            className="border-emerald-300 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700"
          >
            {onlineMembersCount} / {data.members.length} đang online
          </Badge>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleRefresh()}
            disabled={refreshing}
          >
            <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} />
            <span>Làm mới</span>
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Member List */}
        <Card className="lg:col-span-5">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              Danh sách thành viên ({sortedMembers.length})
            </CardTitle>
            <CardDescription>
              Người đang online được ưu tiên hiển thị đầu tiên. Bấm vào một người để xem chi tiết.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="max-h-[640px] divide-y divide-border overflow-y-auto">
              {sortedMembers.map((member) => {
                const online = isUserOnline(member.id);
                const selected = member.id === data.selectedUserId;

                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => void handleSelectMember(member.id)}
                    disabled={loadingUserId === member.id}
                    className={cn(
                      "flex w-full items-start justify-between gap-3 px-4 py-3 text-left transition hover:bg-slate-50",
                      selected && "bg-primary/5"
                    )}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            "h-2.5 w-2.5 shrink-0 rounded-full",
                            online ? "bg-emerald-500" : "bg-slate-300"
                          )}
                          title={online ? "Đang online" : "Offline"}
                        />
                        <span className="truncate text-sm font-semibold text-slate-900">
                          {member.fullName}
                        </span>
                        {online && (
                          <Badge
                            variant="outline"
                            className="border-emerald-300 bg-emerald-50 px-1.5 py-0 text-[10px] text-emerald-700"
                          >
                            Online
                          </Badge>
                        )}
                      </div>
                      <p className="truncate text-xs text-muted-foreground">{member.email}</p>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {formatDateTimeVi(member.lastSeenAt)}
                        </span>
                        {member.lastActivePath && (
                          <span className="truncate font-mono text-[10px] text-slate-600">
                            · {member.lastActivePath}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-1">
                      {member.roles.slice(0, 1).map((role) => (
                        <Badge key={role} variant="secondary" className="text-[10px]">
                          {role}
                        </Badge>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Right: Selected Member Activity */}
        <div className="space-y-6 lg:col-span-7">
          {selectedMember ? (
            <>
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle className="flex items-center gap-2 text-base">
                        <Globe className="h-4 w-4 text-emerald-600" />5 mốc truy cập web gần nhất ·{" "}
                        {selectedMember.fullName}
                      </CardTitle>
                      <CardDescription>
                        Ghi nhận khi mở web hoặc click thao tác sau mỗi chu kỳ 10 phút (giữ tối đa 5
                        bản ghi mới nhất, quá 5 tự ghi đè bản cũ nhất).
                      </CardDescription>
                    </div>
                    {isUserOnline(selectedMember.id) ? (
                      <Badge className="bg-emerald-600 text-white">Đang online</Badge>
                    ) : (
                      <Badge variant="outline">Offline</Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  {data.recentOnlineLogs.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      Chưa ghi nhận mốc truy cập nào cho thành viên này.
                    </p>
                  ) : (
                    <ul className="divide-y divide-border rounded-lg border border-border">
                      {data.recentOnlineLogs.map((log) => (
                        <li
                          key={log.id}
                          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-sm"
                        >
                          <span className="font-medium text-slate-800">{log.title}</span>
                          <span className="text-xs text-muted-foreground">
                            {formatDateTimeVi(log.createdAt)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Activity className="h-4 w-4 text-primary" />
                    Đã làm gì gần đây ({data.recentWorkActivities.length})
                  </CardTitle>
                  <CardDescription>
                    Tổng hợp thao tác Task, duyệt Review, bình luận và hoạt động dự án gần nhất của{" "}
                    {selectedMember.fullName}.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {data.recentWorkActivities.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      Chưa có hoạt động công việc nào được ghi nhận.
                    </p>
                  ) : (
                    <ul className="divide-y divide-border rounded-lg border border-border">
                      {data.recentWorkActivities.map((item) => (
                        <li key={item.id} className="space-y-1 px-3 py-2.5 text-sm">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex min-w-0 items-start gap-2">
                              {item.kind === "COMMENT" ? (
                                <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                              ) : item.kind === "TASK" ? (
                                <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                              ) : (
                                <Activity className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                              )}
                              <div className="min-w-0">
                                {item.targetUrl ? (
                                  <Link
                                    href={item.targetUrl}
                                    className="inline-flex items-center gap-1 font-medium text-slate-900 hover:text-primary hover:underline"
                                  >
                                    <span>{item.title}</span>
                                    <ExternalLink className="h-3 w-3 shrink-0" />
                                  </Link>
                                ) : (
                                  <span className="font-medium text-slate-900">{item.title}</span>
                                )}
                                {item.description && (
                                  <p className="line-clamp-2 text-xs text-muted-foreground">
                                    {item.description}
                                  </p>
                                )}
                              </div>
                            </div>
                            <span className="shrink-0 text-xs text-muted-foreground">
                              {formatDateTimeVi(item.createdAt)}
                            </span>
                          </div>
                          {item.projectName && (
                            <div className="pl-6">
                              <Badge variant="outline" className="text-[10px]">
                                {item.projectName}
                              </Badge>
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </>
          ) : (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                Chọn một thành viên ở cột bên trái để xem chi tiết hoạt động.
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
