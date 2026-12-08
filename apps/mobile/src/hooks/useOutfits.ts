import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type {
  CreateOutfitInput,
  GenerateOutfitsInput,
  OutfitRating,
} from '@dripos/shared';
import {
  deleteOutfit,
  deleteWearLog,
  generateOutfits,
  listOutfits,
  listWearHistory,
  logOutfitWear,
  rateOutfit,
  saveOutfit,
} from '../lib/apiClient';
import { WARDROBE_QUERY_KEY } from './useWardrobe';

export const OUTFITS_QUERY_KEY = ['saved-outfits'] as const;
export const WEAR_HISTORY_QUERY_KEY = ['wear-history'] as const;

export function useSavedOutfits() {
  return useQuery({
    queryKey: OUTFITS_QUERY_KEY,
    queryFn: () => listOutfits({ favoriteOnly: true, limit: 30 }),
  });
}

export function useGenerateOutfits() {
  return useMutation({
    mutationFn: (input: Partial<GenerateOutfitsInput>) => generateOutfits(input),
  });
}

export function useSaveOutfit() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateOutfitInput) => saveOutfit(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: OUTFITS_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: WARDROBE_QUERY_KEY });
    },
  });
}

export function useWearOutfit() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (outfitId: string) => logOutfitWear(outfitId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: OUTFITS_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: WEAR_HISTORY_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: WARDROBE_QUERY_KEY });
    },
  });
}

export function useWearHistory(limit = 30) {
  return useQuery({
    queryKey: [...WEAR_HISTORY_QUERY_KEY, limit],
    queryFn: () => listWearHistory(limit),
  });
}

export function useDeleteWearLog() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (logId: string) => deleteWearLog(logId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: WEAR_HISTORY_QUERY_KEY });
    },
  });
}

export function useRateOutfit() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, rating }: { id: string; rating: OutfitRating }) =>
      rateOutfit(id, rating),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: OUTFITS_QUERY_KEY });
    },
  });
}

export function useDeleteOutfit() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (outfitId: string) => deleteOutfit(outfitId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: OUTFITS_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: WARDROBE_QUERY_KEY });
    },
  });
}

