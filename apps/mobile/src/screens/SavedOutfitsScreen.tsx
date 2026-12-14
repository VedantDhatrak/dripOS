import { Ionicons } from '@expo/vector-icons';
import type { PopulatedOutfit } from '@dripos/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ManualOutfitBuilderModal } from '../components/ManualOutfitBuilderModal';
import { OutfitCollageCard } from '../components/OutfitCollageCard';
import { WearHistoryList } from '../components/WearHistoryList';
import { useDialog } from '../context/DialogContext';
import {
  useDeleteOutfit,
  useRateOutfit,
  useSavedOutfits,
  useWearOutfit,
} from '../hooks/useOutfits';
import {
  SMOOTH_FLATLIST_PROPS,
  SMOOTH_WEB_SCROLL_STYLE,
} from '../lib/scrollConfig';
import type { GlobalPalette } from '../theme/palette';
import { useTheme, useThemedStyles } from '../theme/ThemeProvider';
import type { GlobalTypography } from '../theme/typography';

type SavedTabMode = 'fits' | 'history';

interface SavedOutfitsScreenProps {
  scrollToTopTrigger?: number;
}

export function SavedOutfitsScreen({
  scrollToTopTrigger = 0,
}: SavedOutfitsScreenProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { alert } = useDialog();
  const listRef = useRef<FlatList<PopulatedOutfit>>(null);
  const [mode, setMode] = useState<SavedTabMode>('fits');
  const [builderVisible, setBuilderVisible] = useState(false);

  const { data, isLoading, isRefetching, refetch } = useSavedOutfits();
  const wearMutation = useWearOutfit();
  const rateMutation = useRateOutfit();
  const deleteMutation = useDeleteOutfit();

  const outfits = data?.outfits ?? [];

  useEffect(() => {
    if (scrollToTopTrigger > 0 && mode === 'fits') {
      listRef.current?.scrollToOffset({ offset: 0, animated: true });
    }
  }, [scrollToTopTrigger, mode]);

  const keyExtractor = useCallback((item: PopulatedOutfit) => item.id, []);

  const handleWear = async (outfit: PopulatedOutfit) => {
    try {
      await wearMutation.mutateAsync(outfit.id);
      alert('Logged', `Marked "${outfit.name}" as worn today.`, undefined, 'success');
    } catch (err) {
      alert(
        'Error',
        err instanceof Error ? err.message : 'Unable to log wear',
        undefined,
        'error'
      );
    }
  };

  const handleDelete = (outfit: PopulatedOutfit) => {
    alert(
      'Remove Saved Fit',
      `Remove "${outfit.name}" from saved looks?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => void deleteMutation.mutateAsync(outfit.id),
        },
      ],
      'warning'
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.title}>Saved Looks</Text>
          <Text style={styles.subtitle}>
            {data
              ? `${data.total} ${data.total === 1 ? 'saved outfit' : 'saved outfits'}`
              : 'Your curated fits'}
          </Text>
        </View>
        <Pressable
          onPress={() => setBuilderVisible(true)}
          style={styles.buildBtn}
          accessibilityRole="button"
          accessibilityLabel="Build Fit"
        >
          <Ionicons name="add" size={16} color={palette.onSecondary} />
          <Text style={styles.buildBtnText}>Build Fit</Text>
        </Pressable>
      </View>

      <View style={styles.segmentRow}>
        <Pressable
          onPress={() => setMode('fits')}
          style={[styles.segmentBtn, mode === 'fits' && styles.segmentActive]}
          accessibilityRole="tab"
          accessibilityState={{ selected: mode === 'fits' }}
        >
          <Ionicons
            name="bookmark-outline"
            size={15}
            color={
              mode === 'fits' ? palette.secondaryLight : palette.textSecondary
            }
          />
          <Text
            style={[
              styles.segmentText,
              mode === 'fits' && styles.segmentTextActive,
            ]}
          >
            Saved Fits
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setMode('history')}
          style={[styles.segmentBtn, mode === 'history' && styles.segmentActive]}
          accessibilityRole="tab"
          accessibilityState={{ selected: mode === 'history' }}
        >
          <Ionicons
            name="time-outline"
            size={15}
            color={
              mode === 'history'
                ? palette.secondaryLight
                : palette.textSecondary
            }
          />
          <Text
            style={[
              styles.segmentText,
              mode === 'history' && styles.segmentTextActive,
            ]}
          >
            Wear History
          </Text>
        </Pressable>
      </View>

      {mode === 'history' ? (
        <WearHistoryList scrollToTopTrigger={scrollToTopTrigger} />
      ) : isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={palette.secondaryLight} size="large" />
        </View>
      ) : (
        <FlatList
          ref={listRef}
          {...SMOOTH_FLATLIST_PROPS}
          style={SMOOTH_WEB_SCROLL_STYLE}
          data={outfits}
          keyExtractor={keyExtractor}
          refreshing={isRefetching}
          onRefresh={() => void refetch()}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <OutfitCollageCard
              name={item.name}
              occasion={item.occasion}
              stylistNote={item.stylistNote}
              colorHarmonyNote={item.colorHarmonyNote}
              hydratedItems={item.hydratedItems}
              wornCount={item.wornCount}
              rating={item.rating}
              busy={
                wearMutation.isPending ||
                rateMutation.isPending ||
                deleteMutation.isPending
              }
              onWear={() => void handleWear(item)}
              onLike={() =>
                void rateMutation.mutateAsync({ id: item.id, rating: 1 })
              }
              onDislike={() =>
                void rateMutation.mutateAsync({ id: item.id, rating: -1 })
              }
              onDelete={() => handleDelete(item)}
            />
          )}
          ListEmptyComponent={
            <View style={styles.centered}>
              <Ionicons
                name="bookmark-outline"
                size={32}
                color={palette.textMuted}
                style={styles.emptyIcon}
              />
              <Text style={styles.emptyTitle}>No saved outfits yet</Text>
              <Text style={styles.emptySubtitle}>
                Tap "Build Fit" above or open the Stylist tab to generate and
                save your favorite combinations.
              </Text>
            </View>
          }
        />
      )}

      <ManualOutfitBuilderModal
        visible={builderVisible}
        onClose={() => setBuilderVisible(false)}
      />
    </SafeAreaView>
  );
}

const createStyles = (p: GlobalPalette, t: GlobalTypography) => ({
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  header: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 10,
    gap: 12,
  },
  headerText: {
    flex: 1,
  },
  title: {
    ...t.display,
    color: p.textPrimary,
    fontSize: 24,
  },
  subtitle: {
    ...t.body,
    color: p.textSecondary,
    fontSize: 13,
    marginTop: 2,
  },
  buildBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 5,
    backgroundColor: p.secondary,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  buildBtnText: {
    ...t.button,
    color: p.onSecondary,
    fontSize: 13,
  },
  segmentRow: {
    flexDirection: 'row' as const,
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 4,
    borderRadius: 999,
    backgroundColor: p.glassSurface,
    borderWidth: 1,
    borderColor: p.glassBorder,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row' as const,
    justifyContent: 'center' as const,
    gap: 6,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center' as const,
  },
  segmentActive: {
    backgroundColor: p.secondarySoft,
    borderColor: p.secondaryBorder,
  },
  segmentText: {
    ...t.label,
    color: p.textSecondary,
    fontSize: 13,
  },
  segmentTextActive: {
    ...t.button,
    color: p.secondaryLight,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 112,
  },
  centered: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    padding: 32,
    marginTop: 40,
  },
  emptyIcon: {
    marginBottom: 10,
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
