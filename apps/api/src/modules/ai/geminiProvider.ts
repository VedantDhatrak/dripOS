import { GoogleGenAI, Type, type Schema } from '@google/genai';
import {
  FitSchema,
  GapAnalysisSuggestionSchema,
  GarmentCategorySchema,
  GeneratedOutfitDraftSchema,
  PatternSchema,
  SeasonSchema,
  StyleVibeSchema,
  VisionGarmentAnalysisSchema,
  type GapAnalysisSuggestion,
  type GeneratedOutfitDraft,
  type GenerateOutfitsInput,
  type VisionGarmentAnalysis,
} from '@dripos/shared';
import { z } from 'zod';
import { AppError } from '../../middleware/errorHandler';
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

const outfitGenerationResponseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    outfits: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: {
            type: Type.STRING,
            description: 'Short catchy outfit name, e.g. Monsoon Smart Casual.',
          },
          occasion: { type: Type.STRING },
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                itemId: { type: Type.STRING },
                slot: {
                  type: Type.STRING,
                  enum: [...GarmentCategorySchema.options],
                },
              },
              required: ['itemId', 'slot'],
            },
          },
          stylistNote: {
            type: Type.STRING,
            description: 'Why these silhouettes, textures, and pieces pair well.',
          },
          colorHarmonyNote: {
            type: Type.STRING,
            description: 'Optional brief note on color contrast or palette.',
          },
        },
        required: ['name', 'occasion', 'items', 'stylistNote'],
      },
    },
  },
  required: ['outfits'],
};

const OutfitDraftListSchema = z.object({
  outfits: z.array(GeneratedOutfitDraftSchema),
});

const gapAnalysisResponseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    suggestions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: {
            type: Type.STRING,
            description: 'Specific versatile purchase item, e.g. White Leather Low-Top Sneakers.',
          },
          category: {
            type: Type.STRING,
            enum: [...GarmentCategorySchema.options],
          },
          rationale: {
            type: Type.STRING,
            description: 'Why this item unlocks maximum new outfits with existing clothes.',
          },
          pairsWithItemIds: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          estimatedNewCombinations: { type: Type.INTEGER },
        },
        required: [
          'title',
          'category',
          'rationale',
          'pairsWithItemIds',
          'estimatedNewCombinations',
        ],
      },
    },
  },
  required: ['suggestions'],
};

const GapSuggestionListSchema = z.object({
  suggestions: z.array(GapAnalysisSuggestionSchema).max(5),
});

const MAX_PROMPT_BLOCKED_SIGNATURES = 40;

function extractErrorStatus(err: unknown): number | undefined {
  if (typeof err === 'object' && err !== null && 'status' in err) {
    const status = (err as { status?: unknown }).status;
    if (typeof status === 'number') return status;
  }
  return undefined;
}

function mapGeminiError(err: unknown): AppError {
  if (err instanceof AppError) {
    return err;
  }
  if (err instanceof SyntaxError || err instanceof z.ZodError) {
    return new AppError(
      502,
      'AI_INVALID_RESPONSE',
      'The AI stylist returned an unexpected response. Please try again.'
    );
  }

  const status = extractErrorStatus(err);
  const message = err instanceof Error ? err.message : String(err);

  if (
    status === 429 ||
    /rate.?limit|quota|resource_exhausted|too many requests/i.test(message)
  ) {
    return new AppError(
      429,
      'AI_RATE_LIMITED',
      'The AI stylist is busy right now. Please wait a few seconds and try again.'
    );
  }

  if (
    status === 503 ||
    status === 504 ||
    /unavailable|overloaded|timeout|timed out|econnreset|enotfound|fetch failed|network/i.test(
      message
    )
  ) {
    return new AppError(
      503,
      'AI_UNAVAILABLE',
      'Could not reach the AI stylist right now. Please try again in a moment.'
    );
  }

  if (
    status === 401 ||
    status === 403 ||
    /api.?key|permission_denied|unauthenticated|unauthorized/i.test(message)
  ) {
    return new AppError(
      500,
      'AI_CONFIG_ERROR',
      'AI stylist service is temporarily unavailable. Please check your configuration.'
    );
  }

  return new AppError(
    502,
    'AI_GENERATION_FAILED',
    'Could not generate outfits right now. Please try again.'
  );
}

export class GeminiProvider implements AIProvider {
  readonly name = 'gemini' as const;
  private readonly client: GoogleGenAI;

  constructor(
    apiKey: string,
    private readonly visionModel: string = 'gemini-3.5-flash-lite',
    private readonly stylistModel: string = 'gemini-3.5-flash-lite'
  ) {
    this.client = new GoogleGenAI({ apiKey });
  }

  async analyzeGarmentImage(image: GarmentImageInput): Promise<{
    analysis: VisionGarmentAnalysis;
    modelUsed: string;
  }> {
    let response;
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        response = await this.client.models.generateContent({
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
        break;
      } catch (err) {
        const status = (err as { status?: number })?.status;
        if (attempt === 1 && (status === 503 || status === 429)) {
          await new Promise((r) => setTimeout(r, 1500));
          continue;
        }
        throw err;
      }
    }

    if (!response?.text) {
      throw new Error('Gemini returned empty response during garment analysis');
    }

    const parsed = VisionGarmentAnalysisSchema.parse(JSON.parse(response.text));
    return { analysis: parsed, modelUsed: this.visionModel };
  }

  async generateOutfits(input: {
    request: GenerateOutfitsInput;
    candidates: CompactGarmentContext[];
    tasteMemory?: TasteMemoryContext;
    blockedSignatures?: string[];
    retryFeedback?: string;
    requireFootwear?: boolean;
  }): Promise<{ outfits: GeneratedOutfitDraft[]; modelUsed: string }> {
    const requireFootwear = input.requireFootwear ?? true;
    const isFlexible = input.request.matchMode !== 'strict';
    const promptPayload = {
      goal: `Create up to ${input.request.count} distinct outfit combinations using ONLY item ids from candidates.`,
      rules: [
        requireFootwear
          ? 'Each outfit MUST include either (1 top + 1 bottom + 1 footwear) OR (1 one_piece + 1 footwear).'
          : 'Footwear is OPTIONAL (or missing from closet): build outfits using (1 top + 1 bottom), adding footwear if available. Mention footwear pairing advice in stylistNote if none is included.',
        'You may optionally include up to 1 outerwear and up to 2 accessory items.',
        'Each itemId MUST match an id in candidates, and slot MUST match that candidate cat.',
        'Do not repeat the same itemId within one outfit.',
        'Do not produce combinations whose sorted itemIds match blockedSignatures.',
        isFlexible
          ? 'FLEXIBLE MATCH MODE: If exact occasion/weather/vibe tags do not match, still produce the best wearable pairings from available garments.'
          : null,
        input.request.anchorItemIds?.length
          ? `Each outfit MUST include at least one item from anchorItemIds: ${input.request.anchorItemIds.join(', ')}`
          : null,
        input.request.mode === 'unpaired_rescue'
          ? 'Prioritize garments with saved === 0 or worn === 0 so neglected clothes get styled.'
          : null,
        input.retryFeedback ? `Retry correction: ${input.retryFeedback}` : null,
      ].filter(Boolean),
      filters: {
        occasion: input.request.occasion ?? 'Everyday versatile wear',
        weather: input.request.weather,
        vibe: input.request.vibe,
        formalityTarget: input.request.formalityTarget,
        matchMode: input.request.matchMode,
      },
      tasteMemory: input.tasteMemory,
      blockedSignatures: (input.blockedSignatures ?? []).slice(
        -MAX_PROMPT_BLOCKED_SIGNATURES
      ),
      candidates: input.candidates,
    };

    let response;
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        response = await this.client.models.generateContent({
          model: this.stylistModel,
          contents: [
            {
              text: JSON.stringify(promptPayload),
            },
          ],
          config: {
            systemInstruction:
              'You are a personal wardrobe stylist for DripOS. Compose cohesive, practical outfits strictly from the provided candidate wardrobe JSON.',
            temperature: 0.7,
            responseMimeType: 'application/json',
            responseSchema: outfitGenerationResponseSchema,
          },
        });
        break;
      } catch (err) {
        const status = extractErrorStatus(err);
        if (attempt === 1 && (status === 503 || status === 429)) {
          await new Promise((r) => setTimeout(r, 1500));
          continue;
        }
        throw mapGeminiError(err);
      }
    }

    if (!response?.text) {
      throw new AppError(
        502,
        'AI_INVALID_RESPONSE',
        'The AI stylist returned an empty response. Please try again.'
      );
    }

    try {
      const parsed = OutfitDraftListSchema.parse(JSON.parse(response.text));
      return { outfits: parsed.outfits, modelUsed: this.stylistModel };
    } catch (err) {
      throw mapGeminiError(err);
    }
  }

  async analyzeWardrobeGaps(input: {
    wardrobe: CompactGarmentContext[];
  }): Promise<{ suggestions: GapAnalysisSuggestion[]; modelUsed: string }> {
    const response = await this.client.models.generateContent({
      model: this.stylistModel,
      contents: [
        {
          text: [
            'You are a strategic personal wardrobe consultant.',
            'Analyze this existing wardrobe JSON and suggest the top 3 specific items to buy next that unlock the highest number of new outfit combinations.',
            'For pairsWithItemIds, ONLY cite valid ids from the provided wardrobe JSON.',
            JSON.stringify({ wardrobe: input.wardrobe }),
          ].join('\n\n'),
        },
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema: gapAnalysisResponseSchema,
      },
    });

    if (!response.text) {
      throw new Error('Gemini returned empty response during gap analysis');
    }

    const parsed = GapSuggestionListSchema.parse(JSON.parse(response.text));
    return {
      suggestions: parsed.suggestions.slice(0, 3),
      modelUsed: this.stylistModel,
    };
  }
}

