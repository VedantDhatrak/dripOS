import type {
  HydratedOutfitItem,
  OutfitSlotItem,
  PopulatedOutfit,
} from '@dripos/shared';
import type { ClothingItemDocument } from '../../models/clothingItem.model';
import type { OutfitDocument } from '../../models/outfit.model';
import type { CompactGarmentContext } from '../ai/aiProvider';

export function toCompactGarmentContext(
  doc: ClothingItemDocument
): CompactGarmentContext {
  return {
    id: String(doc._id),
    cat: doc.category,
    sub: doc.subCategory,
    c1: doc.tags.primaryColor,
    c2: doc.tags.secondaryColor,
    pat: doc.tags.pattern,
    fit: doc.tags.fit,
    fab: doc.tags.fabricGuess,
    form: doc.tags.formalityLevel,
    seas: [...doc.tags.seasons],
    vibe: [...doc.tags.styleVibes],
    saved: doc.usage.pairedCountSaved,
    worn: doc.usage.wornCount,
  };
}

export function toHydratedOutfitItem(
  doc: ClothingItemDocument,
  slot: OutfitSlotItem['slot']
): HydratedOutfitItem {
  return {
    itemId: String(doc._id),
    slot,
    name: doc.name,
    category: doc.category,
    subCategory: doc.subCategory,
    primaryColor: doc.tags.primaryColor,
    cutoutUrl: doc.media.cutoutUrl,
    thumbnailUrl: doc.media.thumbnailUrl,
    originalUrl: doc.media.originalUrl,
    status: doc.status,
  };
}

export function toPopulatedOutfitDto(
  doc: OutfitDocument,
  itemsById: ReadonlyMap<string, ClothingItemDocument>
): PopulatedOutfit {
  const items: OutfitSlotItem[] = doc.items.map((entry) => ({
    itemId: String(entry.itemId),
    slot: entry.slot,
  }));

  const hydratedItems: HydratedOutfitItem[] = [];
  for (const entry of items) {
    const garment = itemsById.get(entry.itemId);
    if (garment) {
      hydratedItems.push(toHydratedOutfitItem(garment, entry.slot));
    }
  }

  return {
    id: String(doc._id),
    ownerId: doc.ownerId,
    name: doc.name,
    occasion: doc.occasion,
    weatherContext: doc.weatherContext,
    source: doc.source,
    items,
    itemSignature: doc.itemSignature,
    stylistNote: doc.stylistNote,
    colorHarmonyNote: doc.colorHarmonyNote,
    isFavorite: doc.isFavorite,
    rating: doc.rating,
    wornCount: doc.wornCount,
    lastWornAt: doc.lastWornAt
      ? new Date(doc.lastWornAt).toISOString()
      : undefined,
    createdAt: new Date(doc.createdAt).toISOString(),
    updatedAt: new Date(doc.updatedAt).toISOString(),
    hydratedItems,
  };
}

