import { Schema, model, type Document } from 'mongoose';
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
  type ClothingItemMedia,
  type ClothingItemSource,
  type ClothingItemTags,
  type ClothingItemUsage,
  type ClothingItemIngestion,
  type GarmentCategory,
  type GarmentStatus,
} from '@dripos/shared';

export interface ClothingItemDocument extends Document {
  ownerId: string;
  name: string;
  brand?: string;
  status: GarmentStatus;
  source: ClothingItemSource;
  media: ClothingItemMedia;
  category: GarmentCategory;
  subCategory: string;
  tags: ClothingItemTags;
  userVerified: boolean;
  ingestion: ClothingItemIngestion;
  usage: {
    pairedCountSaved: number;
    wornCount: number;
    lastWornAt?: Date;
    lastGeneratedAt?: Date;
  };
  createdAt: Date;
  updatedAt: Date;
}

const ClothingItemSchema = new Schema<ClothingItemDocument>(
  {
    ownerId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    brand: { type: String, trim: true, maxlength: 60 },
    status: {
      type: String,
      enum: GarmentStatusSchema.options,
      default: 'active',
      required: true,
    },
    source: {
      type: {
        type: String,
        enum: SourceTypeSchema.options,
        required: true,
      },
      url: { type: String },
    },
    media: {
      mediaId: { type: String, required: true },
      originalUrl: { type: String, required: true },
      cutoutUrl: { type: String },
      thumbnailUrl: { type: String },
      dominantHex: { type: String },
    },
    category: {
      type: String,
      enum: GarmentCategorySchema.options,
      default: 'top',
      required: true,
    },
    subCategory: { type: String, default: 'unclassified', trim: true },
    tags: {
      primaryColor: { type: String, default: 'unknown' },
      secondaryColor: { type: String },
      pattern: {
        type: String,
        enum: PatternSchema.options,
        default: 'solid',
      },
      fit: {
        type: String,
        enum: FitSchema.options,
        default: 'regular',
      },
      fabricGuess: { type: String, default: 'unknown' },
      formalityLevel: { type: Number, min: 1, max: 5, default: 3 },
      seasons: {
        type: [String],
        enum: SeasonSchema.options,
        default: ['all_season'],
      },
      styleVibes: {
        type: [String],
        enum: StyleVibeSchema.options,
        default: ['casual'],
      },
      aiSummary: { type: String, default: 'Pending AI garment analysis.' },
    },
    userVerified: { type: Boolean, default: false },
    ingestion: {
      state: {
        type: String,
        enum: IngestionStateSchema.options,
        default: 'pending',
      },
      cutoutState: {
        type: String,
        enum: CutoutStateSchema.options,
        default: 'pending',
      },
      error: { type: String },
      modelUsed: { type: String },
    },
    usage: {
      pairedCountSaved: { type: Number, default: 0, min: 0 },
      wornCount: { type: Number, default: 0, min: 0 },
      lastWornAt: { type: Date },
      lastGeneratedAt: { type: Date },
    },
  },
  { timestamps: true }
);

ClothingItemSchema.index({ ownerId: 1, status: 1, category: 1 });
ClothingItemSchema.index({
  ownerId: 1,
  'usage.pairedCountSaved': 1,
  'usage.lastWornAt': 1,
});
ClothingItemSchema.index({
  ownerId: 1,
  'tags.seasons': 1,
  'tags.formalityLevel': 1,
});

export const ClothingItemModel = model<ClothingItemDocument>(
  'ClothingItem',
  ClothingItemSchema
);

