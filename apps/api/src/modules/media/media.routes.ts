import { Router } from 'express';
import multer from 'multer';
import {
  AllowedImageMimeTypeSchema,
  MediaVariantSchema,
} from '@dripos/shared';
import { env } from '../../config/env';
import { getOwnerId } from '../../middleware/auth';
import { AppError } from '../../middleware/errorHandler';
import type { MediaStore } from './storageProvider';
import { mongoMediaStore } from './mongoMediaStore';

export function createMediaRouter(store: MediaStore = mongoMediaStore): Router {
  const router = Router();

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: env.MAX_IMAGE_UPLOAD_BYTES,
      files: 1,
    },
  });

  router.post('/upload', upload.single('image'), async (req, res, next) => {
    try {
      const ownerId = getOwnerId(req);
      const file = req.file;
      if (!file) {
        throw new AppError(400, 'MISSING_FILE', 'Image file field "image" is required');
      }

      const parsedMime = AllowedImageMimeTypeSchema.safeParse(file.mimetype);
      if (!parsedMime.success) {
        throw new AppError(
          415,
          'UNSUPPORTED_MEDIA_TYPE',
          'Only JPEG, PNG, and WebP images are supported'
        );
      }

      const saved = await store.saveCompressedImage({
        ownerId,
        buffer: file.buffer,
        mimeType: parsedMime.data,
      });

      res.status(201).json(saved);
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', async (req, res, next) => {
    try {
      const ownerId = getOwnerId(req);
      const variantResult = MediaVariantSchema.safeParse(
        req.query.variant ?? 'original'
      );
      if (!variantResult.success) {
        throw new AppError(400, 'INVALID_VARIANT', 'Invalid media variant');
      }

      const binary = await store.getBinary(
        ownerId,
        String(req.params.id),
        variantResult.data
      );
      if (!binary || binary.buffer.byteLength === 0) {
        throw new AppError(404, 'MEDIA_NOT_FOUND', 'Media asset not found');
      }

      res.setHeader('Content-Type', binary.mimeType);
      res.setHeader('Content-Length', String(binary.buffer.byteLength));
      res.setHeader('Cache-Control', 'private, max-age=31536000, immutable');
      res.status(200).send(binary.buffer);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
