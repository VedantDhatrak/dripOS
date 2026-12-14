import type { WearLogEntry } from '@dripos/shared';
import { Image } from 'expo-image';
import { useCallback, useEffect, useRef } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { useDialog } from '../context/DialogContext';
import { useDeleteWearLog, useWearHistory } from '../hooks/useOutfits';
import { getMediaSource } from '../lib/apiClient';
import {
  SMOOTH_FLATLIST_PROPS,
  SMOOTH_WEB_SCROLL_STYLE,
} from '../lib/scrollConfig';
import type { GlobalPalette } from '../theme/palette';
import { useThemedStyles } from '../theme/ThemeProvider';
import type { GlobalTypography } from '../theme/typography';
import { GlassView } from './GlassView';

function formatRelativeDay(isoDate: string): string {
  const worn = new Date(isoDate);
  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  ).getTime();
  const startOfWorn = new Date(
    worn.getFullYear(),
    worn.getMonth(),
    worn.getDate()
  ).getTime();
  const diffDays = Math.round((startOfToday - startOfWorn) / 86_400_000);

  if (diffDays <= 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;
  return worn.toLocaleDateString();
}

interface WearHistoryListProps {
  scrollToTopTrigger?: number;
}

export function WearHistoryList({
  scrollToTopTrigger = 0,
}: WearHistoryListProps) {
  const styles = useThemedStyles(createStyles);
  const { alert } = useDialog();
  const listRef = useRef<FlatList<WearLogEntry>>(null);
  const { data, isLoading, refetch, isRefetching } = useWearHistory(30);
  const deleteLog = useDeleteWearLog();

  const logs = data?.logs ?? [];

  useEffect(() => {
    if (scrollToTopTrigger > 0) {
      listRef.current?.scrollToOffset({ offset: 0, animated: true });
    }
  }, [scrollToTopTrigger]);

  const keyExtractor = useCallback((item: WearLogEntry) => item.id, []);

  const handleDelete = (entry: WearLogEntry) => {
    alert(
      'Remove Wear Entry',
      `Remove "${entry.outfitName ?? 'this wear log'}" from history?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => void deleteLog.mutateAsync(entry.id),
        },
      ],
      'warning'
    );
  };

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <Text style={styles.emptySubtitle}>Loading wear history...</Text>
      </View>
    );
  }

  return (
    <FlatList
      ref={listRef}
      {...SMOOTH_FLATLIST_PROPS}
      style={SMOOTH_WEB_SCROLL_STYLE}
      data={logs}
      keyExtractor={keyExtractor}
      refreshing={isRefetching}
      onRefresh={() => void refetch()}
      contentContainerStyle={styles.listContent}
      renderItem={({ item }) => (
        <GlassView variant="card" style={styles.card}>
          <View style={styles.topRow}>
            <View style={styles.titleBlock}>
              <Text style={styles.title}>
                {item.outfitName ?? 'Logged Outfit'}
              </Text>
              <Text style={styles.meta}>
                {formatRelativeDay(item.wornAt)}
                {item.occasion ? ` • ${item.occasion}` : ''}
              </Text>
            </View>
            <Pressable
              disabled={deleteLog.isPending}
              onPress={() => handleDelete(item)}
              style={styles.undoBtn}
            >
              <Text style={styles.undoText}>Undo</Text>
            </Pressable>
          </View>

          <View style={styles.thumbsRow}>
            {item.hydratedItems.map((garment) => {
              const path =
                garment.cutoutUrl ?? garment.thumbnailUrl ?? garment.originalUrl;
              return (
                <View key={`${item.id}-${garment.itemId}`} style={styles.thumbBox}>
                  <Image
                    source={getMediaSource(path)}
                    style={styles.thumb}
                    contentFit={garment.cutoutUrl ? 'contain' : 'cover'}
                  />
                </View>
              );
            })}
          </View>
        </GlassView>
      )}
      ListEmptyComponent={
        <View style={styles.centered}>
          <Text style={styles.emptyTitle}>No wear history yet</Text>
          <Text style={styles.emptySubtitle}>
            Tap "I Wore This" on any saved fit (or "Save & Wore Today" in the
            manual builder) to track what you wear.
          </Text>
        </View>
      }
    />
  );
}

const createStyles = (p: GlobalPalette, t: GlobalTypography) => ({
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  card: {
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
  },
  topRow: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    marginBottom: 10,
    gap: 8,
  },
  titleBlock: {
    flex: 1,
  },
  title: {
    ...t.heading,
    color: p.textPrimary,
    fontSize: 15,
  },
  meta: {
    ...t.bodyMedium,
    color: p.secondaryLight,
    fontSize: 12,
    marginTop: 2,
  },
  undoBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: p.glassElevated,
    borderWidth: 1,
    borderColor: p.glassBorder,
  },
  undoText: {
    ...t.label,
    color: p.textSecondary,
    fontSize: 12,
  },
  thumbsRow: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 8,
  },
  thumbBox: {
    width: 52,
    height: 52,
    borderRadius: 10,
    overflow: 'hidden' as const,
    backgroundColor: p.glassElevated,
    borderWidth: 1,
    borderColor: p.glassBorder,
    padding: 3,
  },
  thumb: {
    width: '100%' as const,
    height: '100%' as const,
    borderRadius: 7,
  },
  centered: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    padding: 32,
    marginTop: 40,
  },
  emptyTitle: {
    ...t.heading,
    color: p.textPrimary,
    fontSize: 17,
    marginBottom: 6,
  },
  emptySubtitle: {
    ...t.body,
    color: p.textSecondary,
    fontSize: 13,
    textAlign: 'center' as const,
  },
});

