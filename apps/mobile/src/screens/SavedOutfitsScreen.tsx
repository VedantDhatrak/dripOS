import type { PopulatedOutfit } from '@dripos/shared';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ManualOutfitBuilderModal } from '../components/ManualOutfitBuilderModal';
import { OutfitCollageCard } from '../components/OutfitCollageCard';
import { WearHistoryList } from '../components/WearHistoryList';
import {
  useDeleteOutfit,
  useRateOutfit,
  useSavedOutfits,
  useWearOutfit,
} from '../hooks/useOutfits';
import type { GlobalPalette } from '../theme/palette';
import { useTheme, useThemedStyles } from '../theme/ThemeProvider';
import type { GlobalTypography } from '../theme/typography';

type SavedTabMode = 'fits' | 'history';

export function SavedOutfitsScreen() {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [mode, setMode] = useState<SavedTabMode>('fits');
  const [builderVisible, setBuilderVisible] = useState(false);

  const { data, isLoading, isRefetching, refetch } = useSavedOutfits();
  const wearMutation = useWearOutfit();
  const rateMutation = useRateOutfit();
  const deleteMutation = useDeleteOutfit();

  const outfits = data?.outfits ?? [];

  const handleWear = async (outfit: PopulatedOutfit) => {
    try {
      await wearMutation.mutateAsync(outfit.id);
      Alert.alert('Logged', `Marked "${outfit.name}" as worn today.`);
    } catch (err) {
      Alert.alert(
        'Error',
        err instanceof Error ? err.message : 'Unable to log wear'
      );
    }
  };

  const handleDelete = (outfit: PopulatedOutfit) => {
    Alert.alert('Remove Saved Fit', `Remove "${outfit.name}" from saved looks?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => void deleteMutation.mutateAsync(outfit.id),
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.title}>Saved Looks</Text>
          <Text style={styles.subtitle}>
            {data ? `${data.total} saved outfits` : 'Your curated fits'}
          </Text>
        </View>
        <Pressable
          onPress={() => setBuilderVisible(true)}
          style={styles.buildBtn}
        >
          <Text style={styles.buildBtnText}>+ Build Fit</Text>
        </Pressable>
      </View>

      <View style={styles.segmentRow}>
        <Pressable
          onPress={() => setMode('fits')}
          style={[styles.segmentBtn, mode === 'fits' && styles.segmentActive]}
        >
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
        >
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
        <WearHistoryList />
      ) : isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={palette.secondaryLight} size="large" />
        </View>
      ) : (
        <FlatList
          data={outfits}
          keyExtractor={(item) => item.id}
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
              <Text style={styles.emptyTitle}>No saved outfits yet</Text>
              <Text style={styles.emptySubtitle}>
                Tap "+ Build Fit" above or open the Stylist tab to generate and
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
    gap: 8,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: p.glassSurface,
    borderWidth: 1,
    borderColor: p.glassBorder,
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
    paddingBottom: 24,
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
