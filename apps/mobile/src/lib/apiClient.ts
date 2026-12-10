import { File, UploadType } from 'expo-file-system';
import type {
  AuthSessionResponse,
  AuthUser,
  ClosetStats,
  ClothingItem,
  CreateClothingItemInput,
  CreateOutfitInput,
  ForgotPasswordInput,
  GenerateOutfitsInput,
  GenerateOutfitsResponse,
  IngestUrlResult,
  ListItemsQuery,
  ListOutfitsQuery,
  ListWearHistoryResponse,
  LoginInput,
  OutfitRating,
  PopulatedOutfit,
  ResendOtpInput,
  ResetPasswordInput,
  SignUpInput,
  SignUpPendingResponse,
  UpdateClothingItemInput,
  UploadMediaResponse,
  VerifyOtpInput,
  WardrobeGapReport,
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

export async function generateItemCutout(id: string): Promise<ClothingItem> {
  const data = await requestJson<{ item: ClothingItem }>(
    `/api/v1/items/${id}/cutout`,
    { method: 'POST' }
  );
  return data.item;
}

export async function deleteClothingItem(id: string): Promise<void> {
  return requestJson<void>(`/api/v1/items/${id}`, {
    method: 'DELETE',
  });
}

export interface ListOutfitsResponse {
  outfits: PopulatedOutfit[];
  total: number;
  page: number;
  limit: number;
}

export async function generateOutfits(
  input: Partial<GenerateOutfitsInput>
): Promise<GenerateOutfitsResponse> {
  return requestJson<GenerateOutfitsResponse>('/api/v1/outfits/generate', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function saveOutfit(
  input: CreateOutfitInput
): Promise<PopulatedOutfit> {
  const data = await requestJson<{ outfit: PopulatedOutfit }>('/api/v1/outfits', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.outfit;
}

export async function listOutfits(
  query: Partial<ListOutfitsQuery> = {}
): Promise<ListOutfitsResponse> {
  const params = new URLSearchParams();
  if (query.favoriteOnly !== undefined) {
    params.set('favoriteOnly', String(query.favoriteOnly));
  }
  if (query.page) params.set('page', String(query.page));
  if (query.limit) params.set('limit', String(query.limit));

  const qs = params.toString();
  return requestJson<ListOutfitsResponse>(
    `/api/v1/outfits${qs ? `?${qs}` : ''}`
  );
}

export async function logOutfitWear(id: string): Promise<PopulatedOutfit> {
  const data = await requestJson<{ outfit: PopulatedOutfit }>(
    `/api/v1/outfits/${id}/wear`,
    { method: 'POST' }
  );
  return data.outfit;
}

export async function listWearHistory(
  limit = 30
): Promise<ListWearHistoryResponse> {
  return requestJson<ListWearHistoryResponse>(
    `/api/v1/outfits/wear-history?limit=${limit}`
  );
}

export async function deleteWearLog(logId: string): Promise<void> {
  return requestJson<void>(`/api/v1/outfits/wear-history/${logId}`, {
    method: 'DELETE',
  });
}

export async function rateOutfit(
  id: string,
  rating: OutfitRating
): Promise<PopulatedOutfit> {
  const data = await requestJson<{ outfit: PopulatedOutfit }>(
    `/api/v1/outfits/${id}/feedback`,
    {
      method: 'POST',
      body: JSON.stringify({ rating }),
    }
  );
  return data.outfit;
}

export async function deleteOutfit(id: string): Promise<void> {
  return requestJson<void>(`/api/v1/outfits/${id}`, {
    method: 'DELETE',
  });
}

export async function ingestProductUrl(url: string): Promise<IngestUrlResult> {
  return requestJson<IngestUrlResult>('/api/v1/items/ingest-url', {
    method: 'POST',
    body: JSON.stringify({ url }),
  });
}

export async function getClosetStats(): Promise<ClosetStats> {
  const data = await requestJson<{ stats: ClosetStats }>('/api/v1/insights/stats');
  return data.stats;
}

export interface GapAnalysisResponse {
  report: WardrobeGapReport;
  cached: boolean;
  modelUsed: string;
}

export async function getGapAnalysis(
  refresh: boolean = false
): Promise<GapAnalysisResponse> {
  const qs = refresh ? '?refresh=true' : '';
  return requestJson<GapAnalysisResponse>(`/api/v1/insights/gap-analysis${qs}`);
}

export async function signupUser(
  input: SignUpInput
): Promise<SignUpPendingResponse> {
  return requestJson<SignUpPendingResponse>('/api/v1/auth/signup', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function verifySignupOtp(
  input: VerifyOtpInput
): Promise<AuthSessionResponse> {
  return requestJson<AuthSessionResponse>('/api/v1/auth/verify-signup-otp', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function resendOtp(
  input: ResendOtpInput
): Promise<{ message: string }> {
  return requestJson<{ message: string }>('/api/v1/auth/resend-otp', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function loginUser(
  input: LoginInput
): Promise<AuthSessionResponse> {
  return requestJson<AuthSessionResponse>('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function forgotPassword(
  input: ForgotPasswordInput
): Promise<{ message: string }> {
  return requestJson<{ message: string }>('/api/v1/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function resetPassword(
  input: ResetPasswordInput
): Promise<{ message: string }> {
  return requestJson<{ message: string }>('/api/v1/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function fetchCurrentUser(): Promise<AuthUser> {
  const data = await requestJson<{ user: AuthUser }>('/api/v1/auth/me');
  return data.user;
}

