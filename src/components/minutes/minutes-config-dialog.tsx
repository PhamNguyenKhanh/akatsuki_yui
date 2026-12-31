"use client";

import * as React from "react";
import { Plus, Trash2, Users } from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { MinutesStudentEntry, ProjectMinutesBundleDTO } from "@/modules/minutes/minutes.types";

interface MinutesConfigDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  configClassCode: string;
  setConfigClassCode: (value: string) => void;
  configProposedTitle: string;
  setConfigProposedTitle: (value: string) => void;
  configLecturer: string;
  setConfigLecturer: (value: string) => void;
  configLocation: string;
  setConfigLocation: (value: string) => void;
  configRoster: MinutesStudentEntry[];
  setConfigRoster: React.Dispatch<React.SetStateAction<MinutesStudentEntry[]>>;
  members: ProjectMinutesBundleDTO["members"];
  savingConfig: boolean;
  onImportMembers: () => void;
  onSubmit: (event: React.FormEvent) => void;
}

export function MinutesConfigDialog({
  open,
  onOpenChange,
  configClassCode,
  setConfigClassCode,
  configProposedTitle,
  setConfigProposedTitle,
  configLecturer,
  setConfigLecturer,
  configLocation,
  setConfigLocation,
  configRoster,
  setConfigRoster,
  members,
  savingConfig,
  onImportMembers,
  onSubmit,
}: MinutesConfigDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Cấu hình Biên bản họp Project</DialogTitle>
          <DialogDescription>
            Điền sẵn thông tin cố định của nhóm và danh sách Họ tên đầy đủ + MSSV. Khi tạo biên bản
            từ cuộc họp, hệ thống sẽ đối chiếu thông minh tên thành viên (kể cả tên viết ngắn hay
            đảo thứ tự như &ldquo;A Nguyễn&rdquo; ↔ &ldquo;Nguyễn Văn A&rdquo;).
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="cfg-class">Class (Mã lớp)</Label>
              <Input
                id="cfg-class"
                value={configClassCode}
                onChange={(e) => setConfigClassCode(e.target.value)}
                placeholder="SEP490_09"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cfg-location">Địa điểm mặc định</Label>
              <Input
                id="cfg-location"
                value={configLocation}
                onChange={(e) => setConfigLocation(e.target.value)}
                placeholder="Meeting Online"
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="cfg-proposed-title">Proposed Graduation Project Title</Label>
              <Input
                id="cfg-proposed-title"
                value={configProposedTitle}
                onChange={(e) => setConfigProposedTitle(e.target.value)}
                placeholder="Borrowed Shapes"
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="cfg-lecturer">Supervising Lecturer</Label>
              <Input
                id="cfg-lecturer"
                value={configLecturer}
                onChange={(e) => setConfigLecturer(e.target.value)}
                placeholder="Nguyen Thien Nhon"
              />
            </div>
          </div>

          <div className="space-y-2 rounded-md border border-border p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label>Danh sách Sinh viên &amp; MSSV ({configRoster.length})</Label>
              <div className="flex gap-2">
                <Button type="button" size="sm" variant="outline" onClick={onImportMembers}>
                  <Users className="h-3.5 w-3.5" />
                  <span>Lấy từ thành viên Project</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setConfigRoster((prev) => [
                      ...prev,
                      { userId: null, fullName: "", studentCode: "" },
                    ])
                  }
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Thêm dòng</span>
                </Button>
              </div>
            </div>

            {configRoster.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Chưa có sinh viên nào trong cấu hình. Bấm &ldquo;Lấy từ thành viên Project&rdquo;
                hoặc &ldquo;Thêm dòng&rdquo;.
              </p>
            ) : (
              <div className="space-y-2">
                {configRoster.map((entry, idx) => (
                  <div key={idx} className="grid grid-cols-12 items-center gap-2">
                    <Input
                      className="col-span-5"
                      placeholder="Họ tên đầy đủ (vd: Nguyen Tan Minh)"
                      value={entry.fullName}
                      onChange={(e) =>
                        setConfigRoster((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, fullName: e.target.value } : row
                          )
                        )
                      }
                    />
                    <Input
                      className="col-span-3"
                      placeholder="MSSV (CE180111)"
                      value={entry.studentCode}
                      onChange={(e) =>
                        setConfigRoster((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, studentCode: e.target.value } : row
                          )
                        )
                      }
                    />
                    <Select
                      value={entry.userId ?? "__none__"}
                      onValueChange={(val) =>
                        setConfigRoster((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, userId: val === "__none__" ? null : val } : row
                          )
                        )
                      }
                    >
                      <SelectTrigger className="col-span-3 text-xs">
                        <SelectValue placeholder="Liên kết tài khoản" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">Tự đối chiếu tên</SelectItem>
                        {members.map((m) => (
                          <SelectItem key={m.userId} value={m.userId}>
                            {m.fullName}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="col-span-1 px-0"
                      onClick={() => setConfigRoster((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={savingConfig}
            >
              Hủy
            </Button>
            <Button type="submit" disabled={savingConfig}>
              {savingConfig ? "Đang lưu..." : "Lưu cấu hình"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
