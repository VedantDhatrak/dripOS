import { Ionicons } from '@expo/vector-icons';
import type { GeneratedOutfitResult } from '@dripos/shared';
import { Image } from 'expo-image';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GapSuggestionCard } from '../components/GapSuggestionCard';
import { GlassView } from '../components/GlassView';
import { OutfitCollageCard } from '../components/OutfitCollageCard';
import { useDialog } from '../context/DialogContext';
import {
  useClosetStats,
  useGapAnalysis,
  useRefreshGapAnalysis,
} from '../hooks/useInsights';
import { useGenerateOutfits, useSaveOutfit } from '../hooks/useOutfits';
import { getMediaSource } from '../lib/apiClient';
import {
  SMOOTH_HORIZONTAL_SCROLL_PROPS,
  SMOOTH_SCROLL_VIEW_PROPS,
  SMOOTH_WEB_SCROLL_STYLE,
} from '../lib/scrollConfig';
import type { GlobalPalette } from '../theme/palette';
import { useTheme, useThemedStyles } from '../theme/ThemeProvider';
import type { GlobalTypography } from '../theme/typography';

interface InsightsScreenProps {
  scrollToTopTrigger?: number;
}

export function InsightsScreen({
  scrollToTopTrigger = 0,
}: InsightsScreenProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { alert } = useDialog();
  const scrollViewRef = useRef<ComponentRef<typeof ScrollView>>(null);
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

  useEffect(() => {
    if (scrollToTopTrigger > 0) {
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
    }
  }, [scrollToTopTrigger]);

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
        alert(
          'No Rescue Fits Found',
          'Add more complementary pieces or try clearing old skipped fits.',
          undefined,
          'warning'
        );
      }
    } catch (err) {
      alert(
        'Rescue Error',
        err instanceof Error ? err.message : 'Could not style unpaired items',
        undefined,
        'error'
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
      alert(
        'Save Failed',
        err instanceof Error ? err.message : 'Unable to save outfit',
        undefined,
        'error'
      );
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <ScrollView
        ref={scrollViewRef}
        {...SMOOTH_SCROLL_VIEW_PROPS}
        style={SMOOTH_WEB_SCROLL_STYLE}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              void refetchStats();
              void refetchGaps();
            }}
            tintColor={palette.secondaryLight}
          />
        }
      >
        <Text style={styles.title}>Wardrobe Insights</Text>
        <Text style={styles.subtitle}>
          Closet utilization, lonely item rescue, and high-impact buys.
        </Text>

        {statsLoading ? (
          <ActivityIndicator color={palette.secondaryLight} style={styles.loader} />
        ) : stats ? (
          <View style={styles.statsWrap}>
            <GlassView variant="card" style={styles.heroStatCard}>
              <View style={styles.heroStatTop}>
                <View>
                  <Text style={styles.heroStatLabel}>WARDROBE UTILIZATION</Text>
                  <Text style={styles.heroStatSub}>
                    Percentage of active pieces worn or styled
                  </Text>
                </View>
                <Text style={styles.heroStatNum}>
                  {stats.utilizationPercent}%
                </Text>
              </View>
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${Math.max(
                        4,
                        Math.min(100, stats.utilizationPercent)
                      )}%`,
                    },
                  ]}
                />
              </View>
            </GlassView>

            <View style={styles.statsGrid}>
              <GlassView variant="card" style={styles.statBox}>
                <Text style={styles.statNum}>{stats.totalActive}</Text>
                <Text style={styles.statLabel}>Active</Text>
              </GlassView>
              <GlassView variant="card" style={styles.statBox}>
                <Text style={styles.statNum}>{stats.unpairedCount}</Text>
                <Text style={styles.statLabel}>Unpaired</Text>
              </GlassView>
              <GlassView variant="card" style={styles.statBox}>
                <Text style={styles.statNum}>{stats.totalSavedOutfits}</Text>
                <Text style={styles.statLabel}>Saved Fits</Text>
              </GlassView>
            </View>
          </View>
        ) : null}

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Rescue Lonely Clothes</Text>
          <Pressable
            disabled={
              generateRescue.isPending ||
              !stats ||
              stats.neglectedItems.length === 0
            }
            onPress={() => void handleRescueUnpaired()}
            style={[
              styles.actionChip,
              (!stats || stats.neglectedItems.length === 0) &&
                styles.actionChipDisabled,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Style Unpaired Clothes"
          >
            <Ionicons
              name="sparkles-outline"
              size={14}
              color={palette.onSecondary}
            />
            <Text style={styles.actionChipText}>
              {generateRescue.isPending ? 'Styling...' : 'Style Unpaired'}
            </Text>
          </Pressable>
        </View>

        {stats && stats.neglectedItems.length > 0 ? (
          <ScrollView
            {...SMOOTH_HORIZONTAL_SCROLL_PROPS}
            style={[styles.lonelyRow, SMOOTH_WEB_SCROLL_STYLE]}
          >
            {stats.neglectedItems.map((item) => (
              <GlassView key={item.id} variant="card" style={styles.lonelyCard}>
                <Image
                  source={getMediaSource(item.thumbnailUrl ?? item.originalUrl)}
                  style={styles.lonelyImg}
                  contentFit="cover"
                />
                <Text numberOfLines={1} style={styles.lonelyName}>
                  {item.name}
                </Text>
              </GlassView>
            ))}
          </ScrollView>
        ) : (
          <GlassView variant="card" style={styles.infoCard}>
            <Ionicons
              name="checkmark-circle-outline"
              size={18}
              color={palette.success}
            />
            <Text style={styles.infoCardText}>
              All your active garments have been paired or worn!
            </Text>
          </GlassView>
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
                {gapData.cached ? 'Updated recently' : 'Freshly analyzed'}
              </Text>
            ) : null}
          </View>
          <Pressable
            disabled={refreshGap.isPending}
            onPress={() => void refreshGap.mutateAsync()}
            style={styles.actionChip}
            accessibilityRole="button"
            accessibilityLabel="Refresh Smart Buys"
          >
            <Ionicons
              name="refresh-outline"
              size={14}
              color={palette.onSecondary}
            />
            <Text style={styles.actionChipText}>
              {refreshGap.isPending ? 'Analyzing...' : 'Refresh'}
            </Text>
          </Pressable>
        </View>

        {gapLoading ? (
          <ActivityIndicator color={palette.secondaryLight} style={styles.loader} />
        ) : gapError ? (
          <GlassView variant="card" style={styles.infoCard}>
            <Text style={styles.infoCardText}>
              {gapError instanceof Error
                ? gapError.message
                : 'Upload garments to unlock gap suggestions.'}
            </Text>
          </GlassView>
        ) : gapData?.report.suggestions.length ? (
          gapData.report.suggestions.map((suggestion, idx) => (
            <GapSuggestionCard
              key={`${suggestion.title}-${idx}`}
              suggestion={suggestion}
              index={idx}
            />
          ))
        ) : (
          <GlassView variant="card" style={styles.infoCard}>
            <Text style={styles.infoCardText}>
              No purchase gaps identified yet.
            </Text>
          </GlassView>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (p: GlobalPalette, t: GlobalTypography) => ({
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  content: {
    padding: 16,
    paddingBottom: 112,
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
    marginBottom: 16,
  },
  loader: {
    marginVertical: 18,
  },
  statsWrap: {
    gap: 10,
    marginBottom: 22,
  },
  heroStatCard: {
    borderRadius: 16,
    padding: 15,
    gap: 12,
  },
  heroStatTop: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: 12,
  },
  heroStatLabel: {
    ...t.button,
    color: p.textMuted,
    fontSize: 10,
    letterSpacing: 1,
  },
  heroStatSub: {
    ...t.body,
    color: p.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  heroStatNum: {
    ...t.display,
    color: p.secondaryLight,
    fontSize: 28,
  },
  progressTrack: {
    height: 7,
    borderRadius: 999,
    backgroundColor: p.glassSurface,
    overflow: 'hidden' as const,
  },
  progressFill: {
    height: '100%' as const,
    borderRadius: 999,
    backgroundColor: p.secondaryLight,
  },
  statsGrid: {
    flexDirection: 'row' as const,
    gap: 8,
  },
  statBox: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center' as const,
  },
  statNum: {
    ...t.heading,
    color: p.secondaryLight,
    fontSize: 19,
  },
  statLabel: {
    ...t.label,
    color: p.textSecondary,
    fontSize: 11,
    marginTop: 2,
  },
  sectionHeader: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    marginTop: 6,
    marginBottom: 12,
  },
  sectionTitle: {
    ...t.heading,
    color: p.textPrimary,
    fontSize: 17,
  },
  cacheHint: {
    ...t.body,
    color: p.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  actionChip: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 5,
    backgroundColor: p.secondary,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  actionChipDisabled: {
    opacity: 0.45,
  },
  actionChipText: {
    ...t.button,
    color: p.onSecondary,
    fontSize: 12,
  },
  lonelyRow: {
    flexGrow: 0,
    marginBottom: 16,
  },
  lonelyCard: {
    width: 102,
    borderRadius: 14,
    padding: 6,
    marginRight: 10,
  },
  lonelyImg: {
    width: '100%' as const,
    height: 98,
    borderRadius: 10,
    backgroundColor: p.primaryElevated,
    marginBottom: 6,
  },
  lonelyName: {
    ...t.label,
    color: p.textPrimary,
    fontSize: 11,
    paddingHorizontal: 2,
  },
  infoCard: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
  },
  infoCardText: {
    ...t.body,
    flex: 1,
    color: p.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
});

