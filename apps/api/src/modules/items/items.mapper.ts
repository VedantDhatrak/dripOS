import type { ClothingItem } from '@dripos/shared';
import type { ClothingItemDocument } from '../../models/clothingItem.model';

export function toClothingItemDto(
  doc: Pick<
    ClothingItemDocument,
    | '_id'
    | 'ownerId'
    | 'name'
    | 'brand'
    | 'status'
    | 'source'
    | 'media'
    | 'category'
    | 'subCategory'
    | 'tags'
    | 'userVerified'
    | 'ingestion'
    | 'usage'
    | 'createdAt'
    | 'updatedAt'
  >
): ClothingItem {
  return {
    id: String(doc._id),
    ownerId: doc.ownerId,
    name: doc.name,
    brand: doc.brand,
    status: doc.status,
    source: {
      type: doc.source.type,
      url: doc.source.url,
    },
    media: {
      mediaId: doc.media.mediaId,
      originalUrl: doc.media.originalUrl,
      cutoutUrl: doc.media.cutoutUrl,
      thumbnailUrl: doc.media.thumbnailUrl,
      dominantHex: doc.media.dominantHex,
    },
    category: doc.category,
    subCategory: doc.subCategory,
    tags: {
      primaryColor: doc.tags.primaryColor,
      secondaryColor: doc.tags.secondaryColor,
      pattern: doc.tags.pattern,
      fit: doc.tags.fit,
      fabricGuess: doc.tags.fabricGuess,
      formalityLevel: doc.tags.formalityLevel,
      seasons: [...doc.tags.seasons],
      styleVibes: [...doc.tags.styleVibes],
      aiSummary: doc.tags.aiSummary,
    },
    userVerified: doc.userVerified,
    ingestion: {
      state: doc.ingestion.state,
      cutoutState: doc.ingestion.cutoutState,
      error: doc.ingestion.error,
      modelUsed: doc.ingestion.modelUsed,
    },
    usage: {
      pairedCountSaved: doc.usage.pairedCountSaved,
      wornCount: doc.usage.wornCount,
      lastWornAt: doc.usage.lastWornAt
        ? new Date(doc.usage.lastWornAt).toISOString()
        : undefined,
      lastGeneratedAt: doc.usage.lastGeneratedAt
        ? new Date(doc.usage.lastGeneratedAt).toISOString()
        : undefined,
    },
    createdAt: new Date(doc.createdAt).toISOString(),
    updatedAt: new Date(doc.updatedAt).toISOString(),
  };
}

