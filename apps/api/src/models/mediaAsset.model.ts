import { Schema, model, type Document } from 'mongoose';
import {
  AllowedImageMimeTypeSchema,
  type AllowedImageMimeType,
} from '@dripos/shared';

export interface MediaAssetDocument extends Document {
  ownerId: string;
  mimeType: AllowedImageMimeType;
  sizeBytes: number;
  sha256: string;
  data: Buffer;
  thumbData?: Buffer;
  thumbMimeType?: AllowedImageMimeType;
  cutoutData?: Buffer;
  cutoutMimeType?: AllowedImageMimeType;
  width?: number;
  height?: number;
  createdAt: Date;
  updatedAt: Date;
}

const MediaAssetSchema = new Schema<MediaAssetDocument>(
  {
    ownerId: { type: String, required: true, index: true },
    mimeType: {
      type: String,
      enum: AllowedImageMimeTypeSchema.options,
      required: true,
    },
    sizeBytes: { type: Number, required: true, min: 1 },
    sha256: { type: String, required: true },
    data: { type: Buffer, required: true },
    thumbData: { type: Buffer },
    thumbMimeType: { type: String, enum: AllowedImageMimeTypeSchema.options },
    cutoutData: { type: Buffer },
    cutoutMimeType: { type: String, enum: AllowedImageMimeTypeSchema.options },
    width: { type: Number },
    height: { type: Number },
  },
  { timestamps: true }
);

MediaAssetSchema.index({ ownerId: 1, sha256: 1 });

export const MediaAssetModel = model<MediaAssetDocument>(
  'MediaAsset',
  MediaAssetSchema
);

