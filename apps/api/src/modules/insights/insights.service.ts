import crypto from 'node:crypto';
import type {
  ClosetStatItem,
  ClosetStats,
  GarmentCategory,
  WardrobeGapReport,
} from '@dripos/shared';
import { GarmentCategorySchema } from '@dripos/shared';
import { AppError } from '../../middleware/errorHandler';
import {
  ClothingItemModel,
  type ClothingItemDocument,
} from '../../models/clothingItem.model';
import { OutfitModel } from '../../models/outfit.model';
import { WardrobeGapReportModel } from '../../models/wardrobeGapReport.model';
import { WearLogModel } from '../../models/wearLog.model';
import type { AIProvider } from '../ai/aiProvider';
import { toCompactGarmentContext } from '../outfits/outfits.mapper';

function toStatItem(doc: ClothingItemDocument): ClosetStatItem {
  return {
    id: String(doc._id),
    name: doc.name,
    category: doc.category,
    primaryColor: doc.tags.primaryColor,
    thumbnailUrl: doc.media.thumbnailUrl,
    originalUrl: doc.media.originalUrl,
    wornCount: doc.usage.wornCount,
    pairedCountSaved: doc.usage.pairedCountSaved,
  };
}

function computeWardrobeVersionHash(items: ClothingItemDocument[]): string {
  const entries = items
    .map((item) => `${String(item._id)}:${new Date(item.updatedAt).getTime()}`)
    .sort()
    .join('|');
  return crypto.createHash('sha256').update(entries).digest('hex');
}

export class InsightsService {
  constructor(private readonly aiProvider: AIProvider) {}

  async getStats(ownerId: string): Promise<ClosetStats> {
    const [activeDocs, laundryCount, totalSavedOutfits, totalWearLogs] =
      await Promise.all([
        ClothingItemModel.find({ ownerId, status: 'active' }).lean(),
        ClothingItemModel.countDocuments({ ownerId, status: 'laundry' }),
        OutfitModel.countDocuments({ ownerId, isFavorite: true }),
        WearLogModel.countDocuments({ ownerId }),
      ]);

    const items = activeDocs as unknown as ClothingItemDocument[];
    const categoryBreakdown = Object.fromEntries(
      GarmentCategorySchema.options.map((cat) => [cat, 0])
    ) as Record<GarmentCategory, number>;

    let pairedOrWornCount = 0;
    let unpairedCount = 0;

    for (const item of items) {
      categoryBreakdown[item.category] =
        (categoryBreakdown[item.category] ?? 0) + 1;

      if (item.usage.pairedCountSaved === 0) {
        unpairedCount += 1;
      }
      if (item.usage.pairedCountSaved > 0 || item.usage.wornCount > 0) {
        pairedOrWornCount += 1;
      }
    }

    const totalActive = items.length;
    const utilizationPercent =
      totalActive > 0
        ? Math.round((pairedOrWornCount / totalActive) * 100)
        : 0;

    const mostWornItems = [...items]
      .filter((i) => i.usage.wornCount > 0)
      .sort((a, b) => b.usage.wornCount - a.usage.wornCount)
      .slice(0, 5)
      .map(toStatItem);

    const neglectedItems = [...items]
      .filter((i) => i.usage.pairedCountSaved === 0 || i.usage.wornCount === 0)
      .sort(
        (a, b) =>
          a.usage.pairedCountSaved - b.usage.pairedCountSaved ||
          a.usage.wornCount - b.usage.wornCount
      )
      .slice(0, 8)
      .map(toStatItem);

    return {
      totalActive,
      laundryCount,
      unpairedCount,
      totalSavedOutfits,
      totalWearLogs,
      utilizationPercent,
      categoryBreakdown,
      mostWornItems,
      neglectedItems,
    };
  }

  async getGapAnalysis(
    ownerId: string,
    refresh: boolean = false
  ): Promise<{
    report: WardrobeGapReport;
    cached: boolean;
    modelUsed: string;
  }> {
    const activeDocs = (await ClothingItemModel.find({
      ownerId,
      status: { $in: ['active', 'laundry'] },
      'ingestion.state': 'ready',
    })
      .sort({ createdAt: -1 })
      .limit(150)
      .lean()) as unknown as ClothingItemDocument[];

    if (activeDocs.length === 0) {
      throw new AppError(
        400,
        'EMPTY_WARDROBE',
        'Upload and tag at least 1 garment before running wardrobe gap analysis.'
      );
    }

    const wardrobeVersionHash = computeWardrobeVersionHash(activeDocs);

    if (!refresh) {
      const existing = await WardrobeGapReportModel.findOne({
        ownerId,
        wardrobeVersionHash,
      })
        .sort({ createdAt: -1 })
        .lean();

      if (existing) {
        return {
          report: {
            id: String(existing._id),
            ownerId: existing.ownerId,
            wardrobeItemCount: existing.wardrobeItemCount,
            wardrobeVersionHash: existing.wardrobeVersionHash,
            suggestions: existing.suggestions,
            createdAt: new Date(existing.createdAt).toISOString(),
          },
          cached: true,
          modelUsed: 'cache',
        };
      }
    }

    const validIds = new Set(activeDocs.map((d) => String(d._id)));
    const fallbackIds = activeDocs.slice(0, 3).map((d) => String(d._id));

    const aiResult = await this.aiProvider.analyzeWardrobeGaps({
      wardrobe: activeDocs.map(toCompactGarmentContext),
    });

    const sanitizedSuggestions = aiResult.suggestions.map((s) => {
      const filteredIds = s.pairsWithItemIds.filter((id) => validIds.has(id));
      return {
        ...s,
        pairsWithItemIds: filteredIds.length > 0 ? filteredIds : fallbackIds,
      };
    });

    const saved = await WardrobeGapReportModel.create({
      ownerId,
      wardrobeItemCount: activeDocs.length,
      wardrobeVersionHash,
      suggestions: sanitizedSuggestions,
    });

    return {
      report: {
        id: String(saved._id),
        ownerId: saved.ownerId,
        wardrobeItemCount: saved.wardrobeItemCount,
        wardrobeVersionHash: saved.wardrobeVersionHash,
        suggestions: saved.suggestions,
        createdAt: new Date(saved.createdAt).toISOString(),
      },
      cached: false,
      modelUsed: aiResult.modelUsed,
    };
  }
}

