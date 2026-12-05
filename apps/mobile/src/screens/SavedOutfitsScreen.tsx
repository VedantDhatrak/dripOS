import type { PopulatedOutfit } from '@dripos/shared';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { OutfitCollageCard } from '../components/OutfitCollageCard';
import {
  useDeleteOutfit,
  useRateOutfit,
  useSavedOutfits,
  useWearOutfit,
} from '../hooks/useOutfits';
import type { GlobalPalette } from '../theme/palette';
import { useTheme, useThemedStyles } from '../theme/ThemeProvider';
import type { GlobalTypography } from '../theme/typography';

export function SavedOutfitsScreen() {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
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
        <Text style={styles.title}>Saved Looks</Text>
        <Text style={styles.subtitle}>
          {data ? `${data.total} saved outfits` : 'Your curated fits'}
        </Text>
      </View>

      {isLoading ? (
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
                Open the Stylist tab to generate and save your favorite combinations.
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const createStyles = (p: GlobalPalette, t: GlobalTypography) => ({
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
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

