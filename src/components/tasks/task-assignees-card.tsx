"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Pencil, Search } from "lucide-react";
import { toast } from "sonner";
import type { TaskAssignableMemberOption } from "@/components/tasks/task-list-client";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { syncTaskAssigneesAction } from "@/modules/tasks/task.actions";
import type { TaskAssigneeDTO } from "@/modules/tasks/task.repository";

interface TaskAssigneesCardProps {
  projectId: string;
  taskId: string;
  assignees: TaskAssigneeDTO[];
  assignableMembers: TaskAssignableMemberOption[];
  canManageAssignees: boolean;
  isArchived: boolean;
}

function setsEqual(a: Set<string>, b: Set<string>): boolean {
  if (a.size !== b.size) return false;
  for (const item of a) {
    if (!b.has(item)) return false;
  }
  return true;
}

export function TaskAssigneesCard({
  projectId,
  taskId,
  assignees,
  assignableMembers,
  canManageAssignees,
  isArchived,
}: TaskAssigneesCardProps) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  const [isSaving, setIsSaving] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const currentAssignedIds = React.useMemo(
    () => new Set(assignees.map((item) => item.userId)),
    [assignees]
  );

  // Merge assignableMembers with any currently assigned user (in case a member's list wasn't refreshed)
  const memberOptions = React.useMemo(() => {
    const map = new Map<string, TaskAssignableMemberOption>();
    for (const member of assignableMembers) {
      map.set(member.userId, member);
    }
    for (const assigned of assignees) {
      if (!map.has(assigned.userId)) {
        map.set(assigned.userId, {
          userId: assigned.userId,
          fullName: assigned.user.fullName,
          email: assigned.user.email,
        });
      }
    }
    return Array.from(map.values());
  }, [assignableMembers, assignees]);

  const filteredMembers = React.useMemo(() => {
    const keyword = searchQuery.trim().toLowerCase();
    if (!keyword) return memberOptions;
    return memberOptions.filter(
      (member) =>
        member.fullName.toLowerCase().includes(keyword) ||
        member.email.toLowerCase().includes(keyword)
    );
  }, [memberOptions, searchQuery]);

  const hasChanges = React.useMemo(
    () => !setsEqual(selectedIds, currentAssignedIds),
    [selectedIds, currentAssignedIds]
  );

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      setSelectedIds(new Set(currentAssignedIds));
      setSearchQuery("");
      setErrorMessage(null);
    }
  }

  function handleToggleMember(userId: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) {
        next.delete(userId);
      } else {
        next.add(userId);
      }
      return next;
    });
    setErrorMessage(null);
  }

  async function handleSave() {
    if (!hasChanges || isSaving) return;
    setIsSaving(true);
    setErrorMessage(null);

    const result = await syncTaskAssigneesAction(
      taskId,
      { assigneeIds: Array.from(selectedIds) },
      projectId
    );
    setIsSaving(false);

    if (!result.ok) {
      setErrorMessage(result.error.message);
      toast.error(result.error.message);
      return;
    }

    toast.success("Đã cập nhật danh sách người thực hiện.");
    setOpen(false);
    router.refresh();
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
        <div className="space-y-1.5">
          <CardTitle className="text-base">Người thực hiện ({assignees.length})</CardTitle>
          <CardDescription>
            Chỉ thành viên thực thi (Leader/Member) đang hoạt động trong Project mới có thể nhận
            Task.
          </CardDescription>
        </div>

        {canManageAssignees && !isArchived && (
          <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogTrigger asChild>
              <Button type="button" size="sm" variant="outline" className="shrink-0">
                <Pencil className="h-3.5 w-3.5" />
                <span>Chỉnh sửa</span>
              </Button>
            </DialogTrigger>
            <DialogContent className="overflow-hidden sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Chỉnh sửa người thực hiện</DialogTitle>
                <DialogDescription>
                  Tick để thêm hoặc bỏ tick để gỡ thành viên khỏi Task này.
                </DialogDescription>
              </DialogHeader>

              <div className="min-w-0 space-y-3">
                {errorMessage && (
                  <Alert variant="destructive">
                    <AlertDescription>{errorMessage}</AlertDescription>
                  </Alert>
                )}

                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="Tìm theo tên hoặc email..."
                    className="pl-9"
                  />
                </div>

                <div className="max-h-72 overflow-y-auto rounded-md border divide-y divide-border">
                  {filteredMembers.length === 0 ? (
                    <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                      Không tìm thấy thành viên phù hợp.
                    </p>
                  ) : (
                    filteredMembers.map((member) => {
                      const checked = selectedIds.has(member.userId);
                      return (
                        <label
                          key={member.userId}
                          className="flex cursor-pointer items-start gap-3 px-3 py-2.5 text-sm hover:bg-slate-50"
                        >
                          <input
                            type="checkbox"
                            className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-primary"
                            checked={checked}
                            onChange={() => handleToggleMember(member.userId)}
                            disabled={isSaving}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-medium text-slate-900">{member.fullName}</p>
                            <p className="truncate text-xs text-muted-foreground">
                              {member.email}
                              {member.activeTaskCount !== undefined
                                ? ` · ${member.activeTaskCount} task · ${member.activeEstimateHours ?? 0}h`
                                : ""}
                            </p>
                          </div>
                        </label>
                      );
                    })
                  )}
                </div>
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setOpen(false)}
                  disabled={isSaving}
                >
                  Hủy
                </Button>
                <Button
                  type="button"
                  onClick={() => void handleSave()}
                  disabled={!hasChanges || isSaving}
                >
                  {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{isSaving ? "Đang lưu..." : "Lưu"}</span>
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {assignees.length === 0 ? (
          <p className="text-sm text-muted-foreground">Task này hiện chưa được giao cho ai.</p>
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border">
            {assignees.map((item) => (
              <li key={item.id} className="px-3 py-2.5 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-900">{item.user.fullName}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {item.user.email} · Giao bởi {item.assignedBy.fullName}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
