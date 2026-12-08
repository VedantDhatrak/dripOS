import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type {
  GapAnalysisSuggestion,
  GeneratedOutfitDraft,
  GenerateOutfitsInput,
  VisionGarmentAnalysis,
} from '@dripos/shared';
import { createApp } from '../src/app';
import { connectDatabase, disconnectDatabase } from '../src/config/db';
import { env } from '../src/config/env';
import { ClothingItemModel } from '../src/models/clothingItem.model';
import { OutfitModel } from '../src/models/outfit.model';
import { WearLogModel } from '../src/models/wearLog.model';
import type {
  AIProvider,
  CompactGarmentContext,
  GarmentImageInput,
  TasteMemoryContext,
} from '../src/modules/ai/aiProvider';

class StubStylistProvider implements AIProvider {
  readonly name = 'mock' as const;
  lastCandidates: CompactGarmentContext[] = [];
  lastBlocked: string[] = [];

  async analyzeGarmentImage(_image: GarmentImageInput): Promise<{
    analysis: VisionGarmentAnalysis;
    modelUsed: string;
  }> {
    throw new Error('Not used in outfits test');
  }

  async generateOutfits(input: {
    request: GenerateOutfitsInput;
    candidates: CompactGarmentContext[];
    tasteMemory?: TasteMemoryContext;
    blockedSignatures?: string[];
  }): Promise<{ outfits: GeneratedOutfitDraft[]; modelUsed: string }> {
    this.lastCandidates = input.candidates;
    this.lastBlocked = input.blockedSignatures ?? [];

    const top = input.candidates.find((c) => c.cat === 'top');
    const bottom = input.candidates.find((c) => c.cat === 'bottom');
    const shoe = input.candidates.find((c) => c.cat === 'footwear');

    const drafts: GeneratedOutfitDraft[] = [
      // Deliberately invalid draft (hallucinated ID + missing footwear)
      {
        name: 'Hallucinated Fit',
        occasion: 'Office',
        items: [
          { itemId: top?.id ?? 'missing', slot: 'top' },
          { itemId: 'nonexistent-id-999', slot: 'bottom' },
        ],
        stylistNote: 'Should be dropped by validator.',
      },
    ];

    if (top && bottom && shoe) {
      drafts.push({
        name: 'Clean Minimal Fit',
        occasion: input.request.occasion ?? 'Office',
        items: [
          { itemId: top.id, slot: 'top' },
          { itemId: bottom.id, slot: 'bottom' },
          { itemId: shoe.id, slot: 'footwear' },
        ],
        stylistNote: 'Balanced color contrast and clean silhouette.',
        colorHarmonyNote: 'White pairs crisply with navy and neutral sneakers.',
      });
    }

    return { outfits: drafts, modelUsed: 'stub-stylist' };
  }

  async analyzeWardrobeGaps(_input: {
    wardrobe: CompactGarmentContext[];
  }): Promise<{ suggestions: GapAnalysisSuggestion[]; modelUsed: string }> {
    return { suggestions: [], modelUsed: 'stub-stylist' };
  }
}

async function seedGarment(
  overrides: Partial<{
    name: string;
    category: 'top' | 'bottom' | 'footwear' | 'outerwear';
    status: 'active' | 'laundry' | 'archived';
    color: string;
  }>
) {
  return ClothingItemModel.create({
    ownerId: env.PERSONAL_OWNER_ID,
    name: overrides.name ?? 'Sample Item',
    status: overrides.status ?? 'active',
    source: { type: 'camera' },
    media: {
      mediaId: '507f1f77bcf86cd799439011',
      originalUrl: '/api/v1/media/507f1f77bcf86cd799439011',
      thumbnailUrl: '/api/v1/media/507f1f77bcf86cd799439011?variant=thumb',
    },
    category: overrides.category ?? 'top',
    subCategory: 'oxford_shirt',
    tags: {
      primaryColor: overrides.color ?? 'white',
      pattern: 'solid',
      fit: 'regular',
      fabricGuess: 'cotton',
      formalityLevel: 3,
      seasons: ['all_season'],
      styleVibes: ['smart_casual'],
      aiSummary: 'Clean wardrobe staple.',
    },
    userVerified: true,
    ingestion: { state: 'ready', cutoutState: 'skipped' },
  });
}

describe('Phase 2 Stylist & Outfits Integration', () => {
  let mongoServer: MongoMemoryServer;
  const authHeader = `Bearer ${env.API_SECRET_TOKEN}`;
  const stubProvider = new StubStylistProvider();
  const app = createApp({ aiProvider: stubProvider });

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create({
      instance: { launchTimeout: 30000 },
    });
    await connectDatabase(mongoServer.getUri());
  }, 60000);

  afterAll(async () => {
    await disconnectDatabase();
    await mongoServer?.stop();
  });

  beforeEach(async () => {
    await Promise.all([
      ClothingItemModel.deleteMany({}),
      OutfitModel.deleteMany({}),
      WearLogModel.deleteMany({}),
    ]);
  });

  it('filters out laundry items, drops invalid AI drafts, saves outfit, logs wear, and blocks disliked signatures', async () => {
    const top = await seedGarment({ name: 'White Oxford', category: 'top', color: 'white' });
    const bottom = await seedGarment({ name: 'Navy Chinos', category: 'bottom', color: 'navy' });
    const shoe = await seedGarment({ name: 'White Sneakers', category: 'footwear', color: 'white' });
    const laundryTop = await seedGarment({
      name: 'Dirty Hoodie',
      category: 'top',
      status: 'laundry',
      color: 'grey',
    });

    const genRes = await request(app)
      .post('/api/v1/outfits/generate')
      .set('Authorization', authHeader)
      .send({ occasion: 'Smart casual office', count: 3 });

    expect(genRes.status).toBe(200);
    expect(genRes.body.candidateCount).toBe(3);
    expect(stubProvider.lastCandidates.some((c) => c.id === String(laundryTop._id))).toBe(false);
    expect(genRes.body.droppedCount).toBeGreaterThanOrEqual(1);
    expect(genRes.body.outfits).toHaveLength(1);
    expect(genRes.body.outfits[0].hydratedItems).toHaveLength(3);

    const generated = genRes.body.outfits[0];

    const saveRes = await request(app)
      .post('/api/v1/outfits')
      .set('Authorization', authHeader)
      .send({
        name: generated.name,
        occasion: generated.occasion,
        source: generated.source,
        items: generated.items,
        stylistNote: generated.stylistNote,
        colorHarmonyNote: generated.colorHarmonyNote,
        isFavorite: true,
        rating: 1,
      });

    expect(saveRes.status).toBe(201);
    const outfitId = saveRes.body.outfit.id as string;
    expect(saveRes.body.outfit.isFavorite).toBe(true);

    const updatedTopAfterSave = await ClothingItemModel.findById(top._id).lean();
    expect(updatedTopAfterSave?.usage.pairedCountSaved).toBe(1);

    const listRes = await request(app)
      .get('/api/v1/outfits')
      .set('Authorization', authHeader);
    expect(listRes.status).toBe(200);
    expect(listRes.body.total).toBe(1);
    expect(listRes.body.outfits[0].hydratedItems).toHaveLength(3);

    const wearRes = await request(app)
      .post(`/api/v1/outfits/${outfitId}/wear`)
      .set('Authorization', authHeader);
    expect(wearRes.status).toBe(200);
    expect(wearRes.body.outfit.wornCount).toBe(1);

    const updatedShoeAfterWear = await ClothingItemModel.findById(shoe._id).lean();
    expect(updatedShoeAfterWear?.usage.wornCount).toBe(1);
    expect(updatedShoeAfterWear?.usage.lastWornAt).toBeTruthy();

    const wearLogsCount = await WearLogModel.countDocuments({
      outfitId,
    });
    expect(wearLogsCount).toBe(1);

    // Next generation must include the saved signature in blockedSignatures
    await request(app)
      .post('/api/v1/outfits/generate')
      .set('Authorization', authHeader)
      .send({ occasion: 'Office', count: 2 });

    expect(stubProvider.lastBlocked).toContain(generated.itemSignature);

    const feedbackRes = await request(app)
      .post(`/api/v1/outfits/${outfitId}/feedback`)
      .set('Authorization', authHeader)
      .send({ rating: -1 });
    expect(feedbackRes.status).toBe(200);
    expect(feedbackRes.body.outfit.rating).toBe(-1);

    const delRes = await request(app)
      .delete(`/api/v1/outfits/${outfitId}`)
      .set('Authorization', authHeader);
    expect(delRes.status).toBe(204);

    const updatedBottomAfterDelete = await ClothingItemModel.findById(bottom._id).lean();
    expect(updatedBottomAfterDelete?.usage.pairedCountSaved).toBe(0);
  });

  it('matches 1 top + 1 bottom even when closet has no footwear yet', async () => {
    await seedGarment({ name: 'Black Tee', category: 'top', color: 'black' });
    await seedGarment({ name: 'Blue Jeans', category: 'bottom', color: 'blue' });

    const { MockAIProvider } = await import('../src/modules/ai/mockProvider');
    const mockApp = createApp({ aiProvider: new MockAIProvider() });

    const genRes = await request(mockApp)
      .post('/api/v1/outfits/generate')
      .set('Authorization', authHeader)
      .send({ occasion: 'Anything', matchMode: 'flexible', count: 3 });

    expect(genRes.status).toBe(200);
    expect(genRes.body.usedFallback).toBe(true);
    expect(genRes.body.outfits).toHaveLength(1);
    expect(genRes.body.outfits[0].hydratedItems).toHaveLength(2);
  });

  it('saves manual outfits, lists and deletes wear history, and enforces 48h recency guard', async () => {
    const top1 = await seedGarment({ name: 'Olive Tee', category: 'top', color: 'olive' });
    const top2 = await seedGarment({ name: 'Cream Shirt', category: 'top', color: 'cream' });
    const bot1 = await seedGarment({ name: 'Black Jeans', category: 'bottom', color: 'black' });
    const bot2 = await seedGarment({ name: 'Tan Chinos', category: 'bottom', color: 'tan' });
    const shoe1 = await seedGarment({ name: 'Sneakers', category: 'footwear', color: 'white' });
    await seedGarment({ name: 'Loafers', category: 'footwear', color: 'brown' });

    // Save a manual outfit
    const manualSave = await request(app)
      .post('/api/v1/outfits')
      .set('Authorization', authHeader)
      .send({
        name: 'Custom Weekend Fit',
        occasion: 'Hangout',
        source: 'manual',
        items: [
          { itemId: String(top1._id), slot: 'top' },
          { itemId: String(bot1._id), slot: 'bottom' },
          { itemId: String(shoe1._id), slot: 'footwear' },
        ],
        stylistNote: 'Manually styled for Hangout.',
        isFavorite: true,
        rating: 1,
      });
    expect(manualSave.status).toBe(201);
    const manualId = manualSave.body.outfit.id as string;

    // Log wear
    const wearRes = await request(app)
      .post(`/api/v1/outfits/${manualId}/wear`)
      .set('Authorization', authHeader);
    expect(wearRes.status).toBe(200);

    // Also add an un-favorited recent wear log to verify recency guard independently of isFavorite
    const { computeItemSignature } = await import('@dripos/shared');
    const recentSig = computeItemSignature([
      String(top2._id),
      String(bot2._id),
      String(shoe1._id),
    ]);
    await WearLogModel.create({
      ownerId: env.PERSONAL_OWNER_ID,
      itemIds: [top2._id, bot2._id, shoe1._id],
      occasion: 'Yesterday Fit',
      wornAt: new Date(),
    });

    await request(app)
      .post('/api/v1/outfits/generate')
      .set('Authorization', authHeader)
      .send({ occasion: 'Casual', count: 2 });
    expect(stubProvider.lastBlocked).toContain(recentSig);

    // List wear history
    const historyRes = await request(app)
      .get('/api/v1/outfits/wear-history?limit=10')
      .set('Authorization', authHeader);
    expect(historyRes.status).toBe(200);
    expect(historyRes.body.total).toBe(2);
    expect(historyRes.body.logs[0].hydratedItems.length).toBeGreaterThanOrEqual(2);

    const firstLogId = historyRes.body.logs[0].id as string;
    const delLogRes = await request(app)
      .delete(`/api/v1/outfits/wear-history/${firstLogId}`)
      .set('Authorization', authHeader);
    expect(delLogRes.status).toBe(204);

    const afterDel = await request(app)
      .get('/api/v1/outfits/wear-history?limit=10')
      .set('Authorization', authHeader);
    expect(afterDel.body.total).toBe(1);
  });
});

