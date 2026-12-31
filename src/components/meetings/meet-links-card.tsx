"use client";

import * as React from "react";
import { Copy, Link2, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { MeetLinkDTO } from "@/modules/meetings/meeting.types";

interface MeetLinksCardProps {
  meetLinks: MeetLinkDTO[];
  canManage: boolean;
  submitting: boolean;
  onOpenCreate: () => void;
  onOpenEdit: (link: MeetLinkDTO) => void;
  onDelete: (linkId: string) => Promise<void>;
  onCopyUrl: (url: string) => Promise<void>;
}

export function MeetLinksCard({
  meetLinks,
  canManage,
  submitting,
  onOpenCreate,
  onOpenEdit,
  onDelete,
  onCopyUrl,
}: MeetLinksCardProps) {
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Link2 className="h-4 w-4 text-primary" />
              <span>Link Meet có sẵn ({meetLinks.length})</span>
            </CardTitle>
            <CardDescription className="mt-1 text-xs">
              Lưu trữ link Google Meet cố định của nhóm để dùng lại nhanh.
            </CardDescription>
          </div>
          {canManage && (
            <Button type="button" size="sm" variant="outline" onClick={onOpenCreate}>
              <Plus className="h-4 w-4" />
              <span>Thêm</span>
            </Button>
          )}
        </CardHeader>

        <CardContent className="space-y-2.5">
          {meetLinks.length === 0 ? (
            <p className="rounded-md border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
              Chưa có link Google Meet nào được lưu sẵn.
            </p>
          ) : (
            meetLinks.map((link) => (
              <div
                key={link.id}
                className="space-y-1.5 rounded-lg border border-border bg-muted/20 p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-semibold text-foreground">
                        {link.label}
                      </span>
                      {link.isDefault && (
                        <Badge variant="default" className="px-1.5 py-0 text-[10px]">
                          <Star className="mr-0.5 h-2.5 w-2.5" />
                          Mặc định
                        </Badge>
                      )}
                    </div>
                    <a
                      href={link.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="mt-0.5 block truncate text-xs text-primary hover:underline"
                    >
                      {link.url}
                    </a>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7"
                      onClick={() => void onCopyUrl(link.url)}
                      title="Sao chép link"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                    {canManage && (
                      <>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          onClick={() => onOpenEdit(link)}
                          title="Sửa link"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          disabled={submitting}
                          onClick={() => void onDelete(link.id)}
                          title="Xóa link"
                        >
                          <Trash2 className="h-3.5 w-3.5 text-destructive" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
                {link.description && (
                  <p className="text-xs text-muted-foreground">{link.description}</p>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
