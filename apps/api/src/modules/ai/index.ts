import { env } from '../../config/env';
import { logger } from '../../config/logger';
import type { AIProvider } from './aiProvider';
import { GeminiProvider } from './geminiProvider';
import { MockAIProvider } from './mockProvider';

let cachedProvider: AIProvider | null = null;

export function getAIProvider(): AIProvider {
  if (cachedProvider) {
    return cachedProvider;
  }

  if (env.GEMINI_API_KEY && env.GEMINI_API_KEY.trim().length > 0) {
    logger.info(
      {
        visionModel: env.GEMINI_VISION_MODEL,
        stylistModel: env.GEMINI_STYLIST_MODEL,
      },
      'Initialized GeminiProvider for AI garment analysis and styling'
    );
    cachedProvider = new GeminiProvider(
      env.GEMINI_API_KEY.trim(),
      env.GEMINI_VISION_MODEL,
      env.GEMINI_STYLIST_MODEL
    );
    return cachedProvider;
  }

  logger.warn(
    'GEMINI_API_KEY is not configured; using MockAIProvider fallback for garment analysis'
  );
  cachedProvider = new MockAIProvider();
  return cachedProvider;
}

