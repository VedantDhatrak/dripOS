import { GoogleGenAI, Type, type Schema } from '@google/genai';
import {
  FitSchema,
  GarmentCategorySchema,
  PatternSchema,
  SeasonSchema,
  StyleVibeSchema,
  VisionGarmentAnalysisSchema,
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

const garmentAnalysisResponseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    name: {
      type: Type.STRING,
      description: 'Concise 2-5 word garment title, e.g. Olive Linen Overshirt.',
    },
    category: {
      type: Type.STRING,
      enum: [...GarmentCategorySchema.options],
    },
    subCategory: {
      type: Type.STRING,
      description: 'Specific garment type like oxford_shirt, chino, sneaker.',
    },
    tags: {
      type: Type.OBJECT,
      properties: {
        primaryColor: { type: Type.STRING },
        secondaryColor: { type: Type.STRING },
        pattern: { type: Type.STRING, enum: [...PatternSchema.options] },
        fit: { type: Type.STRING, enum: [...FitSchema.options] },
        fabricGuess: { type: Type.STRING },
        formalityLevel: { type: Type.INTEGER },
        seasons: {
          type: Type.ARRAY,
          items: { type: Type.STRING, enum: [...SeasonSchema.options] },
        },
        styleVibes: {
          type: Type.ARRAY,
          items: { type: Type.STRING, enum: [...StyleVibeSchema.options] },
        },
        aiSummary: {
          type: Type.STRING,
          description: 'Single concise stylist sentence describing the piece.',
        },
      },
      required: [
        'primaryColor',
        'pattern',
        'fit',
        'fabricGuess',
        'formalityLevel',
        'seasons',
        'styleVibes',
        'aiSummary',
      ],
    },
  },
  required: ['name', 'category', 'subCategory', 'tags'],
};

export class GeminiProvider implements AIProvider {
  readonly name = 'gemini' as const;
  private readonly client: GoogleGenAI;

  constructor(
    apiKey: string,
    private readonly visionModel: string = 'gemini-3.5-flash-lite'
  ) {
    this.client = new GoogleGenAI({ apiKey });
  }

  async analyzeGarmentImage(image: GarmentImageInput): Promise<{
    analysis: VisionGarmentAnalysis;
    modelUsed: string;
  }> {
    const response = await this.client.models.generateContent({
      model: this.visionModel,
      contents: [
        {
          text: [
            'You are an expert fashion archivist for a personal digital wardrobe.',
            'Analyze the primary clothing or footwear item in this photo and return structured metadata.',
            'Use one_piece for kurtas, dresses, jumpsuits, or matching co-ord sets.',
            'Keep formalityLevel as an integer from 1 (gym/lounge) to 5 (formal).',
          ].join(' '),
        },
        {
          inlineData: {
            mimeType: image.mimeType,
            data: image.buffer.toString('base64'),
          },
        },
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema: garmentAnalysisResponseSchema,
      },
    });

    if (!response.text) {
      throw new Error('Gemini returned empty response during garment analysis');
    }

    const parsed = VisionGarmentAnalysisSchema.parse(JSON.parse(response.text));
    return { analysis: parsed, modelUsed: this.visionModel };
  }

  async generateOutfits(_input: {
    request: GenerateOutfitsInput;
    candidates: CompactGarmentContext[];
    tasteMemory?: TasteMemoryContext;
  }): Promise<{ outfits: GeneratedOutfitDraft[]; modelUsed: string }> {
    throw new Error('Outfit generation will be implemented in Phase 2');
  }

  async analyzeWardrobeGaps(_input: {
    wardrobe: CompactGarmentContext[];
  }): Promise<{ suggestions: GapAnalysisSuggestion[]; modelUsed: string }> {
    throw new Error('Gap analysis will be implemented in Phase 3');
  }
}

