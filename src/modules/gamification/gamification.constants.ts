export const GAMIFICATION_BADGE_CODES = [
  "NIGHT_OWL",
  "SPEEDRUNNER",
  "CLUTCH_89",
  "ONE_SHOT",
  "GATEKEEPER",
  "GOLD_TEAMMATE",
  "SUBTASK_MASTER",
  "FIREFIGHTER",
] as const;

export type GamificationBadgeCodeValue = (typeof GAMIFICATION_BADGE_CODES)[number];

export const KUDOS_STICKER_CODES = [
  "BUG_HERO",
  "TEAM_SUPPORT",
  "GREAT_REVIEW",
  "BRILLIANT_IDEA",
  "THANK_YOU",
] as const;

export type KudosStickerValue = (typeof KUDOS_STICKER_CODES)[number];

export interface BadgeDefinition {
  code: GamificationBadgeCodeValue;
  emoji: string;
  name: string;
  shortTitle: string;
  description: string;
  criteriaHint: string;
  accentClass: string;
}

export const BADGE_DEFINITIONS: readonly BadgeDefinition[] = [
  {
    code: "NIGHT_OWL",
    emoji: "🦉",
    name: "Cú đêm chính hiệu",
    shortTitle: "Cú đêm",
    description:
      "Nhiều lượt Submit Review hoặc cập nhật tiến độ nhất trong khung 00:00 – 05:00 (giờ VN).",
    criteriaHint: "Submit Review hoặc cập nhật tiến độ lúc 00:00 – 05:00 sáng",
    accentClass:
      "border-indigo-200 bg-indigo-50/70 dark:border-indigo-900/60 dark:bg-indigo-950/30",
  },
  {
    code: "SPEEDRUNNER",
    emoji: "⚡",
    name: "Speedrunner",
    shortTitle: "Speedrunner",
    description: "Hoàn thành (DONE) Task trước hạn sớm nhất trong phạm vi đang xem.",
    criteriaHint: "Hoàn thành Task sớm hơn deadline với khoảng thời gian dư nhiều nhất",
    accentClass: "border-amber-200 bg-amber-50/70 dark:border-amber-900/60 dark:bg-amber-950/30",
  },
  {
    code: "CLUTCH_89",
    emoji: "⏱️",
    name: "Sát nút phút 89",
    shortTitle: "Phút 89",
    description: "Gửi Review trong vòng dưới 2 tiếng trước Deadline và vẫn được Approve mượt mà!",
    criteriaHint: "Submit Review trong vòng ≤ 2 tiếng trước deadline và được Approve",
    accentClass:
      "border-orange-200 bg-orange-50/70 dark:border-orange-900/60 dark:bg-orange-950/30",
  },
  {
    code: "ONE_SHOT",
    emoji: "🎯",
    name: "One-Shot One-Kill",
    shortTitle: "One-Shot",
    description:
      "Nhiều Task được Leader Approve ngay từ lần đầu tiên (0 lần bị Reject, tối thiểu 2 Task).",
    criteriaHint: "Từ 2 Task DONE trở lên được Approve ngay lần đầu (0 lần Reject)",
    accentClass:
      "border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/30",
  },
  {
    code: "GATEKEEPER",
    emoji: "🛡️",
    name: "Người gác đền",
    shortTitle: "Người gác đền",
    description: "Thực hiện nhiều lượt Review (Approve / Reject có tâm) nhất cho nhóm.",
    criteriaHint: "Thực hiện các lượt TaskReview (Approve hoặc Reject)",
    accentClass: "border-sky-200 bg-sky-50/70 dark:border-sky-900/60 dark:bg-sky-950/30",
  },
  {
    code: "GOLD_TEAMMATE",
    emoji: "🤝",
    name: "Đồng đội vàng",
    shortTitle: "Đồng đội vàng",
    description:
      "Tham gia nhiều Task phối hợp (Co-Assigned) và bình luận trao đổi hỗ trợ đồng đội nhất.",
    criteriaHint: "Cùng làm Task Co-Assigned hoặc để lại bình luận hỗ trợ trong Task",
    accentClass: "border-teal-200 bg-teal-50/70 dark:border-teal-900/60 dark:bg-teal-950/30",
  },
  {
    code: "SUBTASK_MASTER",
    emoji: "🔪",
    name: "Chuyên gia chia nhỏ",
    shortTitle: "Chia nhỏ",
    description: "Chia nhỏ đầu việc và hoàn thành nhiều Task Subtask nhất.",
    criteriaHint: "Tạo và tick hoàn thành các Task Subtask",
    accentClass:
      "border-purple-200 bg-purple-50/70 dark:border-purple-900/60 dark:bg-purple-950/30",
  },
  {
    code: "FIREFIGHTER",
    emoji: "🚒",
    name: "Lính cứu hỏa",
    shortTitle: "Lính cứu hỏa",
    description: "Hoàn thành nhiều Task có độ ưu tiên CRITICAL / HIGH nhất.",
    criteriaHint: "Hoàn thành các Task ưu tiên HIGH hoặc CRITICAL",
    accentClass: "border-rose-200 bg-rose-50/70 dark:border-rose-900/60 dark:bg-rose-950/30",
  },
] as const;

export const BADGE_DEFINITION_MAP: Record<GamificationBadgeCodeValue, BadgeDefinition> =
  Object.fromEntries(BADGE_DEFINITIONS.map((item) => [item.code, item])) as Record<
    GamificationBadgeCodeValue,
    BadgeDefinition
  >;

export interface KudosStickerDefinition {
  code: KudosStickerValue;
  emoji: string;
  label: string;
  description: string;
}

export const KUDOS_STICKERS: readonly KudosStickerDefinition[] = [
  {
    code: "BUG_HERO",
    emoji: "🔥",
    label: "Cứu bug đỉnh",
    description: "Gỡ lỗi thần tốc, giải cứu đồng đội đúng lúc!",
  },
  {
    code: "TEAM_SUPPORT",
    emoji: "🤝",
    label: "Hỗ trợ tận tình",
    description: "Luôn sẵn sàng đỡ đần và phối hợp ăn ý cùng team.",
  },
  {
    code: "GREAT_REVIEW",
    emoji: "⚡",
    label: "Review có tâm",
    description: "Góp ý kỹ lưỡng, giúp code và chất lượng bài xịn hơn hẳn.",
  },
  {
    code: "BRILLIANT_IDEA",
    emoji: "💡",
    label: "Ý tưởng xịn",
    description: "Đề xuất giải pháp sáng tạo, gỡ nút thắt cho cả nhóm.",
  },
  {
    code: "THANK_YOU",
    emoji: "💛",
    label: "Cảm ơn đồng đội",
    description: "Một lời cảm ơn chân thành vì đã đồng hành cùng nhau!",
  },
] as const;

export const KUDOS_STICKER_MAP: Record<KudosStickerValue, KudosStickerDefinition> =
  Object.fromEntries(KUDOS_STICKERS.map((item) => [item.code, item])) as Record<
    KudosStickerValue,
    KudosStickerDefinition
  >;

export type MomentumLevelKey = "WARMING_UP" | "IN_FLOW" | "ON_FIRE" | "FINAL_STRETCH";

export interface MomentumLevelMeta {
  key: MomentumLevelKey;
  emoji: string;
  label: string;
  subtitle: string;
  barClass: string;
  badgeClass: string;
}

export const MOMENTUM_LEVEL_META: Record<MomentumLevelKey, MomentumLevelMeta> = {
  WARMING_UP: {
    key: "WARMING_UP",
    emoji: "🌱",
    label: "Khởi động",
    subtitle: "Nhóm đang làm nóng máy — chốt vài task đầu tiên để tạo đà nhé!",
    barClass: "bg-sky-500",
    badgeClass: "bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300",
  },
  IN_FLOW: {
    key: "IN_FLOW",
    emoji: "⚡",
    label: "Đang vào guồng",
    subtitle: "Nhịp độ ổn định, tiến độ đang nhích đều mỗi ngày!",
    barClass: "bg-amber-500",
    badgeClass: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  },
  ON_FIRE: {
    key: "ON_FIRE",
    emoji: "🔥",
    label: "Cháy máy",
    subtitle: "Team đang chạy siêu mượt — giữ vững phong độ này nhé anh em!",
    barClass: "bg-orange-500",
    badgeClass: "bg-orange-100 text-orange-800 dark:bg-orange-950/60 dark:text-orange-300",
  },
  FINAL_STRETCH: {
    key: "FINAL_STRETCH",
    emoji: "🏁",
    label: "Về đích rồi anh em",
    subtitle: "Sắp chạm vạch đích Sprint — cùng chốt hạ nốt những mảnh ghép cuối!",
    barClass: "bg-emerald-500",
    badgeClass: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
  },
};

export type CelebrationKind = "task_approved" | "sprint_completed" | "kudos_sent";

export const CELEBRATION_MESSAGES: Record<CelebrationKind, readonly string[]> = {
  task_approved: [
    "🎉 Đỉnh nóc kịch trần! Lại thêm 1 Task chạm vạch DONE!",
    "🚀 Chốt đơn gọn lẹ! Cả team thêm một bước tiến mới!",
    "⚡ Quá mượt mà! Task đã được Approve thành công!",
    "🔥 Cháy quá anh em ơi! Tiếp tục giữ nhịp nhé!",
    "🌟 Xuất sắc! Một mảnh ghép quan trọng nữa đã hoàn thiện!",
  ],
  sprint_completed: [
    "🏆 Sprint chính thức khép lại! Vỗ tay cho nỗ lực của cả nhóm!",
    "🎊 Về đích rồi anh em ơi! Mở ngay Sprint Wrapped xem Bảng Vàng nào!",
    "🥳 Chúc mừng cả team đã hoàn thành Sprint cực kỳ ấn tượng!",
  ],
  kudos_sent: [
    "💛 Đã gửi Kudos cảm ơn thành công! Lan tỏa năng lượng tích cực thôi!",
    "✨ Lời cảm ơn đã tới tay đồng đội — tinh thần team lên cao ngất!",
    "🤝 Kudos đã được gửi đi! Có đồng đội xịn đúng là hết nước chấm!",
  ],
};

export const KUDOS_DAILY_LIMIT_PER_USER = 5;

export function getBadgeDefinition(code: string | null | undefined): BadgeDefinition | null {
  if (!code) return null;
  return BADGE_DEFINITION_MAP[code as GamificationBadgeCodeValue] ?? null;
}

export function getKudosStickerDefinition(code: string | null | undefined): KudosStickerDefinition {
  return KUDOS_STICKER_MAP[code as KudosStickerValue] ?? KUDOS_STICKER_MAP.THANK_YOU;
}

export function pickCelebrationMessage(kind: CelebrationKind): string {
  const pool = CELEBRATION_MESSAGES[kind];
  const index = Math.floor(Math.random() * pool.length);
  return pool[index] ?? pool[0]!;
}
