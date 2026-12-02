import { Schema, model, Types, type Document } from 'mongoose';

export interface WearLogDocument extends Document {
  ownerId: string;
  outfitId?: Types.ObjectId;
  itemIds: Types.ObjectId[];
  occasion?: string;
  wornAt: Date;
}

const WearLogSchema = new Schema<WearLogDocument>({
  ownerId: { type: String, required: true, index: true },
  outfitId: { type: Schema.Types.ObjectId, ref: 'Outfit' },
  itemIds: [{ type: Schema.Types.ObjectId, ref: 'ClothingItem', required: true }],
  occasion: { type: String, trim: true, maxlength: 100 },
  wornAt: { type: Date, default: Date.now, required: true },
});

WearLogSchema.index({ ownerId: 1, wornAt: -1 });

export const WearLogModel = model<WearLogDocument>('WearLog', WearLogSchema);

