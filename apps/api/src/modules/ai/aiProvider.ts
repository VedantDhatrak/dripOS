import type {
  GarmentCategory,
  GapAnalysisSuggestion,
  GeneratedOutfitDraft,
  GenerateOutfitsInput,
  VisionGarmentAnalysis,
} from '@dripos/shared';

export interface CompactGarmentContext {
  id: string;
  cat: GarmentCategory;
  sub: string;
  c1: string;
  c2?: string;
  pat: string;
  fit: string;
  fab: string;
  form: number;
  seas: string[];
  vibe: string[];
  saved: number;
  worn: number;
}

export interface TasteMemoryContext {
  likedNotes: string[];
  dislikedNotes: string[];
}

export interface GarmentImageInput {
  buffer: Buffer;
  mimeType: string;
}

export interface AIProvider {
  readonly name: 'gemini' | 'openai' | 'mock';
  analyzeGarmentImage(image: GarmentImageInput): Promise<{
    analysis: VisionGarmentAnalysis;
    modelUsed: string;
  }>;
  generateOutfits(input: {
    request: GenerateOutfitsInput;
    candidates: CompactGarmentContext[];
    tasteMemory?: TasteMemoryContext;
    blockedSignatures?: string[];
    retryFeedback?: string;
    requireFootwear?: boolean;
  }): Promise<{
    outfits: GeneratedOutfitDraft[];
    modelUsed: string;
  }>;
  analyzeWardrobeGaps(input: {
    wardrobe: CompactGarmentContext[];
  }): Promise<{
    suggestions: GapAnalysisSuggestion[];
    modelUsed: string;
  }>;
}

