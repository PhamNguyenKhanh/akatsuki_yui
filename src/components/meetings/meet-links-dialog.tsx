"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import type { LinkFormState } from "./meeting-client-helpers";

interface MeetLinksDialogProps {
  linkModal: LinkFormState | null;
  submitting: boolean;
  onClose: () => void;
  onChange: (next: LinkFormState) => void;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
}

export function MeetLinksDialog({
  linkModal,
  submitting,
  onClose,
  onChange,
  onSubmit,
}: MeetLinksDialogProps) {
  return (
    <Dialog open={linkModal !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        {linkModal && (
          <form onSubmit={onSubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>
                {linkModal.mode === "create" ? "Thêm link Google Meet" : "Sửa link Google Meet"}
              </DialogTitle>
              <DialogDescription>
                Lưu link phòng họp Google Meet chính thức (https://meet.google.com/...).
              </DialogDescription>
            </DialogHeader>

            {linkModal.errorMessage && (
              <Alert variant="destructive">
                <AlertTitle>Không thể lưu link Meet</AlertTitle>
                <AlertDescription>{linkModal.errorMessage}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="meet-link-label">Tên phòng / Nhãn *</Label>
                <Input
                  id="meet-link-label"
                  value={linkModal.label}
                  onChange={(e) => onChange({ ...linkModal, label: e.target.value })}
                  placeholder="VD: Phòng Daily Standup"
                  maxLength={150}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="meet-link-url">Link Google Meet *</Label>
                <Input
                  id="meet-link-url"
                  type="url"
                  value={linkModal.url}
                  onChange={(e) => onChange({ ...linkModal, url: e.target.value })}
                  placeholder="https://meet.google.com/abc-defg-hij"
                  maxLength={500}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="meet-link-desc">Ghi chú (Tùy chọn)</Label>
                <Input
                  id="meet-link-desc"
                  value={linkModal.description}
                  onChange={(e) => onChange({ ...linkModal, description: e.target.value })}
                  placeholder="Phòng họp cố định của team"
                  maxLength={500}
                />
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={linkModal.isDefault}
                  onChange={(e) => onChange({ ...linkModal, isDefault: e.target.checked })}
                />
                <span>Đặt làm link Meet mặc định khi tạo cuộc họp mới</span>
              </label>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
                Hủy
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{linkModal.mode === "create" ? "Thêm link" : "Lưu thay đổi"}</span>
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
