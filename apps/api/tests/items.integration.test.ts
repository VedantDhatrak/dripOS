import { MongoMemoryServer } from 'mongodb-memory-server';
import sharp from 'sharp';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { connectDatabase, disconnectDatabase } from '../src/config/db';
import { env } from '../src/config/env';
import { ClothingItemModel } from '../src/models/clothingItem.model';
import { MediaAssetModel } from '../src/models/mediaAsset.model';
import { MockAIProvider } from '../src/modules/ai/mockProvider';

async function createSamplePngBuffer(): Promise<Buffer> {
  return sharp({
    create: {
      width: 64,
      height: 64,
      channels: 3,
      background: { r: 40, g: 80, b: 140 },
    },
  })
    .png()
    .toBuffer();
}

async function waitForItemReady(
  app: ReturnType<typeof createApp>,
  itemId: string,
  authHeader: string
) {
  for (let attempt = 0; attempt < 25; attempt++) {
    const res = await request(app)
      .get(`/api/v1/items/${itemId}`)
      .set('Authorization', authHeader);
    if (res.body.item?.ingestion?.state === 'ready') {
      return res.body.item;
    }
    await new Promise((r) => setTimeout(r, 40));
  }
  throw new Error(`Timed out waiting for item ${itemId} ingestion to finish`);
}

async function waitForCutoutReady(
  app: ReturnType<typeof createApp>,
  itemId: string,
  authHeader: string
) {
  for (let attempt = 0; attempt < 25; attempt++) {
    const res = await request(app)
      .get(`/api/v1/items/${itemId}`)
      .set('Authorization', authHeader);
    if (res.body.item?.ingestion?.cutoutState === 'ready') {
      return res.body.item;
    }
    await new Promise((r) => setTimeout(r, 40));
  }
  throw new Error(`Timed out waiting for item ${itemId} cutout to finish`);
}

describe('Phase 1 Media & Items Integration', () => {
  let mongoServer: MongoMemoryServer;
  const authHeader = `Bearer ${env.API_SECRET_TOKEN}`;
  const app = createApp({ aiProvider: new MockAIProvider() });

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
      MediaAssetModel.deleteMany({}),
    ]);
  });

  it('uploads compressed WebP + thumbnail to MongoDB, tags via AI, filters, updates, and deletes cleanly', async () => {
    const pngBuffer = await createSamplePngBuffer();

    const uploadRes = await request(app)
      .post('/api/v1/media/upload')
      .set('Authorization', authHeader)
      .attach('image', pngBuffer, {
        filename: 'shirt.png',
        contentType: 'image/png',
      });

    expect(uploadRes.status).toBe(201);
    expect(uploadRes.body.mimeType).toBe('image/webp');
    expect(uploadRes.body.mediaId).toBeTruthy();

    const mediaId = uploadRes.body.mediaId as string;

    const getOrig = await request(app)
      .get(`/api/v1/media/${mediaId}`)
      .set('Authorization', authHeader);
    expect(getOrig.status).toBe(200);
    expect(getOrig.headers['content-type']).toContain('image/webp');
    expect(Buffer.isBuffer(getOrig.body)).toBe(true);
    expect(getOrig.body.length).toBeGreaterThan(20);
    expect(getOrig.body.subarray(0, 4).toString('ascii')).toBe('RIFF');

    const getThumb = await request(app)
      .get(`/api/v1/media/${mediaId}?variant=thumb`)
      .set('Authorization', authHeader);
    expect(getThumb.status).toBe(200);
    expect(getThumb.headers['content-type']).toContain('image/webp');
    expect(getThumb.body.length).toBeGreaterThan(20);
    expect(getThumb.body.subarray(0, 4).toString('ascii')).toBe('RIFF');

    const createRes = await request(app)
      .post('/api/v1/items')
      .set('Authorization', authHeader)
      .send({
        mediaId,
        source: { type: 'camera' },
      });

    expect(createRes.status).toBe(202);
    expect(createRes.body.item.ingestion.state).toBe('processing');

    const itemId = createRes.body.item.id as string;
    const readyItem = await waitForItemReady(app, itemId, authHeader);
    expect(readyItem.name).toBe('Cotton Casual Top');
    expect(readyItem.category).toBe('top');
    expect(readyItem.tags.primaryColor).toBe('charcoal');
    expect(readyItem.ingestion.modelUsed).toBe('mock-fallback');

    const listRes = await request(app)
      .get('/api/v1/items?category=top&q=charcoal')
      .set('Authorization', authHeader);
    expect(listRes.status).toBe(200);
    expect(listRes.body.total).toBe(1);
    expect(listRes.body.items[0].id).toBe(itemId);

    const patchRes = await request(app)
      .patch(`/api/v1/items/${itemId}`)
      .set('Authorization', authHeader)
      .send({
        status: 'laundry',
        tags: { primaryColor: 'navy' },
      });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.item.status).toBe('laundry');
    expect(patchRes.body.item.tags.primaryColor).toBe('navy');
    expect(patchRes.body.item.userVerified).toBe(true);

    const deleteRes = await request(app)
      .delete(`/api/v1/items/${itemId}`)
      .set('Authorization', authHeader);
    expect(deleteRes.status).toBe(204);

    const missingMedia = await request(app)
      .get(`/api/v1/media/${mediaId}`)
      .set('Authorization', authHeader);
    expect(missingMedia.status).toBe(404);
  });

  it('rejects unsupported media MIME types cleanly', async () => {
    const res = await request(app)
      .post('/api/v1/media/upload')
      .set('Authorization', authHeader)
      .attach('image', Buffer.from('not-an-image'), {
        filename: 'notes.txt',
        contentType: 'text/plain',
      });

    expect(res.status).toBe(415);
    expect(res.body.error).toBe('UNSUPPORTED_MEDIA_TYPE');
  });

  it('generates trimmed WebP cutout on upload, supports disabled mode, and backfills existing items', async () => {
    const samplePng = await createSamplePngBuffer();

    // 1. Default test app uses MockBackgroundRemover
    const uploadRes = await request(app)
      .post('/api/v1/media/upload')
      .set('Authorization', authHeader)
      .attach('image', samplePng, {
        filename: 'tee.png',
        contentType: 'image/png',
      });
    expect(uploadRes.status).toBe(201);
    const mediaId = uploadRes.body.mediaId as string;

    const createRes = await request(app)
      .post('/api/v1/items')
      .set('Authorization', authHeader)
      .send({ mediaId, source: { type: 'camera' } });
    expect(createRes.status).toBe(202);

    const itemId = createRes.body.item.id as string;
    const withCutout = await waitForCutoutReady(app, itemId, authHeader);
    expect(withCutout.media.cutoutUrl).toMatch(
      new RegExp(`^/api/v1/media/${mediaId}\\?variant=cutout(&v=\\d+)?$`)
    );

    const getCutout = await request(app)
      .get(`/api/v1/media/${mediaId}?variant=cutout`)
      .set('Authorization', authHeader);
    expect(getCutout.status).toBe(200);
    expect(getCutout.headers['content-type']).toContain('image/webp');
    expect(getCutout.body.subarray(0, 4).toString('ascii')).toBe('RIFF');

    // 2. Disabled mode skips cutouts without breaking upload
    const disabledApp = createApp({
      aiProvider: new MockAIProvider(),
      cutoutProvider: null,
    });
    const skippedRes = await request(disabledApp)
      .post('/api/v1/items')
      .set('Authorization', authHeader)
      .send({ mediaId, source: { type: 'gallery' } });
    expect(skippedRes.status).toBe(202);
    expect(skippedRes.body.item.ingestion.cutoutState).toBe('skipped');
    const skippedItemId = skippedRes.body.item.id as string;

    // 3. Backfill on enabled app generates cutout for the skipped item
    const backfillRes = await request(app)
      .post('/api/v1/items/cutouts/backfill')
      .set('Authorization', authHeader);
    expect(backfillRes.status).toBe(202);
    expect(backfillRes.body.queued).toBe(1);

    const backfilled = await waitForCutoutReady(app, skippedItemId, authHeader);
    expect(backfilled.media.cutoutUrl).toMatch(
      new RegExp(`^/api/v1/media/${mediaId}\\?variant=cutout(&v=\\d+)?$`)
    );
  });
});

