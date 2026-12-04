import type { GeneratedOutfitResult } from '@dripos/shared';
import { Image } from 'expo-image';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GapSuggestionCard } from '../components/GapSuggestionCard';
import { OutfitCollageCard } from '../components/OutfitCollageCard';
import {
  useClosetStats,
  useGapAnalysis,
  useRefreshGapAnalysis,
} from '../hooks/useInsights';
import { useGenerateOutfits, useSaveOutfit } from '../hooks/useOutfits';
import { getMediaSource } from '../lib/apiClient';

export function InsightsScreen() {
  const {
    data: stats,
    isLoading: statsLoading,
    refetch: refetchStats,
    isRefetching,
  } = useClosetStats();
  const {
    data: gapData,
    isLoading: gapLoading,
    error: gapError,
    refetch: refetchGaps,
  } = useGapAnalysis();
  const refreshGap = useRefreshGapAnalysis();
  const generateRescue = useGenerateOutfits();
  const saveOutfit = useSaveOutfit();

  const [rescueFits, setRescueFits] = useState<GeneratedOutfitResult[]>([]);
  const [savedSignatures, setSavedSignatures] = useState<Set<string>>(new Set());

  const handleRescueUnpaired = async () => {
    try {
      const res = await generateRescue.mutateAsync({
        occasion: 'Style unpaired neglected clothes',
        mode: 'unpaired_rescue',
        matchMode: 'flexible',
        count: 3,
      });
      setRescueFits(res.outfits);
      if (res.outfits.length === 0) {
        Alert.alert(
          'No Rescue Fits Found',
          'Add more complementary pieces or try clearing old skipped fits.'
        );
      }
    } catch (err) {
      Alert.alert(
        'Rescue Error',
        err instanceof Error ? err.message : 'Could not style unpaired items'
      );
    }
  };

  const handleSaveRescue = async (draft: GeneratedOutfitResult) => {
    try {
      await saveOutfit.mutateAsync({
        name: draft.name,
        occasion: draft.occasion,
        weatherContext: draft.weatherContext,
        source: 'ai_unpaired_rescue',
        items: draft.items,
        stylistNote: draft.stylistNote,
        colorHarmonyNote: draft.colorHarmonyNote,
        isFavorite: true,
        rating: 1,
      });
      setSavedSignatures((prev) => new Set(prev).add(draft.itemSignature));
      void refetchStats();
    } catch (err) {
      Alert.alert(
        'Save Failed',
        err instanceof Error ? err.message : 'Unable to save outfit'
      );
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              void refetchStats();
              void refetchGaps();
            }}
            tintColor="#38BDF8"
          />
        }
      >
        <Text style={styles.title}>Wardrobe Insights</Text>
        <Text style={styles.subtitle}>
          Closet utilization, lonely item rescue, and high-impact buys.
        </Text>

        {statsLoading ? (
          <ActivityIndicator color="#38BDF8" style={styles.loader} />
        ) : stats ? (
          <View style={styles.statsGrid}>
            <View style={styles.statBox}>
              <Text style={styles.statNum}>{stats.totalActive}</Text>
              <Text style={styles.statLabel}>Active</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statNum}>{stats.unpairedCount}</Text>
              <Text style={styles.statLabel}>Unpaired</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statNum}>{stats.totalSavedOutfits}</Text>
              <Text style={styles.statLabel}>Saved Fits</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statNum}>{stats.utilizationPercent}%</Text>
              <Text style={styles.statLabel}>Utilized</Text>
            </View>
          </View>
        ) : null}

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Rescue Lonely Clothes</Text>
          <Pressable
            disabled={generateRescue.isPending}
            onPress={() => void handleRescueUnpaired()}
            style={styles.actionChip}
          >
            <Text style={styles.actionChipText}>
              {generateRescue.isPending ? 'Styling...' : 'Style Unpaired'}
            </Text>
          </Pressable>
        </View>

        {stats && stats.neglectedItems.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.lonelyRow}
          >
            {stats.neglectedItems.map((item) => (
              <View key={item.id} style={styles.lonelyCard}>
                <Image
                  source={getMediaSource(item.thumbnailUrl ?? item.originalUrl)}
                  style={styles.lonelyImg}
                  contentFit="cover"
                />
                <Text numberOfLines={1} style={styles.lonelyName}>
                  {item.name}
                </Text>
              </View>
            ))}
          </ScrollView>
        ) : (
          <Text style={styles.muted}>
            All your active garments have been paired or worn!
          </Text>
        )}

        {rescueFits.map((draft) => (
          <OutfitCollageCard
            key={draft.itemSignature}
            name={draft.name}
            occasion={draft.occasion}
            stylistNote={draft.stylistNote}
            colorHarmonyNote={draft.colorHarmonyNote}
            hydratedItems={draft.hydratedItems}
            isSaved={savedSignatures.has(draft.itemSignature)}
            busy={saveOutfit.isPending}
            onSave={() => void handleSaveRescue(draft)}
          />
        ))}

        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>Top 3 Smart Buys</Text>
            {gapData ? (
              <Text style={styles.cacheHint}>
                {gapData.cached ? 'Cached report' : `Fresh via ${gapData.modelUsed}`}
              </Text>
            ) : null}
          </View>
          <Pressable
            disabled={refreshGap.isPending}
            onPress={() => void refreshGap.mutateAsync()}
            style={styles.actionChip}
          >
            <Text style={styles.actionChipText}>
              {refreshGap.isPending ? 'Analyzing...' : 'Refresh'}
            </Text>
          </Pressable>
        </View>

        {gapLoading ? (
          <ActivityIndicator color="#38BDF8" style={styles.loader} />
        ) : gapError ? (
          <Text style={styles.muted}>
            {gapError instanceof Error
              ? gapError.message
              : 'Upload garments to unlock gap suggestions.'}
          </Text>
        ) : gapData?.report.suggestions.length ? (
          gapData.report.suggestions.map((suggestion, idx) => (
            <GapSuggestionCard
              key={`${suggestion.title}-${idx}`}
              suggestion={suggestion}
              index={idx}
            />
          ))
        ) : (
          <Text style={styles.muted}>No purchase gaps identified yet.</Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0A0A0D',
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '800',
  },
  subtitle: {
    color: '#9CA3AF',
    fontSize: 13,
    marginTop: 2,
    marginBottom: 16,
  },
  loader: {
    marginVertical: 18,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 22,
  },
  statBox: {
    flex: 1,
    backgroundColor: '#141418',
    borderWidth: 1,
    borderColor: '#25252E',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  statNum: {
    color: '#38BDF8',
    fontSize: 19,
    fontWeight: '800',
  },
  statLabel: {
    color: '#9CA3AF',
    fontSize: 11,
    marginTop: 2,
    fontWeight: '600',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
    marginBottom: 12,
  },
  sectionTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
  cacheHint: {
    color: '#71717A',
    fontSize: 11,
    marginTop: 2,
  },
  actionChip: {
    backgroundColor: '#38BDF8',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  actionChipText: {
    color: '#09090B',
    fontSize: 12,
    fontWeight: '700',
  },
  lonelyRow: {
    flexGrow: 0,
    marginBottom: 16,
  },
  lonelyCard: {
    width: 92,
    marginRight: 10,
  },
  lonelyImg: {
    width: 92,
    height: 98,
    borderRadius: 12,
    backgroundColor: '#1C1C22',
    marginBottom: 5,
  },
  lonelyName: {
    color: '#D4D4D8',
    fontSize: 11,
    fontWeight: '600',
  },
  muted: {
    color: '#9CA3AF',
    fontSize: 13,
    marginBottom: 16,
  },
});

