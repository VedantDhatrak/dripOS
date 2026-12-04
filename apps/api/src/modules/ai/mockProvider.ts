import {
  computeItemSignature,
  type GapAnalysisSuggestion,
  type GeneratedOutfitDraft,
  type GenerateOutfitsInput,
  type VisionGarmentAnalysis,
} from '@dripos/shared';
import type {
  AIProvider,
  CompactGarmentContext,
  GarmentImageInput,
  TasteMemoryContext,
} from './aiProvider';

export class MockAIProvider implements AIProvider {
  readonly name = 'mock' as const;

  async analyzeGarmentImage(_image: GarmentImageInput): Promise<{
    analysis: VisionGarmentAnalysis;
    modelUsed: string;
  }> {
    return {
      analysis: {
        name: 'Cotton Casual Top',
        category: 'top',
        subCategory: 't_shirt',
        tags: {
          primaryColor: 'charcoal',
          pattern: 'solid',
          fit: 'regular',
          fabricGuess: 'cotton',
          formalityLevel: 2,
          seasons: ['all_season'],
          styleVibes: ['casual', 'minimalist'],
          aiSummary:
            'Versatile everyday cotton tee tagged with local mock fallback (set GEMINI_API_KEY for live Vision tagging).',
        },
      },
      modelUsed: 'mock-fallback',
    };
  }

  async generateOutfits(input: {
    request: GenerateOutfitsInput;
    candidates: CompactGarmentContext[];
    tasteMemory?: TasteMemoryContext;
    blockedSignatures?: string[];
    requireFootwear?: boolean;
  }): Promise<{ outfits: GeneratedOutfitDraft[]; modelUsed: string }> {
    const blocked = new Set(input.blockedSignatures ?? []);
    const requireFootwear = input.requireFootwear ?? true;
    const tops = input.candidates.filter((c) => c.cat === 'top');
    const bottoms = input.candidates.filter((c) => c.cat === 'bottom');
    const shoes = input.candidates.filter((c) => c.cat === 'footwear');
    const onePieces = input.candidates.filter((c) => c.cat === 'one_piece');
    const outerwear = input.candidates.filter((c) => c.cat === 'outerwear');

    const drafts: GeneratedOutfitDraft[] = [];
    const seen = new Set<string>(blocked);
    const shoeOptions: Array<CompactGarmentContext | null> =
      shoes.length > 0 ? shoes : requireFootwear ? [] : [null];

    for (const top of tops) {
      for (const bottom of bottoms) {
        for (const shoe of shoeOptions) {
          if (drafts.length >= input.request.count) break;
          const items: GeneratedOutfitDraft['items'] = [
            { itemId: top.id, slot: 'top' },
            { itemId: bottom.id, slot: 'bottom' },
          ];
          if (shoe) {
            items.push({ itemId: shoe.id, slot: 'footwear' });
          }
          if (outerwear[0] && drafts.length % 2 === 1) {
            items.push({ itemId: outerwear[0].id, slot: 'outerwear' });
          }

          const sig = computeItemSignature(items.map((i) => i.itemId));
          if (seen.has(sig)) continue;
          seen.add(sig);

          drafts.push({
            name: `${top.c1} & ${bottom.c1} Fit`,
            occasion: input.request.occasion ?? 'Casual everyday',
            items,
            stylistNote: shoe
              ? `Pairs your ${top.c1} ${top.sub} with ${bottom.c1} ${bottom.sub} and ${shoe.c1} ${shoe.sub}.`
              : `Pairs your ${top.c1} ${top.sub} with ${bottom.c1} ${bottom.sub}. Finish with clean sneakers or loafers.`,
            colorHarmonyNote: `${top.c1} balances cleanly with ${bottom.c1}.`,
          });
        }
      }
    }

    for (const piece of onePieces) {
      for (const shoe of shoes) {
        if (drafts.length >= input.request.count) break;
        const items: GeneratedOutfitDraft['items'] = [
          { itemId: piece.id, slot: 'one_piece' },
          { itemId: shoe.id, slot: 'footwear' },
        ];
        const sig = computeItemSignature(items.map((i) => i.itemId));
        if (seen.has(sig)) continue;
        seen.add(sig);

        drafts.push({
          name: `${piece.c1} One-Piece Look`,
          occasion: input.request.occasion ?? 'Effortless outing',
          items,
          stylistNote: `Clean single-piece silhouette anchored with ${shoe.c1} ${shoe.sub}.`,
        });
      }
    }

    return { outfits: drafts, modelUsed: 'mock-fallback' };
  }

  async analyzeWardrobeGaps(input: {
    wardrobe: CompactGarmentContext[];
  }): Promise<{ suggestions: GapAnalysisSuggestion[]; modelUsed: string }> {
    const allIds = input.wardrobe.slice(0, 4).map((w) => w.id);
    if (allIds.length === 0) {
      return { suggestions: [], modelUsed: 'mock-fallback' };
    }

    const hasShoes = input.wardrobe.some((w) => w.cat === 'footwear');
    const hasOuterwear = input.wardrobe.some((w) => w.cat === 'outerwear');
    const suggestions: GapAnalysisSuggestion[] = [];

    if (!hasShoes) {
      suggestions.push({
        title: 'Clean White Minimalist Sneakers',
        category: 'footwear',
        rationale:
          'You currently have no footwear logged; a neutral white sneaker pairs with every casual and smart-casual piece you own.',
        pairsWithItemIds: allIds,
        estimatedNewCombinations: Math.max(2, input.wardrobe.length),
      });
    }

    if (!hasOuterwear) {
      suggestions.push({
        title: 'Olive or Charcoal Cotton Overshirt',
        category: 'outerwear',
        rationale:
          'Adds an instant layering dimension over your existing tops and bottoms for cooler evenings.',
        pairsWithItemIds: allIds,
        estimatedNewCombinations: Math.max(2, Math.ceil(input.wardrobe.length / 2)),
      });
    }

    if (suggestions.length < 3) {
      suggestions.push({
        title: 'Tailored Beige Chinos',
        category: 'bottom',
        rationale:
          'Neutral earth-tone trousers bridge casual tees and formal shirts seamlessly.',
        pairsWithItemIds: allIds,
        estimatedNewCombinations: Math.max(2, input.wardrobe.length),
      });
    }

    return {
      suggestions: suggestions.slice(0, 3),
      modelUsed: 'mock-fallback',
    };
  }
}
