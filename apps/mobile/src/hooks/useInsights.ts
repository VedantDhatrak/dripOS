import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getClosetStats,
  getGapAnalysis,
  ingestProductUrl,
} from '../lib/apiClient';
import { WARDROBE_QUERY_KEY } from './useWardrobe';

export const STATS_QUERY_KEY = ['closet-stats'] as const;
export const GAP_QUERY_KEY = ['wardrobe-gap-analysis'] as const;

export function useClosetStats() {
  return useQuery({
    queryKey: STATS_QUERY_KEY,
    queryFn: getClosetStats,
  });
}

export function useGapAnalysis() {
  return useQuery({
    queryKey: GAP_QUERY_KEY,
    queryFn: () => getGapAnalysis(false),
    retry: false,
  });
}

export function useRefreshGapAnalysis() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => getGapAnalysis(true),
    onSuccess: (data) => {
      queryClient.setQueryData(GAP_QUERY_KEY, data);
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

