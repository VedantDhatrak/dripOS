import { z } from 'zod';
import {
  GarmentCategorySchema,
  GarmentStatusSchema,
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
  matchMode: z.enum(['strict', 'flexible']).default('flexible'),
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
  rating: OutfitRatingSchema.default(0),
});
export type CreateOutfitInput = z.infer<typeof CreateOutfitInputSchema>;

export const HydratedOutfitItemSchema = z.object({
  itemId: z.string(),
  slot: GarmentCategorySchema,
  name: z.string(),
  category: GarmentCategorySchema,
  subCategory: z.string(),
  primaryColor: z.string(),
  cutoutUrl: z.string().optional(),
  thumbnailUrl: z.string().optional(),
  originalUrl: z.string(),
  status: GarmentStatusSchema,
});
export type HydratedOutfitItem = z.infer<typeof HydratedOutfitItemSchema>;

export const GeneratedOutfitResultSchema = GeneratedOutfitDraftSchema.extend({
  itemSignature: z.string(),
  weatherContext: z.string().optional(),
  source: OutfitSourceSchema,
  hydratedItems: z.array(HydratedOutfitItemSchema),
});
export type GeneratedOutfitResult = z.infer<typeof GeneratedOutfitResultSchema>;

export const GenerateOutfitsResponseSchema = z.object({
  outfits: z.array(GeneratedOutfitResultSchema),
  modelUsed: z.string(),
  candidateCount: z.number().int().min(0),
  droppedCount: z.number().int().min(0),
  usedFallback: z.boolean().default(false),
  fallbackReason: z.string().optional(),
});
export type GenerateOutfitsResponse = z.infer<
  typeof GenerateOutfitsResponseSchema
>;

export const PopulatedOutfitSchema = OutfitSchema.extend({
  hydratedItems: z.array(HydratedOutfitItemSchema),
});
export type PopulatedOutfit = z.infer<typeof PopulatedOutfitSchema>;

export const ListOutfitsQuerySchema = z.object({
  favoriteOnly: z.coerce.boolean().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type ListOutfitsQuery = z.infer<typeof ListOutfitsQuerySchema>;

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

export const WearLogEntrySchema = z.object({
  id: z.string(),
  outfitId: z.string().optional(),
  outfitName: z.string().optional(),
  occasion: z.string().optional(),
  wornAt: z.string().datetime(),
  hydratedItems: z.array(HydratedOutfitItemSchema),
});
export type WearLogEntry = z.infer<typeof WearLogEntrySchema>;

export const ListWearHistoryResponseSchema = z.object({
  logs: z.array(WearLogEntrySchema),
  total: z.number().int().min(0),
});
export type ListWearHistoryResponse = z.infer<
  typeof ListWearHistoryResponseSchema
>;

