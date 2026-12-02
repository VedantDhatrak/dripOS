import { z } from 'zod';
import {
  GarmentCategorySchema,
  OutfitRatingSchema,
  OutfitSourceSchema,
  SeasonSchema,
  StyleVibeSchema,
} from './enums';

export const OutfitSlotItemSchema = z.object({
  itemId: z.string().min(1),
  slot: GarmentCategorySchema,
});
export type OutfitSlotItem = z.infer<typeof OutfitSlotItemSchema>;

export const GeneratedOutfitDraftSchema = z.object({
  name: z.string().trim().min(1).max(100),
  occasion: z.string().trim().min(1).max(100),
  items: z.array(OutfitSlotItemSchema).min(2).max(8),
  stylistNote: z.string().trim().min(1).max(500),
  colorHarmonyNote: z.string().trim().max(240).optional(),
});
export type GeneratedOutfitDraft = z.infer<typeof GeneratedOutfitDraftSchema>;

export const OutfitSchema = z.object({
  id: z.string(),
  ownerId: z.string(),
  name: z.string(),
  occasion: z.string(),
  weatherContext: z.string().optional(),
  source: OutfitSourceSchema,
  items: z.array(OutfitSlotItemSchema),
  itemSignature: z.string(),
  stylistNote: z.string(),
  colorHarmonyNote: z.string().optional(),
  isFavorite: z.boolean(),
  rating: OutfitRatingSchema,
  wornCount: z.number().int().min(0),
  lastWornAt: z.string().datetime().optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type Outfit = z.infer<typeof OutfitSchema>;

export const GenerateOutfitsInputSchema = z.object({
  occasion: z.string().trim().max(100).optional(),
  weather: SeasonSchema.optional(),
  vibe: StyleVibeSchema.optional(),
  formalityTarget: z.number().int().min(1).max(5).optional(),
  anchorItemIds: z.array(z.string().min(1)).max(3).optional(),
  mode: z.enum(['standard', 'unpaired_rescue']).default('standard'),
  count: z.number().int().min(1).max(6).default(5),
});
export type GenerateOutfitsInput = z.infer<typeof GenerateOutfitsInputSchema>;

export const CreateOutfitInputSchema = z.object({
  name: z.string().trim().min(1).max(100),
  occasion: z.string().trim().min(1).max(100),
  weatherContext: z.string().trim().max(60).optional(),
  source: OutfitSourceSchema.default('ai_generated'),
  items: z.array(OutfitSlotItemSchema).min(2).max(8),
  stylistNote: z.string().trim().min(1).max(500),
  colorHarmonyNote: z.string().trim().max(240).optional(),
  isFavorite: z.boolean().default(true),
});
export type CreateOutfitInput = z.infer<typeof CreateOutfitInputSchema>;

export const OutfitFeedbackInputSchema = z.object({
  rating: OutfitRatingSchema,
});
export type OutfitFeedbackInput = z.infer<typeof OutfitFeedbackInputSchema>;

export const GapAnalysisSuggestionSchema = z.object({
  title: z.string().trim().min(1).max(100),
  category: GarmentCategorySchema,
  rationale: z.string().trim().min(1).max(400),
  pairsWithItemIds: z.array(z.string().min(1)).min(1),
  estimatedNewCombinations: z.number().int().min(1),
});
export type GapAnalysisSuggestion = z.infer<typeof GapAnalysisSuggestionSchema>;

export const WardrobeGapReportSchema = z.object({
  id: z.string(),
  ownerId: z.string(),
  wardrobeItemCount: z.number().int().min(0),
  wardrobeVersionHash: z.string(),
  suggestions: z.array(GapAnalysisSuggestionSchema).max(5),
  createdAt: z.string().datetime(),
});
export type WardrobeGapReport = z.infer<typeof WardrobeGapReportSchema>;

