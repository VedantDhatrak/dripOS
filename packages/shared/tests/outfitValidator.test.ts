import { describe, expect, it } from 'vitest';
import {
  computeItemSignature,
  validateOutfitDraft,
  type CandidateGarment,
  type GeneratedOutfitDraft,
} from '../src';

const candidates = new Map<string, CandidateGarment>([
  ['top-1', { id: 'top-1', category: 'top' }],
  ['bot-1', { id: 'bot-1', category: 'bottom' }],
  ['shoe-1', { id: 'shoe-1', category: 'footwear' }],
  ['one-1', { id: 'one-1', category: 'one_piece' }],
  ['coat-1', { id: 'coat-1', category: 'outerwear' }],
]);

describe('computeItemSignature', () => {
  it('normalizes order and deduplicates IDs', () => {
    expect(computeItemSignature(['shoe-1', 'top-1', 'bot-1'])).toBe(
      'bot-1|shoe-1|top-1'
    );
    expect(computeItemSignature(['top-1', 'bot-1', 'shoe-1', 'top-1'])).toBe(
      'bot-1|shoe-1|top-1'
    );
  });
});

describe('validateOutfitDraft', () => {
  it('accepts a valid top + bottom + footwear + outerwear combo', () => {
    const draft: GeneratedOutfitDraft = {
      name: 'Smart Casual',
      occasion: 'Office',
      items: [
        { itemId: 'top-1', slot: 'top' },
        { itemId: 'bot-1', slot: 'bottom' },
        { itemId: 'shoe-1', slot: 'footwear' },
        { itemId: 'coat-1', slot: 'outerwear' },
      ],
      stylistNote: 'Clean neutral layering.',
    };

    const result = validateOutfitDraft(draft, candidates);
    expect(result.valid).toBe(true);
    expect(result.reasons).toEqual([]);
  });

  it('accepts a valid one_piece + footwear combo', () => {
    const draft: GeneratedOutfitDraft = {
      name: 'Festive Kurta Fit',
      occasion: 'Dinner',
      items: [
        { itemId: 'one-1', slot: 'one_piece' },
        { itemId: 'shoe-1', slot: 'footwear' },
      ],
      stylistNote: 'Balanced ethnic silhouette.',
    };

    const result = validateOutfitDraft(draft, candidates);
    expect(result.valid).toBe(true);
  });

  it('rejects unknown item IDs, duplicate items, and missing footwear', () => {
    const draft: GeneratedOutfitDraft = {
      name: 'Broken Fit',
      occasion: 'Casual',
      items: [
        { itemId: 'top-1', slot: 'top' },
        { itemId: 'top-1', slot: 'top' },
        { itemId: 'ghost-99', slot: 'bottom' },
      ],
      stylistNote: 'Invalid.',
    };

    const result = validateOutfitDraft(draft, candidates);
    expect(result.valid).toBe(false);
    expect(result.reasons.length).toBeGreaterThanOrEqual(3);
  });

  it('rejects blocked or previously disliked outfit signatures', () => {
    const draft: GeneratedOutfitDraft = {
      name: 'Repeated Fit',
      occasion: 'Casual',
      items: [
        { itemId: 'top-1', slot: 'top' },
        { itemId: 'bot-1', slot: 'bottom' },
        { itemId: 'shoe-1', slot: 'footwear' },
      ],
      stylistNote: 'Seen before.',
    };

    const blocked = new Set([computeItemSignature(['top-1', 'bot-1', 'shoe-1'])]);
    const result = validateOutfitDraft(draft, candidates, blocked);
    expect(result.valid).toBe(false);
    expect(result.reasons[0]).toContain('Duplicate or disliked');
  });

  it('allows top + bottom without footwear when requireFootwear is false', () => {
    const draft: GeneratedOutfitDraft = {
      name: 'Minimal Closet Fit',
      occasion: 'Everyday',
      items: [
        { itemId: 'top-1', slot: 'top' },
        { itemId: 'bot-1', slot: 'bottom' },
      ],
      stylistNote: 'Clean top + bottom pairing.',
    };

    const strictResult = validateOutfitDraft(draft, candidates);
    expect(strictResult.valid).toBe(false);

    const flexibleResult = validateOutfitDraft(draft, candidates, new Set(), {
      requireFootwear: false,
    });
    expect(flexibleResult.valid).toBe(true);
  });
});

