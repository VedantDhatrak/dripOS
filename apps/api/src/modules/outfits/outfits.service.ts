import { Types, type FilterQuery } from 'mongoose';
import {
  computeItemSignature,
  validateOutfitDraft,
  type CandidateGarment,
  type CreateOutfitInput,
  type GeneratedOutfitDraft,
  type GenerateOutfitsInput,
  type GenerateOutfitsResponse,
  type GeneratedOutfitResult,
  type ListOutfitsQuery,
  type ListWearHistoryResponse,
  type OutfitRating,
  type PopulatedOutfit,
  type WearLogEntry,
} from '@dripos/shared';
import { logger } from '../../config/logger';
import { AppError } from '../../middleware/errorHandler';
import {
  ClothingItemModel,
  type ClothingItemDocument,
} from '../../models/clothingItem.model';
import { OutfitModel, type OutfitDocument } from '../../models/outfit.model';
import { WearLogModel } from '../../models/wearLog.model';
import type { AIProvider, TasteMemoryContext } from '../ai/aiProvider';
import {
  toCompactGarmentContext,
  toHydratedOutfitItem,
  toPopulatedOutfitDto,
} from './outfits.mapper';

const MAX_CANDIDATE_POOL = 120;

function hasComposableBase(items: readonly ClothingItemDocument[]): boolean {
  const hasTop = items.some((item) => item.category === 'top');
  const hasBottom = items.some((item) => item.category === 'bottom');
  const hasOnePiece = items.some((item) => item.category === 'one_piece');
  return (hasTop && hasBottom) || hasOnePiece;
}

function composeDeterministicFallbackDrafts(params: {
  candidates: readonly ClothingItemDocument[];
  validatorCandidates: ReadonlyMap<string, CandidateGarment>;
  blockedSignatures: Set<string>;
  count: number;
  occasion: string;
  requireFootwear: boolean;
  requiredAnchorIds?: readonly string[];
}): GeneratedOutfitDraft[] {
  const {
    candidates,
    validatorCandidates,
    blockedSignatures,
    count,
    occasion,
    requireFootwear,
    requiredAnchorIds,
  } = params;

  const anchorSet = new Set(requiredAnchorIds ?? []);
  const sortWithAnchors = (items: ClothingItemDocument[]) =>
    [...items].sort((a, b) => {
      const aPinned = anchorSet.has(String(a._id)) ? 1 : 0;
      const bPinned = anchorSet.has(String(b._id)) ? 1 : 0;
      if (aPinned !== bPinned) return bPinned - aPinned;
      return (a.usage.wornCount ?? 0) - (b.usage.wornCount ?? 0);
    });

  const tops = sortWithAnchors(candidates.filter((c) => c.category === 'top'));
  const bottoms = sortWithAnchors(
    candidates.filter((c) => c.category === 'bottom')
  );
  const shoes = sortWithAnchors(
    candidates.filter((c) => c.category === 'footwear')
  );
  const onePieces = sortWithAnchors(
    candidates.filter((c) => c.category === 'one_piece')
  );
  const outerwear = sortWithAnchors(
    candidates.filter((c) => c.category === 'outerwear')
  );
  const accessories = sortWithAnchors(
    candidates.filter((c) => c.category === 'accessory')
  );

  const shoeOptions: Array<ClothingItemDocument | null> =
    shoes.length > 0 ? (requireFootwear ? shoes : [...shoes, null]) : [null];
  const outerwearOptions: Array<ClothingItemDocument | null> = [
    null,
    ...outerwear,
  ];
  const accessoryOptions: Array<ClothingItemDocument | null> = [
    null,
    ...accessories,
  ];
  const drafts: GeneratedOutfitDraft[] = [];

  const tryPushDraft = (draft: GeneratedOutfitDraft): boolean => {
    const check = validateOutfitDraft(
      draft,
      validatorCandidates,
      blockedSignatures,
      {
        requireFootwear,
        requiredAnchorIds,
      }
    );
    if (!check.valid) return false;
    blockedSignatures.add(check.signature);
    drafts.push(draft);
    return true;
  };

  for (const outer of outerwearOptions) {
    for (const acc of accessoryOptions) {
      for (const top of tops) {
        for (const bottom of bottoms) {
          for (const shoe of shoeOptions) {
            if (drafts.length >= count) return drafts;
            const items: GeneratedOutfitDraft['items'] = [
              { itemId: String(top._id), slot: 'top' },
              { itemId: String(bottom._id), slot: 'bottom' },
            ];
            if (shoe) {
              items.push({ itemId: String(shoe._id), slot: 'footwear' });
            }
            if (outer) {
              items.push({ itemId: String(outer._id), slot: 'outerwear' });
            }
            if (acc) {
              items.push({ itemId: String(acc._id), slot: 'accessory' });
            }

            tryPushDraft({
              name: `${top.tags.primaryColor} & ${bottom.tags.primaryColor} Fit`,
              occasion,
              items,
              stylistNote: shoe
                ? `Pairs your ${top.tags.primaryColor} ${top.subCategory} with ${bottom.tags.primaryColor} ${bottom.subCategory} and ${shoe.tags.primaryColor} ${shoe.subCategory}.`
                : `Pairs your ${top.tags.primaryColor} ${top.subCategory} with ${bottom.tags.primaryColor} ${bottom.subCategory}.`,
              colorHarmonyNote: `${top.tags.primaryColor} balances cleanly with ${bottom.tags.primaryColor}.`,
            });
          }
        }
      }

      for (const piece of onePieces) {
        for (const shoe of shoeOptions) {
          if (drafts.length >= count) return drafts;
          const items: GeneratedOutfitDraft['items'] = [
            { itemId: String(piece._id), slot: 'one_piece' },
          ];
          if (shoe) {
            items.push({ itemId: String(shoe._id), slot: 'footwear' });
          }
          if (outer) {
            items.push({ itemId: String(outer._id), slot: 'outerwear' });
          }
          if (acc) {
            items.push({ itemId: String(acc._id), slot: 'accessory' });
          }
          tryPushDraft({
            name: `${piece.tags.primaryColor} One-Piece Look`,
            occasion,
            items,
            stylistNote: shoe
              ? `Clean single-piece silhouette anchored with ${shoe.tags.primaryColor} ${shoe.subCategory}.`
              : `Clean single-piece silhouette ready to style with your favorite footwear.`,
          });
        }
      }
    }
  }

  return drafts;
}

export class OutfitsService {
  constructor(private readonly aiProvider: AIProvider) {}

  private async loadCandidatePool(
    ownerId: string,
    input: GenerateOutfitsInput
  ): Promise<ClothingItemDocument[]> {
    const baseFilter: FilterQuery<ClothingItemDocument> = {
      ownerId,
      status: 'active',
      'ingestion.state': 'ready',
    };

    const filteredQuery: FilterQuery<ClothingItemDocument> = { ...baseFilter };
    if (input.weather && input.weather !== 'all_season') {
      filteredQuery['tags.seasons'] = { $in: [input.weather, 'all_season'] };
    }
    if (input.vibe) {
      filteredQuery['tags.styleVibes'] = input.vibe;
    }
    if (input.formalityTarget !== undefined) {
      filteredQuery['tags.formalityLevel'] = {
        $gte: Math.max(1, input.formalityTarget - 1),
        $lte: Math.min(5, input.formalityTarget + 1),
      };
    }

    const sortOrder: Record<string, 1 | -1> =
      input.mode === 'unpaired_rescue'
        ? { 'usage.pairedCountSaved': 1, 'usage.wornCount': 1, createdAt: -1 }
        : { 'usage.lastWornAt': 1, createdAt: -1 };

    let candidates = (await ClothingItemModel.find(filteredQuery)
      .sort(sortOrder)
      .limit(MAX_CANDIDATE_POOL)
      .lean()) as unknown as ClothingItemDocument[];

    // Fall back to unfiltered active inventory if narrow filters leave too few options or no valid base.
    if (candidates.length < 4 || !hasComposableBase(candidates)) {
      candidates = (await ClothingItemModel.find(baseFilter)
        .sort(sortOrder)
        .limit(MAX_CANDIDATE_POOL)
        .lean()) as unknown as ClothingItemDocument[];
    }

    if (input.anchorItemIds && input.anchorItemIds.length > 0) {
      const validAnchorIds = input.anchorItemIds.filter((id) =>
        Types.ObjectId.isValid(id)
      );
      if (validAnchorIds.length > 0) {
        const anchors = (await ClothingItemModel.find({
          _id: { $in: validAnchorIds },
          ownerId,
          status: 'active',
        }).lean()) as unknown as ClothingItemDocument[];

        const existingIds = new Set(candidates.map((c) => String(c._id)));
        for (const anchor of anchors) {
          if (!existingIds.has(String(anchor._id))) {
            candidates.unshift(anchor);
          }
        }
      }
    }

    return candidates;
  }

  private async loadBlockedAndTasteMemory(ownerId: string): Promise<{
    blockedSignatures: Set<string>;
    recentSignatures: Set<string>;
    tasteMemory: TasteMemoryContext;
  }> {
    const twoDaysAgo = new Date(Date.now() - 48 * 60 * 60 * 1000);
    const [blockedDocs, likedDocs, dislikedDocs, recentWearLogs] =
      await Promise.all([
        OutfitModel.find({ ownerId }, { itemSignature: 1 }).lean(),
        OutfitModel.find(
          { ownerId, $or: [{ rating: 1 }, { isFavorite: true }] },
          { occasion: 1, stylistNote: 1 }
        )
          .sort({ updatedAt: -1 })
          .limit(5)
          .lean(),
        OutfitModel.find(
          { ownerId, rating: -1 },
          { occasion: 1, stylistNote: 1 }
        )
          .sort({ updatedAt: -1 })
          .limit(5)
          .lean(),
        WearLogModel.find(
          { ownerId, wornAt: { $gte: twoDaysAgo } },
          { itemIds: 1 }
        )
          .limit(50)
          .lean(),
      ]);

    const recentSignatures = new Set<string>();
    for (const log of recentWearLogs) {
      if (log.itemIds && log.itemIds.length >= 2) {
        recentSignatures.add(
          computeItemSignature(log.itemIds.map((id) => String(id)))
        );
      }
    }

    return {
      blockedSignatures: new Set(blockedDocs.map((d) => d.itemSignature)),
      recentSignatures,
      tasteMemory: {
        likedNotes: likedDocs.map((d) => `${d.occasion}: ${d.stylistNote}`),
        dislikedNotes: dislikedDocs.map(
          (d) => `${d.occasion}: ${d.stylistNote}`
        ),
      },
    };
  }

  async generateOutfits(
    ownerId: string,
    input: GenerateOutfitsInput
  ): Promise<GenerateOutfitsResponse> {
    const candidates = await this.loadCandidatePool(ownerId, input);
    if (candidates.length < 2 || !hasComposableBase(candidates)) {
      throw new AppError(
        400,
        'INSUFFICIENT_WARDROBE',
        'Add at least 1 top and 1 bottom (or 1 one-piece) to your wardrobe before generating outfits.'
      );
    }

    const docsById = new Map<string, ClothingItemDocument>();
    const validatorCandidates = new Map<string, CandidateGarment>();
    for (const doc of candidates) {
      const id = String(doc._id);
      docsById.set(id, doc);
      validatorCandidates.set(id, { id, category: doc.category });
    }

    const { blockedSignatures, recentSignatures, tasteMemory } =
      await this.loadBlockedAndTasteMemory(ownerId);
    const compactCandidates = candidates.map(toCompactGarmentContext);

    const validatedResults: GeneratedOutfitResult[] = [];
    const batchBlocked = new Set<string>(blockedSignatures);
    if (!input.anchorItemIds?.length && candidates.length >= 6) {
      for (const sig of recentSignatures) {
        batchBlocked.add(sig);
      }
    }
    let droppedCount = 0;
    let lastRejectionReasons: string[] = [];
    let modelUsed = 'unknown';

    const hasFootwear = candidates.some((c) => c.category === 'footwear');
    let requireFootwear = hasFootwear;
    let usedFallback = !hasFootwear;
    let fallbackReason: string | undefined = !hasFootwear
      ? 'No footwear in closet yet — matched available top & bottom pieces.'
      : undefined;

    const maxAttempts = 2;
    let aiFailure: unknown = null;

    const pushValidatedDrafts = (drafts: readonly GeneratedOutfitDraft[], reqFootwear: boolean) => {
      for (const draft of drafts) {
        if (validatedResults.length >= input.count) break;

        const check = validateOutfitDraft(
          draft,
          validatorCandidates,
          batchBlocked,
          {
            requireFootwear: reqFootwear,
            requiredAnchorIds: input.anchorItemIds,
          }
        );
        if (!check.valid) {
          droppedCount += 1;
          lastRejectionReasons.push(...check.reasons);
          continue;
        }

        batchBlocked.add(check.signature);
        const hydratedItems = draft.items
          .map((entry) => {
            const doc = docsById.get(entry.itemId);
            return doc ? toHydratedOutfitItem(doc, entry.slot) : null;
          })
          .filter((item): item is NonNullable<typeof item> => item !== null);

        validatedResults.push({
          ...draft,
          itemSignature: check.signature,
          weatherContext: input.weather,
          source:
            input.mode === 'unpaired_rescue'
              ? 'ai_unpaired_rescue'
              : 'ai_generated',
          hydratedItems,
        });
      }
    };

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const remainingNeeded = input.count - validatedResults.length;
      if (remainingNeeded <= 0) break;

      const isFallbackAttempt =
        attempt === 2 &&
        validatedResults.length === 0 &&
        input.matchMode === 'flexible';

      if (isFallbackAttempt) {
        requireFootwear = false;
        usedFallback = true;
        fallbackReason =
          'Relaxed filters to match the best available pieces in your closet.';
      }

      try {
        const aiResponse = await this.aiProvider.generateOutfits({
          request: isFallbackAttempt
            ? {
                ...input,
                occasion: 'Everyday versatile wear (match anything)',
                weather: undefined,
                vibe: undefined,
                formalityTarget: undefined,
                count: remainingNeeded,
              }
            : { ...input, count: remainingNeeded },
          candidates: compactCandidates,
          tasteMemory,
          blockedSignatures: [...batchBlocked],
          requireFootwear,
          retryFeedback:
            attempt > 1 && lastRejectionReasons.length > 0
              ? `Previous drafts were rejected because: ${lastRejectionReasons.slice(0, 3).join('; ')}`
              : undefined,
        });

        modelUsed = aiResponse.modelUsed;
        lastRejectionReasons = [];
        pushValidatedDrafts(aiResponse.outfits, requireFootwear);
      } catch (err) {
        aiFailure = err;
        logger.warn(
          { ownerId, attempt, err },
          'AI outfit generation attempt failed'
        );
        if (err instanceof AppError && err.code === 'AI_CONFIG_ERROR') {
          throw err;
        }
        break;
      }

      if (validatedResults.length >= Math.min(2, input.count)) {
        break;
      }
    }

    // Deterministic safety net so valid closets still get fresh, non-saved outfits
    // even if the LLM fails, returns invalid drafts, or recent-wear suppression was too strict.
    if (validatedResults.length === 0) {
      const fallbackOccasion = input.occasion ?? 'Everyday versatile wear';
      let fallbackDrafts = composeDeterministicFallbackDrafts({
        candidates,
        validatorCandidates,
        blockedSignatures: batchBlocked,
        count: input.count,
        occasion: fallbackOccasion,
        requireFootwear: false,
        requiredAnchorIds: input.anchorItemIds,
      });

      if (fallbackDrafts.length === 0 && recentSignatures.size > 0) {
        const savedOnlyBlocked = new Set<string>(blockedSignatures);
        fallbackDrafts = composeDeterministicFallbackDrafts({
          candidates,
          validatorCandidates,
          blockedSignatures: savedOnlyBlocked,
          count: input.count,
          occasion: fallbackOccasion,
          requireFootwear: false,
          requiredAnchorIds: input.anchorItemIds,
        });
        if (fallbackDrafts.length > 0) {
          for (const sig of savedOnlyBlocked) {
            batchBlocked.add(sig);
          }
        }
      }

      if (fallbackDrafts.length === 0 && input.matchMode === 'flexible') {
        const hasNarrowFilters = Boolean(
          (input.weather && input.weather !== 'all_season') ||
            input.vibe ||
            input.formalityTarget !== undefined
        );
        if (hasNarrowFilters) {
          const allActive = await this.loadCandidatePool(ownerId, {
            ...input,
            weather: undefined,
            vibe: undefined,
            formalityTarget: undefined,
          });
          for (const doc of allActive) {
            const id = String(doc._id);
            if (!docsById.has(id)) {
              docsById.set(id, doc);
              validatorCandidates.set(id, { id, category: doc.category });
            }
          }
          const savedOnlyBlocked = new Set<string>(blockedSignatures);
          fallbackDrafts = composeDeterministicFallbackDrafts({
            candidates: allActive,
            validatorCandidates,
            blockedSignatures: savedOnlyBlocked,
            count: input.count,
            occasion: fallbackOccasion,
            requireFootwear: false,
            requiredAnchorIds: input.anchorItemIds,
          });
          if (fallbackDrafts.length > 0) {
            for (const sig of savedOnlyBlocked) {
              batchBlocked.add(sig);
            }
          }
        }
      }

      if (fallbackDrafts.length > 0) {
        usedFallback = true;
        fallbackReason = aiFailure
          ? 'AI stylist is temporarily busy — matched fresh combinations from your closet.'
          : 'Matched the best unsaved combinations available in your closet.';
        if (modelUsed === 'unknown') {
          modelUsed = 'deterministic-fallback';
        }
        pushValidatedDrafts(fallbackDrafts, false);
      } else if (aiFailure) {
        throw aiFailure;
      }
    }

    if (droppedCount > 0) {
      logger.warn(
        {
          ownerId,
          droppedCount,
          reasons: lastRejectionReasons.slice(0, 5),
        },
        'Dropped invalid AI outfit drafts'
      );
    }

    if (validatedResults.length > 0) {
      const usedItemIds = [
        ...new Set(
          validatedResults.flatMap((o) => o.items.map((i) => i.itemId))
        ),
      ];
      await ClothingItemModel.updateMany(
        { _id: { $in: usedItemIds }, ownerId },
        { $set: { 'usage.lastGeneratedAt': new Date() } }
      );
    }

    logger.info(
      {
        ownerId,
        modelUsed,
        candidateCount: candidates.length,
        generatedCount: validatedResults.length,
        droppedCount,
        usedFallback,
      },
      'Generated wardrobe outfits'
    );

    return {
      outfits: validatedResults,
      modelUsed,
      candidateCount: candidates.length,
      droppedCount,
      usedFallback,
      fallbackReason,
    };
  }

  private async hydrateOutfits(
    ownerId: string,
    docs: OutfitDocument[]
  ): Promise<PopulatedOutfit[]> {
    const itemIds = [
      ...new Set(
        docs.flatMap((doc) => doc.items.map((entry) => String(entry.itemId)))
      ),
    ];

    const garmentDocs =
      itemIds.length > 0
        ? ((await ClothingItemModel.find({
            _id: { $in: itemIds },
            ownerId,
          }).lean()) as unknown as ClothingItemDocument[])
        : [];

    const itemsById = new Map(garmentDocs.map((g) => [String(g._id), g]));
    return docs.map((doc) => toPopulatedOutfitDto(doc, itemsById));
  }

  async saveOutfit(
    ownerId: string,
    input: CreateOutfitInput
  ): Promise<PopulatedOutfit> {
    const itemObjectIds = input.items
      .map((i) => i.itemId)
      .filter((id) => Types.ObjectId.isValid(id));

    if (itemObjectIds.length !== input.items.length) {
      throw new AppError(400, 'INVALID_ITEM_ID', 'Outfit contains invalid itemId');
    }

    const garmentDocs = (await ClothingItemModel.find({
      _id: { $in: itemObjectIds },
      ownerId,
    }).lean()) as unknown as ClothingItemDocument[];

    const validatorMap = new Map<string, CandidateGarment>(
      garmentDocs.map((g) => [
        String(g._id),
        { id: String(g._id), category: g.category },
      ])
    );

    const validation = validateOutfitDraft(
      {
        name: input.name,
        occasion: input.occasion,
        items: input.items,
        stylistNote: input.stylistNote,
        colorHarmonyNote: input.colorHarmonyNote,
      },
      validatorMap,
      new Set(),
      { requireFootwear: false }
    );

    if (!validation.valid) {
      throw new AppError(
        400,
        'INVALID_OUTFIT_COMPOSITION',
        validation.reasons.join('; ')
      );
    }

    const itemSignature = computeItemSignature(input.items.map((i) => i.itemId));
    const existing = (await OutfitModel.findOne({
      ownerId,
      itemSignature,
    })) as OutfitDocument | null;

    if (existing) {
      const wasFavorite = existing.isFavorite;
      existing.name = input.name;
      existing.occasion = input.occasion;
      existing.weatherContext = input.weatherContext;
      existing.stylistNote = input.stylistNote;
      existing.colorHarmonyNote = input.colorHarmonyNote;
      existing.isFavorite = input.isFavorite;
      if (input.rating !== 0) {
        existing.rating = input.rating;
      }
      await existing.save();

      if (!wasFavorite && input.isFavorite) {
        await ClothingItemModel.updateMany(
          { _id: { $in: itemObjectIds }, ownerId },
          { $inc: { 'usage.pairedCountSaved': 1 } }
        );
      }

      const [populated] = await this.hydrateOutfits(ownerId, [existing]);
      return populated;
    }

    const created = await OutfitModel.create({
      ownerId,
      name: input.name,
      occasion: input.occasion,
      weatherContext: input.weatherContext,
      source: input.source,
      items: input.items.map((i) => ({
        itemId: new Types.ObjectId(i.itemId),
        slot: i.slot,
      })),
      itemSignature,
      stylistNote: input.stylistNote,
      colorHarmonyNote: input.colorHarmonyNote,
      isFavorite: input.isFavorite,
      rating: input.rating,
    });

    if (input.isFavorite) {
      await ClothingItemModel.updateMany(
        { _id: { $in: itemObjectIds }, ownerId },
        { $inc: { 'usage.pairedCountSaved': 1 } }
      );
    }

    const [populated] = await this.hydrateOutfits(ownerId, [created]);
    return populated;
  }

  async listOutfits(
    ownerId: string,
    query: ListOutfitsQuery
  ): Promise<{
    outfits: PopulatedOutfit[];
    total: number;
    page: number;
    limit: number;
  }> {
    const filter: FilterQuery<OutfitDocument> = { ownerId };
    if (query.favoriteOnly !== false) {
      filter.isFavorite = true;
    }

    const skip = (query.page - 1) * query.limit;
    const [docs, total] = await Promise.all([
      OutfitModel.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(query.limit)
        .lean(),
      OutfitModel.countDocuments(filter),
    ]);

    const outfits = await this.hydrateOutfits(
      ownerId,
      docs as unknown as OutfitDocument[]
    );
    return { outfits, total, page: query.page, limit: query.limit };
  }

  async logWear(ownerId: string, outfitId: string): Promise<PopulatedOutfit> {
    if (!Types.ObjectId.isValid(outfitId)) {
      throw new AppError(404, 'OUTFIT_NOT_FOUND', 'Outfit not found');
    }

    const now = new Date();
    const updated = (await OutfitModel.findOneAndUpdate(
      { _id: outfitId, ownerId },
      { $inc: { wornCount: 1 }, $set: { lastWornAt: now } },
      { new: true }
    ).lean()) as unknown as OutfitDocument | null;

    if (!updated) {
      throw new AppError(404, 'OUTFIT_NOT_FOUND', 'Outfit not found');
    }

    const itemIds = updated.items.map((i) => i.itemId);
    await Promise.all([
      WearLogModel.create({
        ownerId,
        outfitId: updated._id,
        itemIds,
        occasion: updated.occasion,
        wornAt: now,
      }),
      ClothingItemModel.updateMany(
        { _id: { $in: itemIds }, ownerId },
        { $inc: { 'usage.wornCount': 1 }, $set: { 'usage.lastWornAt': now } }
      ),
    ]);

    const [populated] = await this.hydrateOutfits(ownerId, [updated]);
    return populated;
  }

  async setFeedback(
    ownerId: string,
    outfitId: string,
    rating: OutfitRating
  ): Promise<PopulatedOutfit> {
    if (!Types.ObjectId.isValid(outfitId)) {
      throw new AppError(404, 'OUTFIT_NOT_FOUND', 'Outfit not found');
    }

    const updated = (await OutfitModel.findOneAndUpdate(
      { _id: outfitId, ownerId },
      { $set: { rating } },
      { new: true }
    ).lean()) as unknown as OutfitDocument | null;

    if (!updated) {
      throw new AppError(404, 'OUTFIT_NOT_FOUND', 'Outfit not found');
    }

    const [populated] = await this.hydrateOutfits(ownerId, [updated]);
    return populated;
  }

  async deleteOutfit(ownerId: string, outfitId: string): Promise<void> {
    if (!Types.ObjectId.isValid(outfitId)) {
      throw new AppError(404, 'OUTFIT_NOT_FOUND', 'Outfit not found');
    }

    const deleted = await OutfitModel.findOneAndDelete({
      _id: outfitId,
      ownerId,
    }).lean();

    if (!deleted) {
      throw new AppError(404, 'OUTFIT_NOT_FOUND', 'Outfit not found');
    }

    if (deleted.isFavorite && deleted.items.length > 0) {
      const itemIds = deleted.items.map((i) => i.itemId);
      await ClothingItemModel.updateMany(
        { _id: { $in: itemIds }, ownerId, 'usage.pairedCountSaved': { $gt: 0 } },
        { $inc: { 'usage.pairedCountSaved': -1 } }
      );
    }
  }

  async listWearHistory(
    ownerId: string,
    limit = 30
  ): Promise<ListWearHistoryResponse> {
    const safeLimit = Math.max(1, Math.min(50, limit));
    const [logs, total] = await Promise.all([
      WearLogModel.find({ ownerId })
        .sort({ wornAt: -1 })
        .limit(safeLimit)
        .lean(),
      WearLogModel.countDocuments({ ownerId }),
    ]);

    const outfitIds = new Set<string>();
    const itemIds = new Set<string>();
    for (const log of logs) {
      if (log.outfitId) outfitIds.add(String(log.outfitId));
      for (const id of log.itemIds ?? []) {
        itemIds.add(String(id));
      }
    }

    const [outfitDocs, itemDocs] = await Promise.all([
      outfitIds.size > 0
        ? OutfitModel.find(
            { _id: { $in: [...outfitIds] }, ownerId },
            { name: 1 }
          ).lean()
        : Promise.resolve([]),
      itemIds.size > 0
        ? ClothingItemModel.find({
            _id: { $in: [...itemIds] },
            ownerId,
          }).lean()
        : Promise.resolve([]),
    ]);

    const outfitNameById = new Map<string, string>();
    for (const o of outfitDocs) {
      outfitNameById.set(String(o._id), o.name);
    }

    const itemById = new Map<string, ClothingItemDocument>();
    for (const item of itemDocs) {
      itemById.set(
        String(item._id),
        item as unknown as ClothingItemDocument
      );
    }

    const entries: WearLogEntry[] = logs.map((log) => {
      const hydratedItems = [];
      for (const rawId of log.itemIds ?? []) {
        const garment = itemById.get(String(rawId));
        if (garment) {
          hydratedItems.push(toHydratedOutfitItem(garment, garment.category));
        }
      }

      return {
        id: String(log._id),
        outfitId: log.outfitId ? String(log.outfitId) : undefined,
        outfitName: log.outfitId
          ? outfitNameById.get(String(log.outfitId))
          : undefined,
        occasion: log.occasion,
        wornAt: new Date(log.wornAt).toISOString(),
        hydratedItems,
      };
    });

    return { logs: entries, total };
  }

  async deleteWearLog(ownerId: string, logId: string): Promise<void> {
    if (!Types.ObjectId.isValid(logId)) {
      throw new AppError(404, 'WEAR_LOG_NOT_FOUND', 'Wear log entry not found');
    }

    const deleted = await WearLogModel.findOneAndDelete({
      _id: logId,
      ownerId,
    }).lean();

    if (!deleted) {
      throw new AppError(404, 'WEAR_LOG_NOT_FOUND', 'Wear log entry not found');
    }
  }
}

