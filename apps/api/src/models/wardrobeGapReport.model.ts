import { Schema, model, type Document } from 'mongoose';
import {
  GarmentCategorySchema,
  type GapAnalysisSuggestion,
} from '@dripos/shared';

export interface WardrobeGapReportDocument extends Document {
  ownerId: string;
  wardrobeItemCount: number;
  wardrobeVersionHash: string;
  suggestions: GapAnalysisSuggestion[];
  createdAt: Date;
}

const WardrobeGapReportSchema = new Schema<WardrobeGapReportDocument>(
  {
    ownerId: { type: String, required: true, index: true },
    wardrobeItemCount: { type: Number, required: true, min: 0 },
    wardrobeVersionHash: { type: String, required: true },
    suggestions: [
      {
        title: { type: String, required: true },
        category: {
          type: String,
          enum: GarmentCategorySchema.options,
          required: true,
        },
        rationale: { type: String, required: true },
        pairsWithItemIds: [{ type: String, required: true }],
        estimatedNewCombinations: { type: Number, required: true, min: 1 },
      },
    ],
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

WardrobeGapReportSchema.index({ ownerId: 1, wardrobeVersionHash: 1 });

export const WardrobeGapReportModel = model<WardrobeGapReportDocument>(
  'WardrobeGapReport',
  WardrobeGapReportSchema
);

