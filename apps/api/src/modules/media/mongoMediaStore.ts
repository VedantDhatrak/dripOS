import crypto from 'node:crypto';
import { Types } from 'mongoose';
import sharp from 'sharp';
import type {
  AllowedImageMimeType,
  MediaVariant,
  UploadMediaResponse,
} from '@dripos/shared';
import { MediaAssetModel } from '../../models/mediaAsset.model';
import type {
  LoadedMediaBinary,
  MediaStore,
  SavedCutoutResult,
  SaveMediaInput,
} from './storageProvider';

interface BsonBinaryLike {
  buffer: Uint8Array;
  position?: number;
}

function toNodeBuffer(raw: unknown): Buffer {
  if (Buffer.isBuffer(raw)) {
    return raw;
  }
  if (raw instanceof Uint8Array) {
    return Buffer.from(raw);
  }
  if (
    raw &&
    typeof raw === 'object' &&
    'buffer' in raw &&
    (raw as BsonBinaryLike).buffer instanceof Uint8Array
  ) {
    const bin = raw as BsonBinaryLike;
    const length =
      typeof bin.position === 'number' ? bin.position : bin.buffer.byteLength;
    return Buffer.from(bin.buffer.subarray(0, length));
  }
  throw new Error('Unsupported binary payload type loaded from MongoDB');
}

async function normalizeAndCompress(
  inputBuffer: Buffer
): Promise<{
  mainBuffer: Buffer;
  mainMimeType: AllowedImageMimeType;
  thumbBuffer: Buffer;
  thumbMimeType: AllowedImageMimeType;
  width?: number;
  height?: number;
}> {
  const mainResult = await sharp(inputBuffer)
    .rotate()
    .resize({ width: 1024, height: 1024, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 78 })
    .toBuffer({ resolveWithObject: true });

  const thumbBuffer = await sharp(mainResult.data)
    .resize({ width: 320, height: 320, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 72 })
    .toBuffer();

  return {
    mainBuffer: mainResult.data,
    mainMimeType: 'image/webp',
    thumbBuffer,
    thumbMimeType: 'image/webp',
    width: mainResult.info.width,
    height: mainResult.info.height,
  };
}

export class MongoMediaStore implements MediaStore {
  async saveCompressedImage(input: SaveMediaInput): Promise<UploadMediaResponse> {
    const compressed = await normalizeAndCompress(input.buffer);
    const sha256 = crypto
      .createHash('sha256')
      .update(compressed.mainBuffer)
      .digest('hex');

    const asset = await MediaAssetModel.create({
      ownerId: input.ownerId,
      mimeType: compressed.mainMimeType,
      sizeBytes: compressed.mainBuffer.byteLength,
      sha256,
      data: compressed.mainBuffer,
      thumbData: compressed.thumbBuffer,
      thumbMimeType: compressed.thumbMimeType,
      width: compressed.width,
      height: compressed.height,
    });

    const mediaId = String(asset._id);
    return {
      mediaId,
      mimeType: compressed.mainMimeType,
      sizeBytes: compressed.mainBuffer.byteLength,
      originalUrl: `/api/v1/media/${mediaId}`,
      thumbnailUrl: `/api/v1/media/${mediaId}?variant=thumb`,
    };
  }

  async saveCutoutImage(
    ownerId: string,
    mediaId: string,
    rgbaBuffer: Buffer
  ): Promise<SavedCutoutResult> {
    if (!Types.ObjectId.isValid(mediaId)) {
      throw new Error('Invalid mediaId for cutout storage');
    }

    // Strip faint semi-transparent background noise (alpha < 130) so dark glass cards
    // don't show chalky speckles and sharp.trim() can crop tightly around the garment.
    const { data: rawPixels, info } = await sharp(rgbaBuffer)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    for (let i = 0; i < rawPixels.length; i += 4) {
      if (rawPixels[i + 3] < 130) {
        rawPixels[i] = 0;
        rawPixels[i + 1] = 0;
        rawPixels[i + 2] = 0;
        rawPixels[i + 3] = 0;
      }
    }

    const cleanedPng = sharp(rawPixels, {
      raw: {
        width: info.width,
        height: info.height,
        channels: 4,
      },
    });

    let cutoutBuffer: Buffer;
    try {
      cutoutBuffer = await cleanedPng
        .clone()
        .trim()
        .resize({
          width: 800,
          height: 800,
          fit: 'inside',
          withoutEnlargement: true,
        })
        .webp({ quality: 84 })
        .toBuffer();
    } catch {
      // Fallback if trim() encounters an edge-case uniform buffer
      cutoutBuffer = await cleanedPng
        .resize({
          width: 800,
          height: 800,
          fit: 'inside',
          withoutEnlargement: true,
        })
        .webp({ quality: 84 })
        .toBuffer();
    }

    await MediaAssetModel.updateOne(
      { _id: mediaId, ownerId },
      {
        $set: {
          cutoutData: cutoutBuffer,
          cutoutMimeType: 'image/webp',
        },
      }
    );

    return {
      mimeType: 'image/webp',
      sizeBytes: cutoutBuffer.byteLength,
    };
  }

  async getBinary(
    ownerId: string,
    mediaId: string,
    variant: MediaVariant
  ): Promise<LoadedMediaBinary | null> {
    if (!Types.ObjectId.isValid(mediaId)) {
      return null;
    }

    const projection =
      variant === 'thumb'
        ? { thumbData: 1, thumbMimeType: 1, data: 1, mimeType: 1 }
        : variant === 'cutout'
          ? { cutoutData: 1, cutoutMimeType: 1, data: 1, mimeType: 1 }
          : { data: 1, mimeType: 1 };

    const doc = await MediaAssetModel.findOne(
      { _id: mediaId, ownerId },
      projection
    ).lean();

    if (!doc) {
      return null;
    }

    if (variant === 'thumb' && doc.thumbData) {
      return {
        buffer: toNodeBuffer(doc.thumbData),
        mimeType: doc.thumbMimeType ?? doc.mimeType,
      };
    }

    if (variant === 'cutout' && doc.cutoutData) {
      return {
        buffer: toNodeBuffer(doc.cutoutData),
        mimeType: doc.cutoutMimeType ?? doc.mimeType,
      };
    }

    return {
      buffer: toNodeBuffer(doc.data),
      mimeType: doc.mimeType,
    };
  }

  async deleteMedia(ownerId: string, mediaId: string): Promise<void> {
    if (!Types.ObjectId.isValid(mediaId)) {
      return;
    }
    await MediaAssetModel.deleteOne({ _id: mediaId, ownerId });
  }
}

export const mongoMediaStore = new MongoMediaStore();
