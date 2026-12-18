import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { useAuth } from '../context/AuthContext';
import {
  getClosetStats,
  getGapAnalysis,
  ingestProductUrl,
  type GapAnalysisResponse,
} from '../lib/apiClient';
import { WARDROBE_QUERY_KEY } from './useWardrobe';

export const STATS_QUERY_KEY = ['closet-stats'] as const;
export const GAP_QUERY_KEY = ['wardrobe-gap-analysis'] as const;

const GAP_STORAGE_PREFIX = 'dripos_smart_buys_v1_';

function getGapStorageKey(userId: string): string {
  // SecureStore keys allow alphanumeric, '.', '-', and '_'
  const safeId = userId.replace(/[^a-zA-Z0-9._-]/g, '_');
  return `${GAP_STORAGE_PREFIX}${safeId}`;
}

async function readCachedGapAnalysis(
  userId: string
): Promise<GapAnalysisResponse | null> {
  const key = getGapStorageKey(userId);
  try {
    const raw =
      Platform.OS === 'web'
        ? typeof window !== 'undefined'
          ? window.localStorage.getItem(key)
          : null
        : await SecureStore.getItemAsync(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GapAnalysisResponse;
    if (!parsed?.report || !Array.isArray(parsed.report.suggestions)) {
      return null;
    }
    return { ...parsed, cached: true };
  } catch {
    return null;
  }
}

async function writeCachedGapAnalysis(
  userId: string,
  data: GapAnalysisResponse
): Promise<void> {
  const key = getGapStorageKey(userId);
  try {
    const serialized = JSON.stringify(data);
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(key, serialized);
      }
      return;
    }
    await SecureStore.setItemAsync(key, serialized);
  } catch {
    // Non-fatal: React Query still retains the response in memory for this session.
  }
}

export function useClosetStats() {
  return useQuery({
    queryKey: STATS_QUERY_KEY,
    queryFn: getClosetStats,
  });
}

export function useGapAnalysis() {
  const { user } = useAuth();
  const userId = user?.id ?? 'default';

  return useQuery({
    queryKey: [...GAP_QUERY_KEY, userId],
    queryFn: async () => {
      const localCached = await readCachedGapAnalysis(userId);
      if (localCached) {
        return localCached;
      }
      const fresh = await getGapAnalysis(false);
      await writeCachedGapAnalysis(userId, fresh);
      return fresh;
    },
    staleTime: Infinity,
    gcTime: Infinity,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  });
}

export function useRefreshGapAnalysis() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const userId = user?.id ?? 'default';

  return useMutation({
    mutationFn: () => getGapAnalysis(true),
    onSuccess: (data) => {
      queryClient.setQueryData([...GAP_QUERY_KEY, userId], data);
      void writeCachedGapAnalysis(userId, data);
    },
  });
}

export function useIngestUrl() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (url: string) => ingestProductUrl(url),
    onSuccess: (res) => {
      if (res.status === 'imported') {
        void queryClient.invalidateQueries({ queryKey: WARDROBE_QUERY_KEY });
        void queryClient.invalidateQueries({ queryKey: STATS_QUERY_KEY });
      }
    },
  });
}

