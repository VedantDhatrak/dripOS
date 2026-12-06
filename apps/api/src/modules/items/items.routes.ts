import { Router } from 'express';
import {
  CreateClothingItemInputSchema,
  IngestUrlInputSchema,
  ListItemsQuerySchema,
  UpdateClothingItemInputSchema,
} from '@dripos/shared';
import { getOwnerId } from '../../middleware/auth';
import { aiEndpointLimiter } from '../../middleware/rateLimit';
import { validateRequest } from '../../middleware/validate';
import type { MediaStore } from '../media/storageProvider';
import type { ItemsService } from './items.service';
import { ingestProductUrl, type FetchLike } from './urlIngestor';

export function createItemsRouter(
  itemsService: ItemsService,
  mediaStore?: MediaStore,
  fetchFn?: FetchLike
): Router {
  const router = Router();

  if (mediaStore) {
    router.post(
      '/ingest-url',
      aiEndpointLimiter,
      validateRequest({ body: IngestUrlInputSchema }),
      async (req, res, next) => {
        try {
          const ownerId = getOwnerId(req);
          const result = await ingestProductUrl(
            ownerId,
            req.body.url,
            mediaStore,
            itemsService,
            fetchFn
          );
          res.status(result.status === 'imported' ? 201 : 200).json(result);
        } catch (err) {
          next(err);
        }
      }
    );
  }

  router.post(
    '/',
    aiEndpointLimiter,
    validateRequest({ body: CreateClothingItemInputSchema }),
    async (req, res, next) => {
      try {
        const ownerId = getOwnerId(req);
        const item = await itemsService.createItem(ownerId, req.body);
        res.status(202).json({ item });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post('/cutouts/backfill', aiEndpointLimiter, async (req, res, next) => {
    try {
      const ownerId = getOwnerId(req);
      const result = await itemsService.backfillMissingCutouts(ownerId);
      res.status(202).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get(
    '/',
    validateRequest({ query: ListItemsQuerySchema }),
    async (req, res, next) => {
      try {
        const ownerId = getOwnerId(req);
        const result = await itemsService.listItems(
          ownerId,
          req.query as unknown as ReturnType<typeof ListItemsQuerySchema.parse>
        );
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post('/cutouts/backfill', aiEndpointLimiter, async (req, res, next) => {
    try {
      const ownerId = getOwnerId(req);
      const result = await itemsService.backfillMissingCutouts(ownerId);
      res.status(202).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', async (req, res, next) => {
    try {
      const ownerId = getOwnerId(req);
      const item = await itemsService.getItem(ownerId, String(req.params.id));
      res.status(200).json({ item });
    } catch (err) {
      next(err);
    }
  });

  router.patch(
    '/:id',
    validateRequest({ body: UpdateClothingItemInputSchema }),
    async (req, res, next) => {
      try {
        const ownerId = getOwnerId(req);
        const item = await itemsService.updateItem(
          ownerId,
          String(req.params.id),
          req.body
        );
        res.status(200).json({ item });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post('/:id/retag', aiEndpointLimiter, async (req, res, next) => {
    try {
      const ownerId = getOwnerId(req);
      const item = await itemsService.retagItem(ownerId, String(req.params.id));
      res.status(202).json({ item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/cutout', aiEndpointLimiter, async (req, res, next) => {
    try {
      const ownerId = getOwnerId(req);
      const item = await itemsService.generateCutoutForItem(
        ownerId,
        String(req.params.id)
      );
      res.status(202).json({ item });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id', async (req, res, next) => {
    try {
      const ownerId = getOwnerId(req);
      await itemsService.deleteItem(ownerId, String(req.params.id));
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  });

  return router;
}
