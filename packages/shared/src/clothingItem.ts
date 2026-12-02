import { z } from 'zod';
import {
  CutoutStateSchema,
  FitSchema,
  GarmentCategorySchema,
  GarmentStatusSchema,
  IngestionStateSchema,
  PatternSchema,
  SeasonSchema,
  SourceTypeSchema,
  StyleVibeSchema,
} from './enums';

export const ClothingItemTagsSchema = z.object({
  primaryColor: z.string().trim().min(1).max(40),
  secondaryColor: z.string().trim().min(1).max(40).optional(),
  pattern: PatternSchema,
  fit: FitSchema,
  fabricGuess: z.string().trim().min(1).max(50),
  formalityLevel: z.number().int().min(1).max(5),
  seasons: z.array(SeasonSchema).min(1),
  styleVibes: z.array(StyleVibeSchema).min(1),
  aiSummary: z.string().trim().min(1).max(240),
});
export type ClothingItemTags = z.infer<typeof ClothingItemTagsSchema>;

/** Structured output expected directly from the Vision auto-tagger. */
export const VisionGarmentAnalysisSchema = z.object({
  name: z.string().trim().min(1).max(100),
  category: GarmentCategorySchema,
  subCategory: z.string().trim().min(1).max(60),
  tags: ClothingItemTagsSchema,
});
export type VisionGarmentAnalysis = z.infer<typeof VisionGarmentAnalysisSchema>;

export const ClothingItemMediaSchema = z.object({
  mediaId: z.string().min(1),
  originalUrl: z.string().min(1),
  cutoutUrl: z.string().min(1).optional(),
  thumbnailUrl: z.string().min(1).optional(),
  dominantHex: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .optional(),
});
export type ClothingItemMedia = z.infer<typeof ClothingItemMediaSchema>;

export const ClothingItemSourceSchema = z.object({
  type: SourceTypeSchema,
  url: z.string().url().optional(),
});
export type ClothingItemSource = z.infer<typeof ClothingItemSourceSchema>;

export const ClothingItemUsageSchema = z.object({
  pairedCountSaved: z.number().int().min(0).default(0),
  wornCount: z.number().int().min(0).default(0),
  lastWornAt: z.string().datetime().optional(),
  lastGeneratedAt: z.string().datetime().optional(),
});
export type ClothingItemUsage = z.infer<typeof ClothingItemUsageSchema>;

export const ClothingItemIngestionSchema = z.object({
  state: IngestionStateSchema,
  cutoutState: CutoutStateSchema,
  error: z.string().optional(),
  modelUsed: z.string().optional(),
});
export type ClothingItemIngestion = z.infer<typeof ClothingItemIngestionSchema>;

export const ClothingItemSchema = z.object({
  id: z.string(),
  ownerId: z.string(),
  name: z.string().min(1).max(100),
  brand: z.string().max(60).optional(),
  status: GarmentStatusSchema,
  source: ClothingItemSourceSchema,
  media: ClothingItemMediaSchema,
  category: GarmentCategorySchema,
  subCategory: z.string().min(1).max(60),
  tags: ClothingItemTagsSchema,
  userVerified: z.boolean(),
  ingestion: ClothingItemIngestionSchema,
  usage: ClothingItemUsageSchema,
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type ClothingItem = z.infer<typeof ClothingItemSchema>;

export const CreateClothingItemInputSchema = z.object({
  mediaId: z.string().min(1),
  source: ClothingItemSourceSchema,
  name: z.string().trim().min(1).max(100).optional(),
  brand: z.string().trim().max(60).optional(),
});
export type CreateClothingItemInput = z.infer<
  typeof CreateClothingItemInputSchema
>;

export const UpdateClothingItemInputSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  brand: z.string().trim().max(60).optional(),
  status: GarmentStatusSchema.optional(),
  category: GarmentCategorySchema.optional(),
  subCategory: z.string().trim().min(1).max(60).optional(),
  tags: ClothingItemTagsSchema.partial().optional(),
  userVerified: z.boolean().optional(),
});
export type UpdateClothingItemInput = z.infer<
  typeof UpdateClothingItemInputSchema
>;

export const IngestUrlInputSchema = z.object({
  url: z.string().url(),
});
export type IngestUrlInput = z.infer<typeof IngestUrlInputSchema>;

export const ListItemsQuerySchema = z.object({
  category: GarmentCategorySchema.optional(),
  season: SeasonSchema.optional(),
  status: GarmentStatusSchema.optional(),
  unpairedOnly: z.coerce.boolean().optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(24),
});
export type ListItemsQuery = z.infer<typeof ListItemsQuerySchema>;

