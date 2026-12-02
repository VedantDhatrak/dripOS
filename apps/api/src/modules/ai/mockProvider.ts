import type {
  GapAnalysisSuggestion,
  GeneratedOutfitDraft,
  GenerateOutfitsInput,
  VisionGarmentAnalysis,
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

  async generateOutfits(_input: {
    request: GenerateOutfitsInput;
    candidates: CompactGarmentContext[];
    tasteMemory?: TasteMemoryContext;
  }): Promise<{ outfits: GeneratedOutfitDraft[]; modelUsed: string }> {
    return { outfits: [], modelUsed: 'mock-fallback' };
  }

  async analyzeWardrobeGaps(_input: {
    wardrobe: CompactGarmentContext[];
  }): Promise<{ suggestions: GapAnalysisSuggestion[]; modelUsed: string }> {
    return { suggestions: [], modelUsed: 'mock-fallback' };
  }
}

