"use client";

import * as React from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import type { DocumentDTO } from "@/modules/documents/document.types";

interface DocumentDeleteDialogProps {
  deletingDoc: DocumentDTO | null;
  deleteError: string | null;
  deleting: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export function DocumentDeleteDialog({
  deletingDoc,
  deleteError,
  deleting,
  onClose,
  onConfirm,
}: DocumentDeleteDialogProps) {
  return (
    <AlertDialog
      open={Boolean(deletingDoc)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Xác nhận xóa tài liệu khỏi hệ thống?</AlertDialogTitle>
          <AlertDialogDescription>
            Bạn đang xóa bản ghi tài liệu <strong>{deletingDoc?.title}</strong> khỏi thư viện
            Project. Tệp gốc trên Google Drive sẽ <strong>không</strong> bị ảnh hưởng.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {deleteError && (
          <Alert variant="destructive">
            <AlertDescription>{deleteError}</AlertDescription>
          </Alert>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleting}>Hủy</AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => {
              e.preventDefault();
              void onConfirm();
            }}
            disabled={deleting}
            className="bg-destructive text-white hover:bg-destructive/90"
          >
            {deleting ? "Đang xóa..." : "Xác nhận xóa"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
