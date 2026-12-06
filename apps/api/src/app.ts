import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { requirePersonalAuth } from './middleware/auth';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { generalApiLimiter } from './middleware/rateLimit';
import { requestLogger } from './middleware/requestLogger';
import { getAIProvider } from './modules/ai';
import type { AIProvider } from './modules/ai/aiProvider';
import { createInsightsRouter } from './modules/insights/insights.routes';
import { InsightsService } from './modules/insights/insights.service';
import { createItemsRouter } from './modules/items/items.routes';
import { ItemsService } from './modules/items/items.service';
import type { FetchLike } from './modules/items/urlIngestor';
import { createMediaRouter } from './modules/media/media.routes';
import {
  getCutoutProvider,
  type BackgroundRemoverProvider,
} from './modules/media/cutoutProvider';
import { mongoMediaStore } from './modules/media/mongoMediaStore';
import type { MediaStore } from './modules/media/storageProvider';
import { createOutfitsRouter } from './modules/outfits/outfits.routes';
import { OutfitsService } from './modules/outfits/outfits.service';
import { healthRouter } from './routes/health';

export interface CreateAppOptions {
  mediaStore?: MediaStore;
  aiProvider?: AIProvider;
  cutoutProvider?: BackgroundRemoverProvider | null;
  fetchFn?: FetchLike;
}

export function createApp(options: CreateAppOptions = {}) {
  const app = express();

  const mediaStore = options.mediaStore ?? mongoMediaStore;
  const aiProvider = options.aiProvider ?? getAIProvider();
  const cutoutProvider =
    options.cutoutProvider === undefined
      ? getCutoutProvider()
      : options.cutoutProvider;
  const itemsService = new ItemsService(mediaStore, aiProvider, cutoutProvider);
  const outfitsService = new OutfitsService(aiProvider);
  const insightsService = new InsightsService(aiProvider);

  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN === '*' ? true : env.CORS_ORIGIN.split(','),
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(requestLogger);

  app.use('/health', healthRouter);

  const apiV1 = express.Router();
  apiV1.use(generalApiLimiter);
  apiV1.use(requirePersonalAuth);

  apiV1.get('/auth/verify', (req, res) => {
    res.status(200).json({
      authenticated: true,
      ownerId: (req as express.Request & { ownerId: string }).ownerId,
    });
  });

  apiV1.use('/media', createMediaRouter(mediaStore));
  apiV1.use('/items', createItemsRouter(itemsService, mediaStore, options.fetchFn));
  apiV1.use('/outfits', createOutfitsRouter(outfitsService));
  apiV1.use('/insights', createInsightsRouter(insightsService));

  app.use('/api/v1', apiV1);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
