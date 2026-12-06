import { Types, type FilterQuery } from 'mongoose';
import type {
  ClothingItem,
  CreateClothingItemInput,
  ListItemsQuery,
  UpdateClothingItemInput,
} from '@dripos/shared';
import { logger } from '../../config/logger';
import { AppError } from '../../middleware/errorHandler';
import {
  ClothingItemModel,
  type ClothingItemDocument,
} from '../../models/clothingItem.model';
import type { AIProvider } from '../ai/aiProvider';
import type { BackgroundRemoverProvider } from '../media/cutoutProvider';
import type { MediaStore } from '../media/storageProvider';
import { toClothingItemDto } from './items.mapper';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export class ItemsService {
  private cutoutQueue: Promise<void> = Promise.resolve();

  constructor(
    private readonly mediaStore: MediaStore,
    private readonly aiProvider: AIProvider,
    private readonly cutoutProvider: BackgroundRemoverProvider | null = null
  ) {}

  async createItem(
    ownerId: string,
    input: CreateClothingItemInput
  ): Promise<ClothingItem> {
    const mediaExists = await this.mediaStore.getBinary(
      ownerId,
      input.mediaId,
      'original'
    );
    if (!mediaExists) {
      throw new AppError(404, 'MEDIA_NOT_FOUND', 'Uploaded media not found');
    }

    const doc = await ClothingItemModel.create({
      ownerId,
      name: input.name ?? 'Analyzing Garment...',
      brand: input.brand,
      status: 'active',
      source: input.source,
      media: {
        mediaId: input.mediaId,
        originalUrl: `/api/v1/media/${input.mediaId}`,
        thumbnailUrl: `/api/v1/media/${input.mediaId}?variant=thumb`,
      },
      category: 'top',
      subCategory: 'unclassified',
      userVerified: false,
      ingestion: {
        state: 'processing',
        cutoutState: this.cutoutProvider ? 'pending' : 'skipped',
      },
    });

    const itemId = String(doc._id);
    this.enqueueVisionTagging(ownerId, itemId, input.mediaId, Boolean(input.name));
    if (this.cutoutProvider) {
      this.enqueueCutout(ownerId, itemId, input.mediaId);
    }

    return toClothingItemDto(doc);
  }

  enqueueCutout(ownerId: string, itemId: string, mediaId: string): void {
    if (!this.cutoutProvider) return;

    this.cutoutQueue = this.cutoutQueue
      .then(() => this.runCutoutGeneration(ownerId, itemId, mediaId))
      .catch((err) => {
        logger.error({ err, itemId }, 'Background garment cutout failed');
      });
  }

  async runCutoutGeneration(
    ownerId: string,
    itemId: string,
    mediaId: string
  ): Promise<void> {
    if (!this.cutoutProvider) {
      await ClothingItemModel.updateOne(
        { _id: itemId, ownerId },
        { $set: { 'ingestion.cutoutState': 'skipped' } }
      );
      return;
    }

    const startedAt = Date.now();
    try {
      await ClothingItemModel.updateOne(
        { _id: itemId, ownerId },
        { $set: { 'ingestion.cutoutState': 'processing' } }
      );

      const binary = await this.mediaStore.getBinary(ownerId, mediaId, 'original');
      if (!binary || binary.buffer.byteLength === 0) {
        throw new Error('Media binary missing or empty for cutout generation');
      }

      const rgbaBuffer = await this.cutoutProvider.removeBackground({
        buffer: binary.buffer,
        mimeType: binary.mimeType,
      });

      const saved = await this.mediaStore.saveCutoutImage(
        ownerId,
        mediaId,
        rgbaBuffer
      );

      await ClothingItemModel.updateOne(
        { _id: itemId, ownerId },
        {
          $set: {
            'media.cutoutUrl': `/api/v1/media/${mediaId}?variant=cutout&v=${Date.now()}`,
            'ingestion.cutoutState': 'ready',
          },
        }
      );

      logger.info(
        {
          itemId,
          mediaId,
          provider: this.cutoutProvider.name,
          sizeBytes: saved.sizeBytes,
          durationMs: Date.now() - startedAt,
        },
        'Background cutout completed'
      );
    } catch (err) {
      logger.error(
        {
          err,
          itemId,
          mediaId,
          provider: this.cutoutProvider.name,
          durationMs: Date.now() - startedAt,
        },
        'Background cutout failed'
      );
      await ClothingItemModel.updateOne(
        { _id: itemId, ownerId },
        { $set: { 'ingestion.cutoutState': 'failed' } }
      );
    }
  }

  enqueueVisionTagging(
    ownerId: string,
    itemId: string,
    mediaId: string,
    preserveCustomName: boolean
  ): void {
    void this.runVisionTagging(ownerId, itemId, mediaId, preserveCustomName).catch(
      (err) => {
        logger.error({ err, itemId }, 'Background garment Vision tagging failed');
      }
    );
  }

  async runVisionTagging(
    ownerId: string,
    itemId: string,
    mediaId: string,
    preserveCustomName: boolean
  ): Promise<void> {
    const startedAt = Date.now();
    try {
      const binary = await this.mediaStore.getBinary(ownerId, mediaId, 'original');
      if (!binary || binary.buffer.byteLength === 0) {
        throw new Error('Media binary missing or empty for Vision analysis');
      }

      logger.info(
        {
          itemId,
          mediaId,
          provider: this.aiProvider.name,
          mimeType: binary.mimeType,
          bytes: binary.buffer.byteLength,
        },
        'Starting Vision garment tagging'
      );

      const { analysis, modelUsed } = await this.aiProvider.analyzeGarmentImage({
        buffer: binary.buffer,
        mimeType: binary.mimeType,
      });

      const updateFields: Record<string, unknown> = {
        category: analysis.category,
        subCategory: analysis.subCategory,
        tags: analysis.tags,
        'ingestion.state': 'ready',
        'ingestion.modelUsed': modelUsed,
        'ingestion.error': undefined,
      };

      if (!preserveCustomName) {
        updateFields.name = analysis.name;
      }

      await ClothingItemModel.updateOne(
        { _id: itemId, ownerId },
        { $set: updateFields }
      );

      logger.info(
        {
          itemId,
          mediaId,
          modelUsed,
          category: analysis.category,
          durationMs: Date.now() - startedAt,
        },
        'Vision garment tagging completed'
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Vision tagging failed';
      logger.error(
        {
          err,
          itemId,
          mediaId,
          provider: this.aiProvider.name,
          durationMs: Date.now() - startedAt,
        },
        'Vision garment tagging failed'
      );
      await ClothingItemModel.updateOne(
        { _id: itemId, ownerId },
        {
          $set: {
            'ingestion.state': 'failed',
            'ingestion.error': message,
          },
        }
      );
    }
  }

  async listItems(
    ownerId: string,
    query: ListItemsQuery
  ): Promise<{
    items: ClothingItem[];
    total: number;
    page: number;
    limit: number;
  }> {
    const filter: FilterQuery<ClothingItemDocument> = { ownerId };

    if (query.status) {
      filter.status = query.status;
    } else {
      filter.status = { $ne: 'archived' };
    }

    if (query.category) {
      filter.category = query.category;
    }
    if (query.season) {
      filter['tags.seasons'] = query.season;
    }
    if (query.unpairedOnly) {
      filter['usage.pairedCountSaved'] = 0;
    }
    if (query.q) {
      const regex = new RegExp(escapeRegex(query.q), 'i');
      filter.$or = [
        { name: regex },
        { brand: regex },
        { subCategory: regex },
        { 'tags.primaryColor': regex },
        { 'tags.fabricGuess': regex },
      ];
    }

    const skip = (query.page - 1) * query.limit;
    const [docs, total] = await Promise.all([
      ClothingItemModel.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(query.limit)
        .lean(),
      ClothingItemModel.countDocuments(filter),
    ]);

    return {
      items: docs.map((doc) => toClothingItemDto(doc as unknown as ClothingItemDocument)),
      total,
      page: query.page,
      limit: query.limit,
    };
  }

  async getItem(ownerId: string, itemId: string): Promise<ClothingItem> {
    if (!Types.ObjectId.isValid(itemId)) {
      throw new AppError(404, 'ITEM_NOT_FOUND', 'Clothing item not found');
    }
    const doc = await ClothingItemModel.findOne({ _id: itemId, ownerId }).lean();
    if (!doc) {
      throw new AppError(404, 'ITEM_NOT_FOUND', 'Clothing item not found');
    }
    return toClothingItemDto(doc as unknown as ClothingItemDocument);
  }

  async updateItem(
    ownerId: string,
    itemId: string,
    patch: UpdateClothingItemInput
  ): Promise<ClothingItem> {
    if (!Types.ObjectId.isValid(itemId)) {
      throw new AppError(404, 'ITEM_NOT_FOUND', 'Clothing item not found');
    }

    const $set: Record<string, unknown> = {};
    if (patch.name !== undefined) $set.name = patch.name;
    if (patch.brand !== undefined) $set.brand = patch.brand;
    if (patch.status !== undefined) $set.status = patch.status;
    if (patch.category !== undefined) $set.category = patch.category;
    if (patch.subCategory !== undefined) $set.subCategory = patch.subCategory;

    if (patch.tags) {
      for (const [key, value] of Object.entries(patch.tags)) {
        if (value !== undefined) {
          $set[`tags.${key}`] = value;
        }
      }
    }

    const editedMetadata =
      patch.category !== undefined ||
      patch.subCategory !== undefined ||
      patch.tags !== undefined;
    if (patch.userVerified !== undefined) {
      $set.userVerified = patch.userVerified;
    } else if (editedMetadata) {
      $set.userVerified = true;
    }

    const updated = await ClothingItemModel.findOneAndUpdate(
      { _id: itemId, ownerId },
      { $set },
      { new: true }
    ).lean();

    if (!updated) {
      throw new AppError(404, 'ITEM_NOT_FOUND', 'Clothing item not found');
    }

    return toClothingItemDto(updated as unknown as ClothingItemDocument);
  }

  async retagItem(ownerId: string, itemId: string): Promise<ClothingItem> {
    if (!Types.ObjectId.isValid(itemId)) {
      throw new AppError(404, 'ITEM_NOT_FOUND', 'Clothing item not found');
    }

    const updated = await ClothingItemModel.findOneAndUpdate(
      { _id: itemId, ownerId },
      {
        $set: {
          'ingestion.state': 'processing',
          'ingestion.error': undefined,
        },
      },
      { new: true }
    ).lean();

    if (!updated) {
      throw new AppError(404, 'ITEM_NOT_FOUND', 'Clothing item not found');
    }

    this.enqueueVisionTagging(ownerId, itemId, updated.media.mediaId, false);
    return toClothingItemDto(updated as unknown as ClothingItemDocument);
  }

  async generateCutoutForItem(
    ownerId: string,
    itemId: string
  ): Promise<ClothingItem> {
    if (!Types.ObjectId.isValid(itemId)) {
      throw new AppError(404, 'ITEM_NOT_FOUND', 'Clothing item not found');
    }

    const nextState = this.cutoutProvider ? 'pending' : 'skipped';
    const updated = await ClothingItemModel.findOneAndUpdate(
      { _id: itemId, ownerId },
      { $set: { 'ingestion.cutoutState': nextState } },
      { new: true }
    ).lean();

    if (!updated) {
      throw new AppError(404, 'ITEM_NOT_FOUND', 'Clothing item not found');
    }

    if (this.cutoutProvider) {
      this.enqueueCutout(ownerId, itemId, updated.media.mediaId);
    }

    return toClothingItemDto(updated as unknown as ClothingItemDocument);
  }

  async backfillMissingCutouts(ownerId: string): Promise<{ queued: number }> {
    if (!this.cutoutProvider) {
      return { queued: 0 };
    }

    const candidates = await ClothingItemModel.find(
      {
        ownerId,
        status: { $ne: 'archived' },
        $or: [
          { 'media.cutoutUrl': { $exists: false } },
          { 'media.cutoutUrl': null },
          { 'media.cutoutUrl': '' },
        ],
      },
      { _id: 1, media: 1 }
    ).lean();

    for (const doc of candidates) {
      const id = String(doc._id);
      await ClothingItemModel.updateOne(
        { _id: id, ownerId },
        { $set: { 'ingestion.cutoutState': 'pending' } }
      );
      this.enqueueCutout(ownerId, id, doc.media.mediaId);
    }

    return { queued: candidates.length };
  }

  async deleteItem(ownerId: string, itemId: string): Promise<void> {
    if (!Types.ObjectId.isValid(itemId)) {
      throw new AppError(404, 'ITEM_NOT_FOUND', 'Clothing item not found');
    }

    const deleted = await ClothingItemModel.findOneAndDelete({
      _id: itemId,
      ownerId,
    }).lean();

    if (!deleted) {
      throw new AppError(404, 'ITEM_NOT_FOUND', 'Clothing item not found');
    }

    const remainingRefs = await ClothingItemModel.countDocuments({
      ownerId,
      'media.mediaId': deleted.media.mediaId,
    });
    if (remainingRefs === 0) {
      await this.mediaStore.deleteMedia(ownerId, deleted.media.mediaId);
    }
  }
}

