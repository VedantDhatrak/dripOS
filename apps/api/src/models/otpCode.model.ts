import { Schema, model, type Document } from 'mongoose';
import type { OtpPurpose } from '@dripos/shared';

export interface OtpCodeDocument extends Document {
  email: string;
  purpose: OtpPurpose;
  code: string;
  attempts: number;
  expiresAt: Date;
  createdAt: Date;
}

const OtpCodeSchema = new Schema<OtpCodeDocument>(
  {
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    purpose: {
      type: String,
      enum: ['signup', 'reset_password'],
      required: true,
    },
    code: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

OtpCodeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
OtpCodeSchema.index({ email: 1, purpose: 1 });

export const OtpCodeModel = model<OtpCodeDocument>('OtpCode', OtpCodeSchema);

