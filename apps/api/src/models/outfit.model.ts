import { Schema, model, Types, type Document } from 'mongoose';
import {
  GarmentCategorySchema,
  OutfitSourceSchema,
  type GarmentCategory,
  type OutfitRating,
  type OutfitSource,
} from '@dripos/shared';

export interface OutfitDocument extends Document {
  ownerId: string;
  name: string;
  occasion: string;
  weatherContext?: string;
  source: OutfitSource;
  items: Array<{
    itemId: Types.ObjectId;
    slot: GarmentCategory;
  }>;
  itemSignature: string;
  stylistNote: string;
  colorHarmonyNote?: string;
  isFavorite: boolean;
  rating: OutfitRating;
  wornCount: number;
  lastWornAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const OutfitSchema = new Schema<OutfitDocument>(
  {
    ownerId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    occasion: { type: String, required: true, trim: true, maxlength: 100 },
    weatherContext: { type: String, trim: true, maxlength: 60 },
    source: {
      type: String,
      enum: OutfitSourceSchema.options,
      default: 'ai_generated',
      required: true,
    },
    items: [
      {
        itemId: {
          type: Schema.Types.ObjectId,
          ref: 'ClothingItem',
          required: true,
        },
        slot: {
          type: String,
          enum: GarmentCategorySchema.options,
          required: true,
        },
      },
    ],
    itemSignature: { type: String, required: true },
    stylistNote: { type: String, required: true, maxlength: 500 },
    colorHarmonyNote: { type: String, maxlength: 240 },
    isFavorite: { type: Boolean, default: false },
    rating: { type: Number, enum: [-1, 0, 1], default: 0 },
    wornCount: { type: Number, default: 0, min: 0 },
    lastWornAt: { type: Date },
  },
  { timestamps: true }
);

OutfitSchema.index({ ownerId: 1, isFavorite: 1, createdAt: -1 });
OutfitSchema.index({ ownerId: 1, itemSignature: 1 });

export const OutfitModel = model<OutfitDocument>('Outfit', OutfitSchema);

