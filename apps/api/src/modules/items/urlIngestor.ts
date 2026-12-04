import net from 'node:net';
import {
  AllowedImageMimeTypeSchema,
  type AllowedImageMimeType,
  type IngestUrlResult,
} from '@dripos/shared';
import { logger } from '../../config/logger';
import { AppError } from '../../middleware/errorHandler';
import type { MediaStore } from '../media/storageProvider';
import type { ItemsService } from './items.service';

export interface ExtractedProductMetadata {
  title?: string;
  brand?: string;
  imageUrl?: string;
}

function isPrivateOrLocalIp(host: string): boolean {
  const cleaned = host.replace(/^\[|\]$/g, '').toLowerCase();
  if (
    cleaned === 'localhost' ||
    cleaned.endsWith('.local') ||
    cleaned.endsWith('.internal')
  ) {
    return true;
  }

  const ipType = net.isIP(cleaned);
  if (ipType === 4) {
    const parts = cleaned.split('.').map(Number);
    const [a, b] = parts;
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }

  if (ipType === 6) {
    return (
      cleaned === '::1' ||
      cleaned.startsWith('fc') ||
      cleaned.startsWith('fd') ||
      cleaned.startsWith('fe80:')
    );
  }

  return false;
}

export function normalizeProductUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  const fkMatch = trimmed.match(
    /^https?:\/\/dl\.flipkart\.com\/dl\/?(https?:\/\/.+)$/i
  );
  if (fkMatch?.[1]) {
    try {
      const inner = new URL(fkMatch[1]);
      if (inner.hostname === 'm.flipkart.com') {
        inner.hostname = 'www.flipkart.com';
      }
      inner.protocol = 'https:';
      return inner.toString();
    } catch {
      return trimmed;
    }
  }
  return trimmed;
}

export function assertSafePublicUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(normalizeProductUrl(rawUrl));
  } catch {
    throw new AppError(400, 'INVALID_URL', 'Invalid product URL');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new AppError(
      400,
      'UNSUPPORTED_URL_PROTOCOL',
      'Only http and https URLs are supported'
    );
  }

  if (isPrivateOrLocalIp(parsed.hostname)) {
    throw new AppError(
      400,
      'BLOCKED_URL_HOST',
      'Local or private network URLs are not permitted'
    );
  }

  return parsed;
}

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}

function findMetaContent(html: string, keys: string[]): string | undefined {
  const metaRegex = /<meta\s+[^>]*>/gi;
  const attrRegex = /([a-zA-Z0-9:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;

  for (const tag of html.match(metaRegex) ?? []) {
    const attrs: Record<string, string> = {};
    let match: RegExpExecArray | null;
    while ((match = attrRegex.exec(tag)) !== null) {
      attrs[match[1].toLowerCase()] = match[2] ?? match[3] ?? '';
    }
    const key = (attrs.property ?? attrs.name ?? '').toLowerCase();
    if (keys.includes(key) && attrs.content) {
      return decodeHtmlEntities(attrs.content);
    }
  }
  return undefined;
}

function findProductInJsonLd(node: unknown): ExtractedProductMetadata | null {
  if (!node || typeof node !== 'object') return null;

  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findProductInJsonLd(item);
      if (found) return found;
    }
    return null;
  }

  const record = node as Record<string, unknown>;
  if ('@graph' in record) {
    const found = findProductInJsonLd(record['@graph']);
    if (found) return found;
  }

  const rawType = record['@type'];
  const types = Array.isArray(rawType) ? rawType : [rawType];
  if (types.some((t) => typeof t === 'string' && t.toLowerCase() === 'product')) {
    const title = typeof record.name === 'string' ? record.name.trim() : undefined;
    let brand: string | undefined;
    if (typeof record.brand === 'string') {
      brand = record.brand.trim();
    } else if (
      record.brand &&
      typeof record.brand === 'object' &&
      typeof (record.brand as Record<string, unknown>).name === 'string'
    ) {
      brand = ((record.brand as Record<string, unknown>).name as string).trim();
    }

    let imageUrl: string | undefined;
    if (typeof record.image === 'string') {
      imageUrl = record.image;
    } else if (Array.isArray(record.image) && typeof record.image[0] === 'string') {
      imageUrl = record.image[0];
    }

    return { title, brand, imageUrl };
  }

  return null;
}

export function extractProductMetadata(
  html: string,
  baseUrl: string
): ExtractedProductMetadata {
  let ldResult: ExtractedProductMetadata | null = null;
  const scriptRegex =
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let scriptMatch: RegExpExecArray | null;
  while ((scriptMatch = scriptRegex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(scriptMatch[1].trim());
      ldResult = findProductInJsonLd(parsed);
      if (ldResult) break;
    } catch {
      // Ignore malformed JSON-LD blocks on third-party pages.
    }
  }

  const ogTitle = findMetaContent(html, ['og:title', 'twitter:title']);
  const ogImage = findMetaContent(html, [
    'og:image',
    'og:image:secure_url',
    'twitter:image',
  ]);
  const ogBrand = findMetaContent(html, ['product:brand', 'og:site_name']);
  const titleTagMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const titleFallback = titleTagMatch
    ? decodeHtmlEntities(titleTagMatch[1])
    : undefined;

  const rawImage = ldResult?.imageUrl ?? ogImage;
  let resolvedImage: string | undefined;
  if (rawImage) {
    try {
      resolvedImage = new URL(rawImage, baseUrl).toString();
    } catch {
      resolvedImage = undefined;
    }
  }

  return {
    title: (ldResult?.title ?? ogTitle ?? titleFallback)?.slice(0, 100),
    brand: (ldResult?.brand ?? ogBrand)?.slice(0, 60),
    imageUrl: resolvedImage,
  };
}

export type FetchLike = typeof fetch;

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const MAX_REDIRECT_HOPS = 5;

const MOBILE_BROWSER_HEADERS: Record<string, string> = {
  'User-Agent':
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  Accept:
    'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
  'Accept-Language': 'en-IN,en-US;q=0.9,en;q=0.8',
  'Upgrade-Insecure-Requests': '1',
};

function collectSetCookies(headers: Headers, jar: Map<string, string>): void {
  const rawList =
    typeof (headers as unknown as { getSetCookie?: () => string[] }).getSetCookie ===
    'function'
      ? (headers as unknown as { getSetCookie: () => string[] }).getSetCookie()
      : headers.get('set-cookie')
        ? [headers.get('set-cookie') as string]
        : [];

  for (const cookieLine of rawList) {
    const firstPart = cookieLine.split(';')[0]?.trim();
    if (!firstPart) continue;
    const eqIdx = firstPart.indexOf('=');
    if (eqIdx > 0) {
      const name = firstPart.slice(0, eqIdx).trim();
      const val = firstPart.slice(eqIdx + 1).trim();
      jar.set(name, val);
    }
  }
}

function formatCookieHeader(jar: Map<string, string>): string | undefined {
  if (jar.size === 0) return undefined;
  return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
}

async function fetchWithCookieRedirects(
  startUrl: URL,
  fetchFn: FetchLike
): Promise<{
  meta: ExtractedProductMetadata;
  finalUrl: string;
  status?: number;
  error?: string;
}> {
  const cookieJar = new Map<string, string>();
  let currentUrl = startUrl;

  for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop++) {
    const cookieHeader = formatCookieHeader(cookieJar);
    const headers: Record<string, string> = { ...MOBILE_BROWSER_HEADERS };
    if (cookieHeader) {
      headers.Cookie = cookieHeader;
    }

    const res = await fetchFn(currentUrl.toString(), {
      headers,
      redirect: 'manual',
      signal: AbortSignal.timeout(4500),
    });

    collectSetCookies(res.headers, cookieJar);

    if (REDIRECT_STATUSES.has(res.status)) {
      const location = res.headers.get('location');
      if (!location) {
        return { meta: {}, finalUrl: currentUrl.toString(), status: res.status };
      }

      let resolvedNext: URL;
      try {
        resolvedNext = new URL(location, currentUrl);
      } catch {
        return { meta: {}, finalUrl: currentUrl.toString(), status: res.status };
      }

      if (resolvedNext.protocol !== 'http:' && resolvedNext.protocol !== 'https:') {
        return {
          meta: {},
          finalUrl: currentUrl.toString(),
          status: res.status,
          error: `Store redirected to app scheme (${resolvedNext.protocol})`,
        };
      }

      currentUrl = assertSafePublicUrl(resolvedNext.toString());
      continue;
    }

    if (!res.ok) {
      return { meta: {}, finalUrl: currentUrl.toString(), status: res.status };
    }

    const html = await res.text();
    const meta = extractProductMetadata(html, currentUrl.toString());
    return { meta, finalUrl: currentUrl.toString(), status: res.status };
  }

  return {
    meta: {},
    finalUrl: currentUrl.toString(),
    error: 'Too many redirects',
  };
}

const FETCH_HEADER_PROFILES: Array<{
  label: string;
  headers: Record<string, string>;
}> = [
  {
    label: 'browser',
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      Accept:
        'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
      'Accept-Language': 'en-IN,en-US;q=0.9,en;q=0.8',
      'Cache-Control': 'no-cache',
      'Upgrade-Insecure-Requests': '1',
    },
  },
  {
    label: 'link-preview',
    headers: {
      'User-Agent': 'WhatsApp/2.24.16.76 A',
      Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
      'Accept-Language': 'en-IN,en;q=0.9',
    },
  },
];

export async function ingestProductUrl(
  ownerId: string,
  rawUrl: string,
  mediaStore: MediaStore,
  itemsService: ItemsService,
  fetchFn: FetchLike = fetch
): Promise<IngestUrlResult> {
  const targetUrl = assertSafePublicUrl(rawUrl);

  let meta: ExtractedProductMetadata = {};
  let lastHttpStatus: number | undefined;
  let lastErrorMessage: string | undefined;

  for (const profile of FETCH_HEADER_PROFILES) {
    try {
      const pageRes = await fetchFn(targetUrl.toString(), {
        headers: profile.headers,
        redirect: 'follow',
        signal: AbortSignal.timeout(4500),
      });

      lastHttpStatus = pageRes.status;
      if (!pageRes.ok) {
        logger.warn(
          {
            host: targetUrl.hostname,
            finalUrl: pageRes.url || targetUrl.toString(),
            profile: profile.label,
            status: pageRes.status,
          },
          'Product URL fetch returned non-OK status'
        );
        continue;
      }

      const html = await pageRes.text();
      const extracted = extractProductMetadata(html, pageRes.url || targetUrl.toString());
      if (extracted.title && !meta.title) meta.title = extracted.title;
      if (extracted.brand && !meta.brand) meta.brand = extracted.brand;

      if (extracted.imageUrl) {
        meta = extracted;
        logger.info(
          {
            host: targetUrl.hostname,
            profile: profile.label,
            hasTitle: Boolean(meta.title),
          },
          'Extracted product metadata from URL'
        );
        break;
      }

      logger.warn(
        { host: targetUrl.hostname, profile: profile.label },
        'Product page had no og:image or Product JSON-LD image'
      );
    } catch (err) {
      lastErrorMessage = err instanceof Error ? err.message : 'Network error';
      logger.warn(
        {
          host: targetUrl.hostname,
          profile: profile.label,
          error: lastErrorMessage,
        },
        'Product URL fetch error'
      );
    }
  }

  if (!meta.imageUrl) {
    try {
      const cookieAttempt = await fetchWithCookieRedirects(targetUrl, fetchFn);
      if (cookieAttempt.status) lastHttpStatus = cookieAttempt.status;
      if (cookieAttempt.error) lastErrorMessage = cookieAttempt.error;
      if (cookieAttempt.meta.title && !meta.title) {
        meta.title = cookieAttempt.meta.title;
      }
      if (cookieAttempt.meta.brand && !meta.brand) {
        meta.brand = cookieAttempt.meta.brand;
      }
      if (cookieAttempt.meta.imageUrl) {
        meta = cookieAttempt.meta;
        logger.info(
          {
            host: targetUrl.hostname,
            finalUrl: cookieAttempt.finalUrl,
            profile: 'cookie-redirect',
          },
          'Extracted product metadata via cookie-preserving redirect fallback'
        );
      } else {
        logger.warn(
          {
            host: targetUrl.hostname,
            finalUrl: cookieAttempt.finalUrl,
            profile: 'cookie-redirect',
            status: cookieAttempt.status,
            error: cookieAttempt.error,
          },
          'Cookie-preserving redirect fallback found no product image'
        );
      }
    } catch (err) {
      lastErrorMessage = err instanceof Error ? err.message : 'Redirect error';
    }
  }

  if (!meta.imageUrl) {
    const reason = lastHttpStatus && lastHttpStatus >= 400
      ? `Store returned HTTP ${lastHttpStatus}. Attach a product screenshot to keep this link saved.`
      : lastErrorMessage
        ? `Could not fetch link (${lastErrorMessage}). Attach a screenshot instead.`
        : 'No product image metadata found. Attach a screenshot instead.';

    return {
      status: 'blocked_or_no_image',
      url: targetUrl.toString(),
      title: meta.title,
      brand: meta.brand,
      reason,
    };
  }

  try {
    const imgUrl = assertSafePublicUrl(meta.imageUrl);
    const imgRes = await fetchFn(imgUrl.toString(), {
      headers: {
        'User-Agent': FETCH_HEADER_PROFILES[0].headers['User-Agent'],
        Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
        Referer: `${targetUrl.origin}/`,
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(5000),
    });

    if (!imgRes.ok) {
      return {
        status: 'blocked_or_no_image',
        url: targetUrl.toString(),
        title: meta.title,
        brand: meta.brand,
        imageUrl: meta.imageUrl,
        reason: `Image download returned HTTP ${imgRes.status}. Attach a screenshot instead.`,
      };
    }

    const rawMime = (imgRes.headers.get('content-type') ?? '')
      .split(';')[0]
      .trim()
      .toLowerCase();
    const mimeResult = AllowedImageMimeTypeSchema.safeParse(rawMime);
    const mimeType: AllowedImageMimeType = mimeResult.success
      ? mimeResult.data
      : 'image/jpeg';

    const arrayBuf = await imgRes.arrayBuffer();
    if (arrayBuf.byteLength === 0 || arrayBuf.byteLength > 8 * 1024 * 1024) {
      return {
        status: 'blocked_or_no_image',
        url: targetUrl.toString(),
        title: meta.title,
        brand: meta.brand,
        reason: 'Downloaded image was empty or too large.',
      };
    }

    const savedMedia = await mediaStore.saveCompressedImage({
      ownerId,
      buffer: Buffer.from(arrayBuf),
      mimeType,
    });

    const item = await itemsService.createItem(ownerId, {
      mediaId: savedMedia.mediaId,
      source: { type: 'url', url: targetUrl.toString() },
      name: meta.title,
      brand: meta.brand,
    });

    return {
      status: 'imported',
      url: targetUrl.toString(),
      title: meta.title,
      brand: meta.brand,
      imageUrl: meta.imageUrl,
      item,
    };
  } catch (err) {
    return {
      status: 'blocked_or_no_image',
      url: targetUrl.toString(),
      title: meta.title,
      brand: meta.brand,
      reason:
        err instanceof Error
          ? `Image import failed (${err.message}). Attach a screenshot instead.`
          : 'Image import failed. Attach a screenshot instead.',
    };
  }
}

