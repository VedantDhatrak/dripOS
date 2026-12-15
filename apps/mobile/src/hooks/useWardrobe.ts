import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type {
  ClothingItem,
  ListItemsQuery,
  SourceType,
  UpdateClothingItemInput,
} from '@dripos/shared';
import {
  createClothingItem,
  deleteClothingItem,
  generateItemCutout,
  listClothingItems,
  retagClothingItem,
  updateClothingItem,
  uploadCompressedImage,
} from '../lib/apiClient';
import { compressGarmentImage } from '../lib/imageCompressor';
import { STATS_QUERY_KEY } from './useInsights';

export const WARDROBE_QUERY_KEY = ['wardrobe-items'] as const;

export function useWardrobeItems(filters: Partial<ListItemsQuery>) {
  return useQuery({
    queryKey: [...WARDROBE_QUERY_KEY, filters],
    queryFn: () => listClothingItems(filters),
    refetchInterval: (query) => {
      const items = query.state.data?.items ?? [];
      const hasProcessing = items.some(
        (item) =>
          item.ingestion.state === 'processing' ||
          item.ingestion.cutoutState === 'pending' ||
          item.ingestion.cutoutState === 'processing'
      );
      return hasProcessing ? 2000 : false;
    },
  });
}

export function useArchivedItems() {
  return useWardrobeItems({ status: 'archived', limit: 100 });
}

export interface AddGarmentParams {
  imageUri: string;
  imageWidth?: number;
  sourceType: SourceType;
  sourceUrl?: string;
  name?: string;
  brand?: string;
}

export function useAddGarment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (params: AddGarmentParams): Promise<ClothingItem> => {
      const compressed = await compressGarmentImage(
        params.imageUri,
        params.imageWidth
      );
      const uploaded = await uploadCompressedImage(
        compressed.uri,
        'image/jpeg'
      );
      return createClothingItem({
        mediaId: uploaded.mediaId,
        source: {
          type: params.sourceType,
          url: params.sourceUrl?.trim() || undefined,
        },
        name: params.name?.trim() || undefined,
        brand: params.brand?.trim() || undefined,
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: WARDROBE_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: STATS_QUERY_KEY });
    },
  });
}

export function useUpdateGarment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: UpdateClothingItemInput }) =>
      updateClothingItem(id, patch),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: WARDROBE_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: STATS_QUERY_KEY });
    },
  });
}

export function useRetagGarment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => retagClothingItem(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: WARDROBE_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: STATS_QUERY_KEY });
    },
  });
}

export function useGenerateCutout() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => generateItemCutout(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: WARDROBE_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: STATS_QUERY_KEY });
    },
  });
}

export function useDeleteGarment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteClothingItem(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: WARDROBE_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: STATS_QUERY_KEY });
    },
  });
}

