import { File, UploadType } from 'expo-file-system';
import type {
  ClothingItem,
  CreateClothingItemInput,
  ListItemsQuery,
  UpdateClothingItemInput,
  UploadMediaResponse,
} from '@dripos/shared';
import { getApiSettings } from '../config/apiConfig';

export interface ListItemsResponse {
  items: ClothingItem[];
  total: number;
  page: number;
  limit: number;
}

export class ApiRequestError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

async function requestJson<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const { baseUrl, token } = getApiSettings();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !(init.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${baseUrl}${path}`, { ...init, headers });
  if (res.status === 204) {
    return undefined as T;
  }

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiRequestError(
      res.status,
      payload.error ?? 'API_ERROR',
      payload.message ?? `Request failed (${res.status})`
    );
  }
  return payload as T;
}

export function getMediaSource(relativePath: string): {
  uri: string;
  headers: Record<string, string>;
} {
  const { baseUrl, token } = getApiSettings();
  const uri = relativePath.startsWith('http')
    ? relativePath
    : `${baseUrl}${relativePath}`;
  return {
    uri,
    headers: { Authorization: `Bearer ${token}` },
  };
}

export async function verifyConnection(): Promise<{
  authenticated: boolean;
  ownerId: string;
}> {
  return requestJson('/api/v1/auth/verify');
}

export async function uploadCompressedImage(
  fileUri: string,
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' = 'image/jpeg'
): Promise<UploadMediaResponse> {
  const { baseUrl, token } = getApiSettings();
  const file = new File(fileUri);
  const result = await file.upload(`${baseUrl}/api/v1/media/upload`, {
    httpMethod: 'POST',
    uploadType: UploadType.MULTIPART,
    fieldName: 'image',
    mimeType,
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const payload = (() => {
    try {
      return JSON.parse(result.body);
    } catch {
      return {};
    }
  })();

  if (result.status < 200 || result.status >= 300) {
    throw new ApiRequestError(
      result.status,
      payload.error ?? 'UPLOAD_ERROR',
      payload.message ?? `Upload failed (${result.status})`
    );
  }

  return payload as UploadMediaResponse;
}

export async function createClothingItem(
  input: CreateClothingItemInput
): Promise<ClothingItem> {
  const data = await requestJson<{ item: ClothingItem }>('/api/v1/items', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.item;
}

export async function listClothingItems(
  query: Partial<ListItemsQuery> = {}
): Promise<ListItemsResponse> {
  const params = new URLSearchParams();
  if (query.category) params.set('category', query.category);
  if (query.season) params.set('season', query.season);
  if (query.status) params.set('status', query.status);
  if (query.unpairedOnly) params.set('unpairedOnly', 'true');
  if (query.q) params.set('q', query.q);
  if (query.page) params.set('page', String(query.page));
  if (query.limit) params.set('limit', String(query.limit));

  const qs = params.toString();
  return requestJson<ListItemsResponse>(
    `/api/v1/items${qs ? `?${qs}` : ''}`
  );
}

export async function updateClothingItem(
  id: string,
  patch: UpdateClothingItemInput
): Promise<ClothingItem> {
  const data = await requestJson<{ item: ClothingItem }>(`/api/v1/items/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
  return data.item;
}

export async function retagClothingItem(id: string): Promise<ClothingItem> {
  const data = await requestJson<{ item: ClothingItem }>(
    `/api/v1/items/${id}/retag`,
    { method: 'POST' }
  );
  return data.item;
}

export async function deleteClothingItem(id: string): Promise<void> {
  return requestJson<void>(`/api/v1/items/${id}`, {
    method: 'DELETE',
  });
}

