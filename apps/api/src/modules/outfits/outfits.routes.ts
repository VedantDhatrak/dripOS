import { Router } from 'express';
import {
  CreateOutfitInputSchema,
  GenerateOutfitsInputSchema,
  ListOutfitsQuerySchema,
  OutfitFeedbackInputSchema,
} from '@dripos/shared';
import { getOwnerId } from '../../middleware/auth';
import { aiEndpointLimiter } from '../../middleware/rateLimit';
import { validateRequest } from '../../middleware/validate';
import type { OutfitsService } from './outfits.service';

export function createOutfitsRouter(outfitsService: OutfitsService): Router {
  const router = Router();

  router.post(
    '/generate',
    aiEndpointLimiter,
    validateRequest({ body: GenerateOutfitsInputSchema }),
    async (req, res, next) => {
      try {
        const ownerId = getOwnerId(req);
        const result = await outfitsService.generateOutfits(ownerId, req.body);
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/',
    validateRequest({ body: CreateOutfitInputSchema }),
    async (req, res, next) => {
      try {
        const ownerId = getOwnerId(req);
        const outfit = await outfitsService.saveOutfit(ownerId, req.body);
        res.status(201).json({ outfit });
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/',
    validateRequest({ query: ListOutfitsQuerySchema }),
    async (req, res, next) => {
      try {
        const ownerId = getOwnerId(req);
        const result = await outfitsService.listOutfits(
          ownerId,
          req.query as unknown as ReturnType<typeof ListOutfitsQuerySchema.parse>
        );
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/wear-history',
    async (req, res, next) => {
      try {
        const ownerId = getOwnerId(req);
        const rawLimit = Number(req.query.limit ?? 30);
        const limit = Number.isFinite(rawLimit) ? rawLimit : 30;
        const result = await outfitsService.listWearHistory(ownerId, limit);
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.delete('/wear-history/:logId', async (req, res, next) => {
    try {
      const ownerId = getOwnerId(req);
      await outfitsService.deleteWearLog(ownerId, String(req.params.logId));
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/wear', async (req, res, next) => {
    try {
      const ownerId = getOwnerId(req);
      const outfit = await outfitsService.logWear(ownerId, String(req.params.id));
      res.status(200).json({ outfit });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/:id/feedback',
    validateRequest({ body: OutfitFeedbackInputSchema }),
    async (req, res, next) => {
      try {
        const ownerId = getOwnerId(req);
        const outfit = await outfitsService.setFeedback(
          ownerId,
          String(req.params.id),
          req.body.rating
        );
        res.status(200).json({ outfit });
      } catch (err) {
        next(err);
      }
    }
  );

  router.delete('/:id', async (req, res, next) => {
    try {
      const ownerId = getOwnerId(req);
      await outfitsService.deleteOutfit(ownerId, String(req.params.id));
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  });

  return router;
}

