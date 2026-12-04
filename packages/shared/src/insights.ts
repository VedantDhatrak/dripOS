import { z } from 'zod';
import { ClothingItemSchema } from './clothingItem';
import { GarmentCategorySchema } from './enums';

export const ClosetStatItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: GarmentCategorySchema,
  primaryColor: z.string(),
  thumbnailUrl: z.string().optional(),
  originalUrl: z.string(),
  wornCount: z.number().int().min(0),
  pairedCountSaved: z.number().int().min(0),
});
export type ClosetStatItem = z.infer<typeof ClosetStatItemSchema>;

export const ClosetStatsSchema = z.object({
  totalActive: z.number().int().min(0),
  laundryCount: z.number().int().min(0),
  unpairedCount: z.number().int().min(0),
  totalSavedOutfits: z.number().int().min(0),
  totalWearLogs: z.number().int().min(0),
  utilizationPercent: z.number().min(0).max(100),
  categoryBreakdown: z.record(GarmentCategorySchema, z.number().int().min(0)),
  mostWornItems: z.array(ClosetStatItemSchema),
  neglectedItems: z.array(ClosetStatItemSchema),
});
export type ClosetStats = z.infer<typeof ClosetStatsSchema>;

export const GapAnalysisQuerySchema = z.object({
  refresh: z.coerce.boolean().default(false),
});
export type GapAnalysisQuery = z.infer<typeof GapAnalysisQuerySchema>;

export const IngestUrlResultSchema = z.object({
  status: z.enum(['imported', 'blocked_or_no_image']),
  url: z.string().url(),
  title: z.string().optional(),
  brand: z.string().optional(),
  imageUrl: z.string().optional(),
  reason: z.string().optional(),
  item: ClothingItemSchema.optional(),
});
export type IngestUrlResult = z.infer<typeof IngestUrlResultSchema>;

