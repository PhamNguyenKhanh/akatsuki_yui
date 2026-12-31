"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, HeartHandshake, Loader2, Lock, Sparkles, Trophy, X } from "lucide-react";
import { toast } from "sonner";
import { useGamification } from "@/components/gamification/gamification-provider";
import { StreakPulseBlock } from "@/components/gamification/streak-pulse-block";
import { UserBadgeTitle } from "@/components/gamification/user-badge-title";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatHcmDateTimeVi } from "@/lib/timezone";
import { usePropSyncedState } from "@/lib/use-prop-synced-state";
import { cn } from "@/lib/utils";
import { updateEquippedBadgeAction } from "@/modules/gamification/gamification.actions";
import {
  getBadgeDefinition,
  getKudosStickerDefinition,
  type GamificationBadgeCodeValue,
} from "@/modules/gamification/gamification.constants";
import type { MyGamificationProfileDTO } from "@/modules/gamification/gamification.service";

interface ProfileGamificationPanelProps {
  initialData: MyGamificationProfileDTO;
  userFullName: string;
}

export function ProfileGamificationPanel({
  initialData,
  userFullName,
}: ProfileGamificationPanelProps) {
  const router = useRouter();
  const { enabled } = useGamification();
  const [equippedCode, setEquippedCode] = usePropSyncedState<GamificationBadgeCodeValue | null>(
    initialData.equippedBadgeCode
  );
  const [savingCode, setSavingCode] = React.useState<string | null>(null);

  if (!enabled) {
    return null;
  }

  const equippedDef = getBadgeDefinition(equippedCode);

  async function handleEquip(nextCode: GamificationBadgeCodeValue | null) {
    setSavingCode(nextCode ?? "__CLEAR__");
    const result = await updateEquippedBadgeAction({ badgeCode: nextCode });
    setSavingCode(null);

    if (!result.ok) {
      toast.error(result.error.message);
      return;
    }

    setEquippedCode(result.data.equippedBadgeCode);
    toast.success(
      nextCode
        ? `Đã gắn danh hiệu ${getBadgeDefinition(nextCode)?.emoji ?? ""} ${getBadgeDefinition(nextCode)?.name ?? ""} cạnh tên bạn!`
        : "Đã gỡ danh hiệu hiển thị cạnh tên."
    );
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <Card className="overflow-hidden border-emerald-200/80 bg-gradient-to-br from-emerald-50/50 via-card to-amber-50/30 dark:border-emerald-900/50 dark:from-emerald-950/20 dark:via-card dark:to-amber-950/15">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Sparkles className="h-5 w-5 text-emerald-500" />
            Chuỗi hoạt động cá nhân
          </CardTitle>
          <CardDescription>
            Tổng hợp tiến độ của bạn trên toàn bộ Project tham gia · Nghỉ cuối tuần không gãy chuỗi,
            làm thêm cuối tuần được cộng điểm chuỗi!
          </CardDescription>
        </CardHeader>
        <CardContent>
          <StreakPulseBlock
            streak={initialData.personalStreak}
            title="Chuỗi cá nhân (Toàn workspace)"
            recordLabel="Kỷ lục cá nhân"
            variant="personal"
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Trophy className="h-5 w-5 text-amber-500" />
                Bộ sưu tập Huy hiệu & Danh hiệu cá nhân
              </CardTitle>
              <CardDescription>
                Các huy hiệu bạn đã đạt được khi hoàn thành Sprint. Chọn 1 huy hiệu để hiển thị làm
                Danh hiệu cạnh tên trên thanh trên cùng, bình luận Task và danh sách thành viên.
              </CardDescription>
            </div>

            <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm">
              <Sparkles className="h-4 w-4 text-amber-500" />
              <span className="text-muted-foreground">Hiển thị:</span>
              <span className="font-semibold text-foreground">
                {userFullName}{" "}
                {equippedDef ? (
                  <span title={equippedDef.name}>{equippedDef.emoji}</span>
                ) : (
                  <span className="text-xs font-normal text-muted-foreground">(Chưa gắn)</span>
                )}
              </span>
              {equippedCode ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs text-muted-foreground"
                  disabled={savingCode !== null}
                  onClick={() => void handleEquip(null)}
                >
                  {savingCode === "__CLEAR__" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <X className="h-3.5 w-3.5" />
                  )}
                  <span>Gỡ</span>
                </Button>
              ) : null}
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
            <Badge variant="secondary">
              Đã mở khóa: {initialData.unlockedBadgeTypesCount}/{initialData.collection.length} loại
            </Badge>
            <Badge variant="outline">Tổng lượt đạt: {initialData.totalEarnedBadges} lần</Badge>
            <Badge variant="outline">
              Kudos đã nhận: {initialData.receivedKudos.length} · Đã gửi:{" "}
              {initialData.sentKudosCount}
            </Badge>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {initialData.collection.map((item) => {
              const isUnlocked = item.earnedCount > 0;
              const isEquipped = equippedCode === item.code;
              const isSaving = savingCode === item.code;

              return (
                <div
                  key={item.code}
                  className={cn(
                    "flex flex-col justify-between rounded-xl border p-3.5 transition-all",
                    isEquipped
                      ? "border-amber-400 bg-amber-50/70 ring-1 ring-amber-400 dark:border-amber-600 dark:bg-amber-950/35"
                      : isUnlocked
                        ? item.accentClass
                        : "border-dashed border-border bg-muted/25 opacity-70"
                  )}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={cn("text-2xl leading-none", !isUnlocked && "grayscale")}
                          aria-hidden="true"
                        >
                          {item.emoji}
                        </span>
                        <div>
                          <p className="text-sm font-semibold text-foreground">{item.name}</p>
                          {isUnlocked ? (
                            <p className="text-[11px] font-medium text-muted-foreground">
                              Đạt {item.earnedCount} lần
                            </p>
                          ) : (
                            <p className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                              <Lock className="h-3 w-3" /> Chưa mở khóa
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    <p className="mt-2 text-xs text-muted-foreground">
                      {isUnlocked ? item.description : item.criteriaHint}
                    </p>

                    {item.occurrences.length > 0 ? (
                      <ul className="mt-2.5 space-y-1 border-t border-border/60 pt-2 text-[11px] text-muted-foreground">
                        {item.occurrences.slice(0, 2).map((occ) => (
                          <li
                            key={occ.id}
                            className="truncate"
                            title={`${occ.projectName} · ${occ.sprintName}: ${occ.metricSummary}`}
                          >
                            • <span className="font-medium text-foreground">{occ.sprintName}</span>{" "}
                            ({occ.projectName})
                          </li>
                        ))}
                        {item.occurrences.length > 2 ? (
                          <li>+{item.occurrences.length - 2} Sprint khác</li>
                        ) : null}
                      </ul>
                    ) : null}
                  </div>

                  <div className="mt-3 pt-2">
                    {isUnlocked ? (
                      <Button
                        type="button"
                        size="sm"
                        variant={isEquipped ? "secondary" : "outline"}
                        className="w-full gap-1.5 text-xs"
                        disabled={savingCode !== null || isEquipped}
                        onClick={() => void handleEquip(item.code)}
                      >
                        {isSaving ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : isEquipped ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : null}
                        <span>{isEquipped ? "Đang đeo làm Danh hiệu" : "Chọn làm Danh hiệu"}</span>
                      </Button>
                    ) : (
                      <p className="text-center text-[11px] italic text-muted-foreground">
                        Hoàn thành Sprint để mở khóa
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Received Kudos Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <HeartHandshake className="h-5 w-5 text-amber-500" />
            Kudos bạn đã nhận ({initialData.receivedKudos.length})
          </CardTitle>
          <CardDescription>
            Những lời cảm ơn và ghi nhận từ đồng đội trong các Project bạn tham gia.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {initialData.receivedKudos.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              Chưa có lời cảm ơn Kudos nào. Hãy cùng đồng đội phối hợp thật ăn ý trong Sprint tới
              nhé!
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {initialData.receivedKudos.map((item) => {
                const sticker = getKudosStickerDefinition(item.sticker);
                return (
                  <div
                    key={item.id}
                    className="flex items-start gap-3 rounded-xl border border-border bg-card p-3.5"
                  >
                    <span className="text-2xl leading-none" aria-hidden="true">
                      {sticker.emoji}
                    </span>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span className="text-sm font-semibold text-foreground">
                          {sticker.label}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          {formatHcmDateTimeVi(item.createdAt)}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Từ{" "}
                        <span className="font-medium text-foreground">{item.sender.fullName}</span>
                        <UserBadgeTitle
                          badgeCode={item.sender.equippedBadgeCode}
                          className="ml-0.5"
                        />{" "}
                        · Dự án{" "}
                        <span className="font-medium text-foreground">{item.projectName}</span>
                        {item.taskTitle ? ` · Task: ${item.taskTitle}` : ""}
                      </p>
                      {item.message ? (
                        <p className="rounded-md bg-muted/50 px-2.5 py-1.5 text-xs italic text-foreground">
                          “{item.message}”
                        </p>
                      ) : null}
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
