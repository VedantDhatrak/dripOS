import { z } from 'zod';

export const AllowedImageMimeTypeSchema = z.enum([
  'image/jpeg',
  'image/png',
  'image/webp',
]);
export type AllowedImageMimeType = z.infer<typeof AllowedImageMimeTypeSchema>;

export const MediaVariantSchema = z.enum(['original', 'thumb', 'cutout']);
export type MediaVariant = z.infer<typeof MediaVariantSchema>;

export const UploadMediaResponseSchema = z.object({
  mediaId: z.string().min(1),
  mimeType: AllowedImageMimeTypeSchema,
  sizeBytes: z.number().int().positive(),
  originalUrl: z.string().min(1),
  thumbnailUrl: z.string().min(1),
});
export type UploadMediaResponse = z.infer<typeof UploadMediaResponseSchema>;
