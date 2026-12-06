import { z } from 'zod';

export const GarmentCategorySchema = z.enum([
  'top',
  'bottom',
  'footwear',
  'outerwear',
  'one_piece',
  'accessory',
]);
export type GarmentCategory = z.infer<typeof GarmentCategorySchema>;

export const GarmentStatusSchema = z.enum(['active', 'laundry', 'archived']);
export type GarmentStatus = z.infer<typeof GarmentStatusSchema>;

export const PatternSchema = z.enum([
  'solid',
  'striped',
  'checked',
  'floral',
  'graphic',
  'textured',
  'other',
]);
export type Pattern = z.infer<typeof PatternSchema>;

export const FitSchema = z.enum([
  'slim',
  'regular',
  'relaxed',
  'oversized',
  'tailored',
]);
export type Fit = z.infer<typeof FitSchema>;

export const SeasonSchema = z.enum([
  'summer',
  'monsoon',
  'winter',
  'all_season',
]);
export type Season = z.infer<typeof SeasonSchema>;

export const StyleVibeSchema = z.enum([
  'casual',
  'smart_casual',
  'streetwear',
  'formal',
  'ethnic',
  'athleisure',
  'minimalist',
]);
export type StyleVibe = z.infer<typeof StyleVibeSchema>;

export const SourceTypeSchema = z.enum([
  'camera',
  'gallery',
  'share_sheet',
  'url',
]);
export type SourceType = z.infer<typeof SourceTypeSchema>;

export const IngestionStateSchema = z.enum([
  'pending',
  'processing',
  'ready',
  'failed',
]);
export type IngestionState = z.infer<typeof IngestionStateSchema>;

export const CutoutStateSchema = z.enum([
  'pending',
  'processing',
  'ready',
  'skipped',
  'failed',
]);
export type CutoutState = z.infer<typeof CutoutStateSchema>;

export const OutfitSourceSchema = z.enum([
  'ai_generated',
  'ai_unpaired_rescue',
  'manual',
]);
export type OutfitSource = z.infer<typeof OutfitSourceSchema>;

export const OutfitRatingSchema = z.union([
  z.literal(-1),
  z.literal(0),
  z.literal(1),
]);
export type OutfitRating = z.infer<typeof OutfitRatingSchema>;

