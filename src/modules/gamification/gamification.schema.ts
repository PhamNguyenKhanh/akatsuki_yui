import { z } from "zod";
import { uuidSchema } from "@/lib/validations/common";
import {
  GAMIFICATION_BADGE_CODES,
  KUDOS_STICKER_CODES,
} from "@/modules/gamification/gamification.constants";

export const gamificationBadgeCodeSchema = z.enum(GAMIFICATION_BADGE_CODES);
export const kudosStickerSchema = z.enum(KUDOS_STICKER_CODES);

export const gamificationQuerySchema = z.object({
  sprintId: uuidSchema.optional(),
});

export const createKudosSchema = z.object({
  recipientId: uuidSchema,
  taskId: uuidSchema.nullable().optional(),
  sticker: kudosStickerSchema,
  message: z
    .string()
    .trim()
    .max(200, "Lời nhắn Kudos tối đa 200 ký tự.")
    .optional()
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : null)),
});

export type CreateKudosInput = z.infer<typeof createKudosSchema>;

export const equipBadgeSchema = z.object({
  badgeCode: gamificationBadgeCodeSchema.nullable(),
});

export type EquipBadgeInput = z.infer<typeof equipBadgeSchema>;
