import type { GarmentCategory } from '../enums';
import type { GeneratedOutfitDraft } from '../outfit';

export interface CandidateGarment {
  id: string;
  category: GarmentCategory;
}

export interface OutfitValidationResult {
  valid: boolean;
  signature: string;
  reasons: string[];
}

/**
 * Produces a deterministic, order-independent signature for a set of garment IDs
 * so duplicate or previously disliked combinations can be suppressed.
 */
export function computeItemSignature(itemIds: readonly string[]): string {
  return [...new Set(itemIds)].sort().join('|');
}

export interface OutfitValidationOptions {
  requireFootwear?: boolean;
  requiredAnchorIds?: readonly string[];
  maxOuterwear?: number;
  maxAccessories?: number;
}

/**
 * Validates an AI-generated outfit draft against real wardrobe inventory,
 * slot composition rules, and blocked (saved/disliked) outfit signatures.
 */
export function validateOutfitDraft(
  draft: GeneratedOutfitDraft,
  candidatesById: ReadonlyMap<string, CandidateGarment>,
  blockedSignatures: ReadonlySet<string> = new Set(),
  options: OutfitValidationOptions = {}
): OutfitValidationResult {
  const requireFootwear = options.requireFootwear ?? true;
  const maxOuterwear = options.maxOuterwear ?? 1;
  const maxAccessories = options.maxAccessories ?? 2;
  const reasons: string[] = [];
  const seenIds = new Set<string>();
  const slotCounts: Record<GarmentCategory, number> = {
    top: 0,
    bottom: 0,
    footwear: 0,
    outerwear: 0,
    one_piece: 0,
    accessory: 0,
  };

  for (const entry of draft.items) {
    if (seenIds.has(entry.itemId)) {
      reasons.push(`Duplicate itemId: ${entry.itemId}`);
      continue;
    }
    seenIds.add(entry.itemId);

    const candidate = candidatesById.get(entry.itemId);
    if (!candidate) {
      reasons.push(`Unknown or unavailable itemId: ${entry.itemId}`);
      continue;
    }

    if (candidate.category !== entry.slot) {
      reasons.push(
        `Slot mismatch for ${entry.itemId}: expected ${candidate.category}, got ${entry.slot}`
      );
      continue;
    }

    slotCounts[entry.slot] += 1;
  }

  if (requireFootwear && slotCounts.footwear !== 1) {
    reasons.push('Outfit must include exactly 1 footwear item');
  } else if (!requireFootwear && slotCounts.footwear > 1) {
    reasons.push('Outfit cannot include more than 1 footwear item');
  }

  const hasStandardBase =
    slotCounts.top === 1 && slotCounts.bottom === 1 && slotCounts.one_piece === 0;
  const hasOnePieceBase =
    slotCounts.one_piece === 1 && slotCounts.top === 0 && slotCounts.bottom === 0;

  if (!hasStandardBase && !hasOnePieceBase) {
    reasons.push(
      'Outfit must include either (1 top + 1 bottom) or (1 one_piece)'
    );
  }

  if (slotCounts.outerwear > maxOuterwear) {
    reasons.push(`Outfit cannot include more than ${maxOuterwear} outerwear item(s)`);
  }

  if (slotCounts.accessory > maxAccessories) {
    reasons.push(`Outfit cannot include more than ${maxAccessories} accessory item(s)`);
  }

  if (options.requiredAnchorIds && options.requiredAnchorIds.length > 0) {
    const includesAnchor = options.requiredAnchorIds.some((id) =>
      seenIds.has(id)
    );
    if (!includesAnchor) {
      reasons.push('Outfit must include at least one pinned anchor item');
    }
  }

  const signature = computeItemSignature([...seenIds]);
  if (seenIds.size > 0 && blockedSignatures.has(signature)) {
    reasons.push(`Duplicate or disliked outfit signature: ${signature}`);
  }

  return {
    valid: reasons.length === 0,
    signature,
    reasons,
  };
}

