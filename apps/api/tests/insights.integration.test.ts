import { MongoMemoryServer } from 'mongodb-memory-server';
import sharp from 'sharp';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { connectDatabase, disconnectDatabase } from '../src/config/db';
import { env } from '../src/config/env';
import { ClothingItemModel } from '../src/models/clothingItem.model';
import { MediaAssetModel } from '../src/models/mediaAsset.model';
import { OutfitModel } from '../src/models/outfit.model';
import { WardrobeGapReportModel } from '../src/models/wardrobeGapReport.model';
import { MockAIProvider } from '../src/modules/ai/mockProvider';
import {
  extractProductMetadata,
  normalizeProductUrl,
} from '../src/modules/items/urlIngestor';

describe('Phase 3 Insights & URL Ingestion', () => {
  let mongoServer: MongoMemoryServer;
  const authHeader = `Bearer ${env.API_SECRET_TOKEN}`;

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
      OutfitModel.deleteMany({}),
      WardrobeGapReportModel.deleteMany({}),
    ]);
  });

  it('extracts JSON-LD Product and OpenGraph metadata accurately', () => {
    const html = `
      <html>
        <head>
          <meta property="og:image" content="/images/fallback.jpg" />
          <script type="application/ld+json">
            {
              "@context": "https://schema.org",
              "@type": "Product",
              "name": "Linen Mandarin Collar Shirt",
              "brand": { "@type": "Brand", "name": "Fabindia" },
              "image": ["https://cdn.example.com/shirt.jpg"]
            }
          </script>
        </head>
      </html>
    `;
    const meta = extractProductMetadata(html, 'https://shop.example.com/p/123');
    expect(meta.title).toBe('Linen Mandarin Collar Shirt');
    expect(meta.brand).toBe('Fabindia');
    expect(meta.imageUrl).toBe('https://cdn.example.com/shirt.jpg');
  });

  it('unwraps dl.flipkart.com/dlhttp://m.flipkart.com app share links to www.flipkart.com', () => {
    const raw =
      'https://dl.flipkart.com/dlhttp://m.flipkart.com/poshax-men-cargos/p/itm005b2d052bcca?pid=CRGH8XTK5GFWAPGH';
    expect(normalizeProductUrl(raw)).toBe(
      'https://www.flipkart.com/poshax-men-cargos/p/itm005b2d052bcca?pid=CRGH8XTK5GFWAPGH'
    );
  });

  it('computes closet stats and caches wardrobe gap reports by wardrobeVersionHash', async () => {
    const provider = new MockAIProvider();
    const gapSpy = vi.spyOn(provider, 'analyzeWardrobeGaps');
    const app = createApp({ aiProvider: provider });

    await ClothingItemModel.create([
      {
        ownerId: env.PERSONAL_OWNER_ID,
        name: 'White Tee',
        status: 'active',
        source: { type: 'camera' },
        media: { mediaId: 'm1', originalUrl: '/api/v1/media/m1' },
        category: 'top',
        subCategory: 't_shirt',
        tags: {
          primaryColor: 'white',
          pattern: 'solid',
          fit: 'regular',
          fabricGuess: 'cotton',
          formalityLevel: 2,
          seasons: ['all_season'],
          styleVibes: ['casual'],
          aiSummary: 'Basic white tee.',
        },
        userVerified: true,
        ingestion: { state: 'ready', cutoutState: 'skipped' },
        usage: { pairedCountSaved: 1, wornCount: 2 },
      },
      {
        ownerId: env.PERSONAL_OWNER_ID,
        name: 'Unpaired Olive Jacket',
        status: 'active',
        source: { type: 'gallery' },
        media: { mediaId: 'm2', originalUrl: '/api/v1/media/m2' },
        category: 'outerwear',
        subCategory: 'jacket',
        tags: {
          primaryColor: 'olive',
          pattern: 'solid',
          fit: 'relaxed',
          fabricGuess: 'cotton',
          formalityLevel: 3,
          seasons: ['winter'],
          styleVibes: ['smart_casual'],
          aiSummary: 'Olive jacket.',
        },
        userVerified: true,
        ingestion: { state: 'ready', cutoutState: 'skipped' },
        usage: { pairedCountSaved: 0, wornCount: 0 },
      },
    ]);

    const statsRes = await request(app)
      .get('/api/v1/insights/stats')
      .set('Authorization', authHeader);

    expect(statsRes.status).toBe(200);
    expect(statsRes.body.stats.totalActive).toBe(2);
    expect(statsRes.body.stats.unpairedCount).toBe(1);
    expect(statsRes.body.stats.utilizationPercent).toBe(50);
    expect(statsRes.body.stats.neglectedItems[0].name).toBe('Unpaired Olive Jacket');

    const firstGap = await request(app)
      .get('/api/v1/insights/gap-analysis')
      .set('Authorization', authHeader);
    expect(firstGap.status).toBe(200);
    expect(firstGap.body.cached).toBe(false);
    expect(firstGap.body.report.suggestions.length).toBeGreaterThanOrEqual(1);
    expect(gapSpy).toHaveBeenCalledTimes(1);

    const secondGap = await request(app)
      .get('/api/v1/insights/gap-analysis')
      .set('Authorization', authHeader);
    expect(secondGap.status).toBe(200);
    expect(secondGap.body.cached).toBe(true);
    expect(gapSpy).toHaveBeenCalledTimes(1);

    // Updating an item's wear/updatedAt should still return the cached report until refresh=true
    await ClothingItemModel.updateOne(
      { ownerId: env.PERSONAL_OWNER_ID, name: 'White Tee' },
      { $inc: { 'usage.wornCount': 1 } }
    );
    const afterWearGap = await request(app)
      .get('/api/v1/insights/gap-analysis')
      .set('Authorization', authHeader);
    expect(afterWearGap.status).toBe(200);
    expect(afterWearGap.body.cached).toBe(true);
    expect(gapSpy).toHaveBeenCalledTimes(1);

    const refreshedGap = await request(app)
      .get('/api/v1/insights/gap-analysis?refresh=true')
      .set('Authorization', authHeader);
    expect(refreshedGap.status).toBe(200);
    expect(refreshedGap.body.cached).toBe(false);
    expect(gapSpy).toHaveBeenCalledTimes(2);
  });

  it('imports a product URL cleanly and falls back gracefully on 403 anti-bot blocks or private URLs', async () => {
    const pngBuffer = await sharp({
      create: {
        width: 32,
        height: 32,
        channels: 3,
        background: { r: 20, g: 120, b: 80 },
      },
    })
      .png()
      .toBuffer();

    const mockFetch = vi.fn(async (input: string | URL) => {
      const url = String(input);
      if (url === 'https://shop.example.com/item-ok') {
        return new Response(
          '<meta property="og:title" content="Olive Overshirt"><meta property="og:image" content="https://cdn.example.com/img.png">',
          { status: 200, headers: { 'content-type': 'text/html' } }
        );
      }
      if (url === 'https://cdn.example.com/img.png') {
        return new Response(new Uint8Array(pngBuffer), {
          status: 200,
          headers: { 'content-type': 'image/png' },
        });
      }
      return new Response('Forbidden', { status: 403 });
    }) as unknown as typeof fetch;

    const app = createApp({
      aiProvider: new MockAIProvider(),
      fetchFn: mockFetch,
    });

    const ssrfRes = await request(app)
      .post('/api/v1/items/ingest-url')
      .set('Authorization', authHeader)
      .send({ url: 'http://127.0.0.1:4000/secret' });
    expect(ssrfRes.status).toBe(400);
    expect(ssrfRes.body.error).toBe('BLOCKED_URL_HOST');

    const blockedRes = await request(app)
      .post('/api/v1/items/ingest-url')
      .set('Authorization', authHeader)
      .send({ url: 'https://myntra.example.com/blocked' });
    expect(blockedRes.status).toBe(200);
    expect(blockedRes.body.status).toBe('blocked_or_no_image');

    const okRes = await request(app)
      .post('/api/v1/items/ingest-url')
      .set('Authorization', authHeader)
      .send({ url: 'https://shop.example.com/item-ok' });
    expect(okRes.status).toBe(201);
    expect(okRes.body.status).toBe('imported');
    expect(okRes.body.item.name).toBe('Olive Overshirt');
    expect(okRes.body.item.source.type).toBe('url');
  });

  it('retries with link-preview headers when browser profile gets 403', async () => {
    const pngBuffer = await sharp({
      create: {
        width: 24,
        height: 24,
        channels: 3,
        background: { r: 80, g: 80, b: 200 },
      },
    })
      .png()
      .toBuffer();

    const mockFetch = vi.fn(async (input: string | URL, init?: RequestInit) => {
      const url = String(input);
      const headers = (init?.headers ?? {}) as Record<string, string>;
      if (url === 'https://shop.example.com/preview-only') {
        if (headers['User-Agent']?.includes('WhatsApp')) {
          return new Response(
            '<meta property="og:title" content="Indigo Denim Jacket"><meta property="og:image" content="https://cdn.example.com/denim.png">',
            { status: 200, headers: { 'content-type': 'text/html' } }
          );
        }
        return new Response('Forbidden', { status: 403 });
      }
      if (url === 'https://cdn.example.com/denim.png') {
        return new Response(new Uint8Array(pngBuffer), {
          status: 200,
          headers: { 'content-type': 'image/png' },
        });
      }
      return new Response('Not Found', { status: 404 });
    }) as unknown as typeof fetch;

    const app = createApp({
      aiProvider: new MockAIProvider(),
      fetchFn: mockFetch,
    });

    const res = await request(app)
      .post('/api/v1/items/ingest-url')
      .set('Authorization', authHeader)
      .send({ url: 'https://shop.example.com/preview-only' });

    expect(res.status).toBe(201);
    expect(res.body.status).toBe('imported');
    expect(res.body.item.name).toBe('Indigo Denim Jacket');
  });

  it('falls back to cookie-preserving redirect loop when direct fetch profiles fail', async () => {
    const pngBuffer = await sharp({
      create: {
        width: 24,
        height: 24,
        channels: 3,
        background: { r: 160, g: 60, b: 60 },
      },
    })
      .png()
      .toBuffer();

    const mockFetch = vi.fn(async (input: string | URL, init?: RequestInit) => {
      const url = String(input);
      const headers = (init?.headers ?? {}) as Record<string, string>;

      if (url === 'https://dl.shop.example.com/s/short123') {
        if (init?.redirect === 'manual') {
          return new Response(null, {
            status: 302,
            headers: {
              location: 'https://www.shop.example.com/p/kurta-1',
              'set-cookie': 'edge_session=abc123; Path=/; HttpOnly',
            },
          });
        }
        return new Response('Not Found', { status: 404 });
      }

      if (url === 'https://www.shop.example.com/p/kurta-1') {
        if (headers.Cookie?.includes('edge_session=abc123')) {
          return new Response(
            '<meta property="og:title" content="Maroon Cotton Kurta"><meta property="og:image" content="https://cdn.shop.example.com/kurta.png">',
            { status: 200, headers: { 'content-type': 'text/html' } }
          );
        }
        return new Response('Missing cookie', { status: 404 });
      }

      if (url === 'https://cdn.shop.example.com/kurta.png') {
        return new Response(new Uint8Array(pngBuffer), {
          status: 200,
          headers: { 'content-type': 'image/png' },
        });
      }

      return new Response('Not Found', { status: 404 });
    }) as unknown as typeof fetch;

    const app = createApp({
      aiProvider: new MockAIProvider(),
      fetchFn: mockFetch,
    });

    const res = await request(app)
      .post('/api/v1/items/ingest-url')
      .set('Authorization', authHeader)
      .send({ url: 'https://dl.shop.example.com/s/short123' });

    expect(res.status).toBe(201);
    expect(res.body.status).toBe('imported');
    expect(res.body.item.name).toBe('Maroon Cotton Kurta');
  });
});

