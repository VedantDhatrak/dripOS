import { Router } from 'express';
import { GapAnalysisQuerySchema } from '@dripos/shared';
import { getOwnerId } from '../../middleware/auth';
import { aiEndpointLimiter } from '../../middleware/rateLimit';
import { validateRequest } from '../../middleware/validate';
import type { InsightsService } from './insights.service';

export function createInsightsRouter(insightsService: InsightsService): Router {
  const router = Router();

  router.get('/stats', async (req, res, next) => {
    try {
      const ownerId = getOwnerId(req);
      const stats = await insightsService.getStats(ownerId);
      res.status(200).json({ stats });
    } catch (err) {
      next(err);
    }
  });

  router.get(
    '/gap-analysis',
    aiEndpointLimiter,
    validateRequest({ query: GapAnalysisQuerySchema }),
    async (req, res, next) => {
      try {
        const ownerId = getOwnerId(req);
        const query = req.query as unknown as ReturnType<
          typeof GapAnalysisQuerySchema.parse
        >;
        const result = await insightsService.getGapAnalysis(
          ownerId,
          query.refresh
        );
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}

