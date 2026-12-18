import { Ionicons } from '@expo/vector-icons';
import type {
  GeneratedOutfitResult,
  Season,
  StyleVibe,
} from '@dripos/shared';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  LayoutAnimation,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  UIManager,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AnchorPickerModal } from '../components/AnchorPickerModal';
import { GlassView } from '../components/GlassView';
import { OutfitCollageCard } from '../components/OutfitCollageCard';
import { useDialog } from '../context/DialogContext';
import { useGenerateOutfits, useSaveOutfit } from '../hooks/useOutfits';
import { useWardrobeItems } from '../hooks/useWardrobe';
import { getMediaSource } from '../lib/apiClient';
import {
  SMOOTH_HORIZONTAL_SCROLL_PROPS,
  SMOOTH_SCROLL_VIEW_PROPS,
  SMOOTH_WEB_SCROLL_STYLE,
} from '../lib/scrollConfig';
import type { GlobalPalette } from '../theme/palette';
import { useTheme, useThemedStyles } from '../theme/ThemeProvider';
import type { GlobalTypography } from '../theme/typography';

if (
  Platform.OS === 'android' &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const OCCASION_PRESETS = [
  'Anything / Everyday',
  'Casual Hangout',
  'Office Smart Casual',
  'College / Campus',
  'Date Night',
  'Gym / Athleisure',
  'Party / Night Out',
  'Ethnic / Festive',
  'Travel',
];

const WEATHER_OPTIONS: Array<{
  value: Season | undefined;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}> = [
  { value: undefined, label: 'Any Weather', icon: 'partly-sunny-outline' },
  { value: 'all_season', label: 'All Season', icon: 'infinite-outline' },
  { value: 'summer', label: 'Summer', icon: 'sunny-outline' },
  { value: 'monsoon', label: 'Monsoon', icon: 'rainy-outline' },
  { value: 'winter', label: 'Winter', icon: 'snow-outline' },
];

const VIBE_OPTIONS: Array<{ value: StyleVibe | undefined; label: string }> = [
  { value: undefined, label: 'Any Vibe' },
  { value: 'casual', label: 'Casual' },
  { value: 'smart_casual', label: 'Smart Casual' },
  { value: 'streetwear', label: 'Streetwear' },
  { value: 'minimalist', label: 'Minimalist' },
  { value: 'formal', label: 'Formal' },
  { value: 'ethnic', label: 'Ethnic' },
  { value: 'athleisure', label: 'Athleisure' },
];

const QUICK_PROMPTS: Array<{
  label: string;
  occasion: string;
  vibe?: StyleVibe;
  weather?: Season;
}> = [
  {
    label: 'Minimalist Coffee Run',
    occasion: 'Casual Hangout',
    vibe: 'minimalist',
  },
  {
    label: 'Sharp Office Fit',
    occasion: 'Office Smart Casual',
    vibe: 'smart_casual',
  },
  {
    label: 'Evening Date Night',
    occasion: 'Date Night',
    vibe: 'smart_casual',
  },
];

interface StylistScreenProps {
  scrollToTopTrigger?: number;
}

export function StylistScreen({ scrollToTopTrigger = 0 }: StylistScreenProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { alert } = useDialog();
  const scrollViewRef = useRef<ComponentRef<typeof ScrollView>>(null);

  const [occasion, setOccasion] = useState('Anything / Everyday');
  const [weather, setWeather] = useState<Season | undefined>(undefined);
  const [vibe, setVibe] = useState<StyleVibe | undefined>(undefined);
  const [matchMode, setMatchMode] = useState<'flexible' | 'strict'>('flexible');
  const [rescueUnpaired, setRescueUnpaired] = useState(false);
  const [anchorIds, setAnchorIds] = useState<string[]>([]);
  const [anchorModalOpen, setAnchorModalOpen] = useState(false);
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const [drafts, setDrafts] = useState<GeneratedOutfitResult[]>([]);
  const [fallbackNote, setFallbackNote] = useState<string | undefined>(undefined);
  const [savedSignatures, setSavedSignatures] = useState<Set<string>>(new Set());
  const [occasionFocused, setOccasionFocused] = useState(false);

  const generateMutation = useGenerateOutfits();
  const saveMutation = useSaveOutfit();
  const { data: wardrobeData } = useWardrobeItems({ status: 'active', limit: 60 });

  const pinnedItems = useMemo(() => {
    if (anchorIds.length === 0) return [];
    const byId = new Map((wardrobeData?.items ?? []).map((item) => [item.id, item]));
    return anchorIds
      .map((id) => byId.get(id))
      .filter((item): item is NonNullable<typeof item> => Boolean(item));
  }, [anchorIds, wardrobeData?.items]);

  const activeWeatherOpt =
    WEATHER_OPTIONS.find((opt) => opt.value === weather) ?? WEATHER_OPTIONS[0];
  const activeVibeOpt =
    VIBE_OPTIONS.find((opt) => opt.value === vibe) ?? VIBE_OPTIONS[0];
  const activeTuneCount =
    (weather ? 1 : 0) + (vibe ? 1 : 0) + (matchMode === 'strict' ? 1 : 0);

  useEffect(() => {
    if (scrollToTopTrigger > 0) {
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
    }
  }, [scrollToTopTrigger]);

  const toggleFilters = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setFiltersExpanded((prev) => !prev);
  };

  const toggleAnchor = (id: string) => {
    setAnchorIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= 2) {
        return [prev[1], id];
      }
      return [...prev, id];
    });
  };

  const runGenerate = async (overrides?: {
    occasion?: string;
    weather?: Season;
    vibe?: StyleVibe;
  }) => {
    const targetOccasion = overrides?.occasion ?? occasion;
    const targetWeather = overrides?.weather ?? weather;
    const targetVibe = overrides?.vibe ?? vibe;

    try {
      const res = await generateMutation.mutateAsync({
        occasion: targetOccasion.trim() || undefined,
        weather: targetWeather,
        vibe: targetVibe,
        mode: rescueUnpaired ? 'unpaired_rescue' : 'standard',
        matchMode,
        anchorItemIds: anchorIds.length > 0 ? anchorIds : undefined,
        count: 4,
      });
      setDrafts(res.outfits);
      setFallbackNote(res.usedFallback ? res.fallbackReason : undefined);
      if (filtersExpanded && res.outfits.length > 0) {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setFiltersExpanded(false);
      }
      if (res.outfits.length === 0) {
        alert(
          'No New Outfits Found',
          'You may have already saved or skipped all combinations for your current items. Try adding more pieces or clearing filters.',
          undefined,
          'warning'
        );
      }
    } catch (err) {
      alert(
        'Stylist Error',
        err instanceof Error ? err.message : 'Could not generate outfits',
        undefined,
        'error'
      );
    }
  };

  const handleSaveOrRate = async (
    draft: GeneratedOutfitResult,
    isFavorite: boolean,
    rating: -1 | 0 | 1
  ) => {
    try {
      await saveMutation.mutateAsync({
        name: draft.name,
        occasion: draft.occasion,
        weatherContext: draft.weatherContext,
        source: draft.source,
        items: draft.items,
        stylistNote: draft.stylistNote,
        colorHarmonyNote: draft.colorHarmonyNote,
        isFavorite,
        rating,
      });

      if (isFavorite) {
        setSavedSignatures((prev) => new Set(prev).add(draft.itemSignature));
      } else if (rating === -1) {
        setDrafts((prev) =>
          prev.filter((d) => d.itemSignature !== draft.itemSignature)
        );
      }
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
      >
        {/* Editorial Studio Header */}
        <View style={styles.header}>
          <View style={styles.headerCopy}>
            <View style={styles.eyebrowRow}>
              <Ionicons
                name="sparkles"
                size={11}
                color={palette.secondaryLight}
              />
              <Text style={styles.eyebrow}>AI STYLE STUDIO</Text>
            </View>
            <Text style={styles.title}>Curate Your Fit</Text>
          </View>
          <Pressable
            onPress={() =>
              setMatchMode((prev) =>
                prev === 'flexible' ? 'strict' : 'flexible'
              )
            }
            style={[
              styles.modeBadge,
              matchMode === 'strict' && styles.modeBadgeStrict,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Toggle filter strictness"
          >
            <View
              style={[
                styles.modeDot,
                matchMode === 'strict' && styles.modeDotStrict,
              ]}
            />
            <Text
              style={[
                styles.modeBadgeText,
                matchMode === 'strict' && styles.modeBadgeTextStrict,
              ]}
            >
              {matchMode === 'strict' ? 'Strict' : 'Flexible'}
            </Text>
          </Pressable>
        </View>

        {/* Hero Prompt Card */}
        <GlassView variant="elevated" blur style={styles.studioCard}>
          <LinearGradient
            pointerEvents="none"
            colors={[palette.secondarySoft, 'transparent']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.studioGlow}
          />

          <View
            style={[
              styles.promptWrap,
              occasionFocused && styles.promptWrapFocused,
            ]}
          >
            <Ionicons
              name="compass-outline"
              size={18}
              color={
                occasionFocused ? palette.secondaryLight : palette.textMuted
              }
            />
            <TextInput
              value={occasion}
              onChangeText={setOccasion}
              placeholder="Where are you heading today?"
              placeholderTextColor={palette.textMuted}
              returnKeyType="done"
              onFocus={() => setOccasionFocused(true)}
              onBlur={() => setOccasionFocused(false)}
              style={styles.promptInput}
            />
            {occasion.length > 0 && (
              <Pressable
                onPress={() => setOccasion('')}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Clear occasion"
              >
                <Ionicons
                  name="close-circle"
                  size={17}
                  color={palette.textMuted}
                />
              </Pressable>
            )}
          </View>

          {/* Quick Occasion Pills */}
          <ScrollView
            {...SMOOTH_HORIZONTAL_SCROLL_PROPS}
            style={[styles.occasionRow, SMOOTH_WEB_SCROLL_STYLE]}
          >
            {OCCASION_PRESETS.map((preset) => {
              const active = occasion === preset;
              return (
                <Pressable
                  key={preset}
                  onPress={() => setOccasion(preset)}
                  style={[styles.pill, active && styles.pillActive]}
                >
                  <Text style={[styles.pillText, active && styles.pillTextActive]}>
                    {preset}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Compact Refine Strip */}
          <View style={styles.refineRow}>
            <Pressable
              onPress={toggleFilters}
              style={[
                styles.refinePill,
                (filtersExpanded || activeTuneCount > 0) &&
                  styles.refinePillActive,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Customize weather and vibe filters"
            >
              <Ionicons
                name="options-outline"
                size={14}
                color={
                  filtersExpanded || activeTuneCount > 0
                    ? palette.secondaryLight
                    : palette.textSecondary
                }
              />
              <Text
                style={[
                  styles.refineText,
                  (filtersExpanded || activeTuneCount > 0) &&
                    styles.refineTextActive,
                ]}
              >
                {activeTuneCount > 0
                  ? `${activeWeatherOpt.label} • ${activeVibeOpt.label}`
                  : 'Weather & Vibe'}
              </Text>
              <Ionicons
                name={filtersExpanded ? 'chevron-up' : 'chevron-down'}
                size={13}
                color={
                  filtersExpanded || activeTuneCount > 0
                    ? palette.secondaryLight
                    : palette.textMuted
                }
              />
            </Pressable>

            <Pressable
              onPress={() => setRescueUnpaired((prev) => !prev)}
              style={[
                styles.anchorPill,
                rescueUnpaired && styles.refinePillActive,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Prioritize unworn or unpaired clothes"
            >
              <Ionicons
                name="refresh-outline"
                size={14}
                color={
                  rescueUnpaired
                    ? palette.secondaryLight
                    : palette.textSecondary
                }
              />
              <Text
                style={[
                  styles.refineText,
                  rescueUnpaired && styles.refineTextActive,
                ]}
              >
                Unworn
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setAnchorModalOpen(true)}
              style={[
                styles.anchorPill,
                anchorIds.length > 0 && styles.refinePillActive,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Pin anchor pieces"
            >
              <Ionicons
                name="pin-outline"
                size={14}
                color={
                  anchorIds.length > 0
                    ? palette.secondaryLight
                    : palette.textSecondary
                }
              />
              <Text
                style={[
                  styles.refineText,
                  anchorIds.length > 0 && styles.refineTextActive,
                ]}
              >
                {anchorIds.length > 0 ? `${anchorIds.length} Pinned` : 'Pin'}
              </Text>
            </Pressable>
          </View>

          {/* Pinned Anchor Preview Strip */}
          {pinnedItems.length > 0 && (
            <View style={styles.pinnedStrip}>
              <Text style={styles.pinnedLabel}>STYLING AROUND</Text>
              <View style={styles.pinnedList}>
                {pinnedItems.map((item) => {
                  const thumb =
                    item.media.cutoutUrl ??
                    item.media.thumbnailUrl ??
                    item.media.originalUrl;
                  return (
                    <Pressable
                      key={item.id}
                      onPress={() => toggleAnchor(item.id)}
                      style={styles.pinnedChip}
                    >
                      <Image
                        source={getMediaSource(thumb)}
                        style={styles.pinnedThumb}
                        contentFit={item.media.cutoutUrl ? 'contain' : 'cover'}
                      />
                      <Text numberOfLines={1} style={styles.pinnedName}>
                        {item.name}
                      </Text>
                      <Ionicons
                        name="close"
                        size={13}
                        color={palette.textMuted}
                      />
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}

          {/* Expandable Fine-Tune Drawer */}
          {filtersExpanded && (
            <View style={styles.drawer}>
              <View style={styles.drawerDivider} />
              <Text style={styles.drawerLabel}>WEATHER</Text>
              <ScrollView
                {...SMOOTH_HORIZONTAL_SCROLL_PROPS}
                style={[styles.drawerChips, SMOOTH_WEB_SCROLL_STYLE]}
              >
                {WEATHER_OPTIONS.map((opt) => {
                  const active = weather === opt.value;
                  return (
                    <Pressable
                      key={opt.label}
                      onPress={() => setWeather(opt.value)}
                      style={[styles.pill, active && styles.pillActive]}
                    >
                      <Ionicons
                        name={opt.icon}
                        size={13}
                        color={
                          active ? palette.onSecondary : palette.textSecondary
                        }
                      />
                      <Text
                        style={[
                          styles.pillText,
                          active && styles.pillTextActive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <Text style={styles.drawerLabel}>STYLE VIBE</Text>
              <ScrollView
                {...SMOOTH_HORIZONTAL_SCROLL_PROPS}
                style={[styles.drawerChips, SMOOTH_WEB_SCROLL_STYLE]}
              >
                {VIBE_OPTIONS.map((opt) => {
                  const active = vibe === opt.value;
                  return (
                    <Pressable
                      key={opt.label}
                      onPress={() => setVibe(opt.value)}
                      style={[styles.pill, active && styles.pillActive]}
                    >
                      <Text
                        style={[
                          styles.pillText,
                          active && styles.pillTextActive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          )}

          {/* Primary Generate CTA */}
          <Pressable
            disabled={generateMutation.isPending}
            onPress={() => void runGenerate()}
            style={styles.generateBtn}
            accessibilityRole="button"
            accessibilityLabel="Generate Outfits"
          >
            {generateMutation.isPending ? (
              <>
                <ActivityIndicator color={palette.onSecondary} size="small" />
                <Text style={styles.generateText}>Curating Looks...</Text>
              </>
            ) : (
              <>
                <Ionicons
                  name="sparkles"
                  size={17}
                  color={palette.onSecondary}
                />
                <Text style={styles.generateText}>
                  {drafts.length > 0 ? 'Refresh Looks' : 'Generate Looks'}
                </Text>
              </>
            )}
          </Pressable>
        </GlassView>

        {fallbackNote ? (
          <View style={styles.fallbackBanner}>
            <Ionicons
              name="information-circle-outline"
              size={15}
              color={palette.secondaryLight}
            />
            <Text style={styles.fallbackText}>{fallbackNote}</Text>
          </View>
        ) : null}

        {/* Empty / Lookbook States */}
        {drafts.length === 0 && !generateMutation.isPending ? (
          <GlassView variant="card" style={styles.emptyCard}>
            <View style={styles.emptyIconBadge}>
              <Ionicons
                name="layers-outline"
                size={24}
                color={palette.secondaryLight}
              />
            </View>
            <Text style={styles.emptyTitle}>Your Lookbook Awaits</Text>
            <Text style={styles.emptySubtitle}>
              Try a quick direction below or set your own brief above to build
              4 outfits from your closet.
            </Text>

            <View style={styles.quickPromptsWrap}>
              {QUICK_PROMPTS.map((qp) => (
                <Pressable
                  key={qp.label}
                  onPress={() => {
                    setOccasion(qp.occasion);
                    setVibe(qp.vibe);
                    setWeather(qp.weather);
                    void runGenerate({
                      occasion: qp.occasion,
                      vibe: qp.vibe,
                      weather: qp.weather,
                    });
                  }}
                  style={styles.quickPromptChip}
                >
                  <Ionicons
                    name="flash-outline"
                    size={13}
                    color={palette.secondaryLight}
                  />
                  <Text style={styles.quickPromptText}>{qp.label}</Text>
                </Pressable>
              ))}
            </View>
          </GlassView>
        ) : null}

        {drafts.length > 0 && (
          <View style={styles.lookbookHeader}>
            <Text style={styles.lookbookEyebrow}>
              CURATED LOOKBOOK • {drafts.length}{' '}
              {drafts.length === 1 ? 'FIT' : 'FITS'}
            </Text>
            <Text style={styles.lookbookHint}>Heart to save • Skip to swap</Text>
          </View>
        )}

        {drafts.map((draft) => (
          <OutfitCollageCard
            key={draft.itemSignature}
            name={draft.name}
            occasion={draft.occasion}
            stylistNote={draft.stylistNote}
            colorHarmonyNote={draft.colorHarmonyNote}
            hydratedItems={draft.hydratedItems}
            isSaved={savedSignatures.has(draft.itemSignature)}
            busy={saveMutation.isPending}
            onSave={() => void handleSaveOrRate(draft, true, 1)}
            onDislike={() => void handleSaveOrRate(draft, false, -1)}
          />
        ))}
      </ScrollView>

      <AnchorPickerModal
        visible={anchorModalOpen}
        selectedIds={anchorIds}
        onToggleId={toggleAnchor}
        onClose={() => setAnchorModalOpen(false)}
      />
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
  header: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'flex-end' as const,
    marginBottom: 14,
  },
  headerCopy: {
    flex: 1,
  },
  eyebrowRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 5,
    marginBottom: 3,
  },
  eyebrow: {
    ...t.button,
    color: p.secondaryLight,
    fontSize: 10,
    letterSpacing: 1.2,
  },
  title: {
    ...t.display,
    color: p.textPrimary,
    fontSize: 26,
  },
  modeBadge: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: p.glassSurface,
    borderWidth: 1,
    borderColor: p.glassBorder,
  },
  modeBadgeStrict: {
    backgroundColor: p.secondarySoft,
    borderColor: p.secondaryBorder,
  },
  modeDot: {
    width: 6,
    height: 6,
    borderRadius: 999,
    backgroundColor: p.success,
  },
  modeDotStrict: {
    backgroundColor: p.secondaryLight,
  },
  modeBadgeText: {
    ...t.label,
    color: p.textSecondary,
    fontSize: 11,
  },
  modeBadgeTextStrict: {
    color: p.secondaryLight,
  },
  studioCard: {
    borderRadius: 22,
    padding: 15,
    marginBottom: 16,
    gap: 11,
  },
  studioGlow: {
    position: 'absolute' as const,
    top: 0,
    left: 0,
    right: 0,
    height: 90,
  },
  promptWrap: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
    backgroundColor: p.glassSurface,
    borderWidth: 1,
    borderColor: p.glassBorder,
    borderRadius: 14,
    paddingHorizontal: 14,
  },
  promptWrapFocused: {
    borderColor: p.secondaryBorder,
    backgroundColor: p.primaryElevated,
  },
  promptInput: {
    ...t.body,
    flex: 1,
    paddingVertical: 12,
    color: p.textPrimary,
    fontSize: 14,
  },
  occasionRow: {
    flexGrow: 0,
  },
  pill: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: p.glassSurface,
    borderWidth: 1,
    borderColor: p.glassBorder,
    marginRight: 8,
  },
  pillActive: {
    backgroundColor: p.secondary,
    borderColor: p.secondaryBorder,
  },
  pillText: {
    ...t.label,
    color: p.textSecondary,
    fontSize: 12,
  },
  pillTextActive: {
    ...t.button,
    color: p.onSecondary,
  },
  refineRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
  },
  refinePill: {
    flex: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: p.glassSurface,
    borderWidth: 1,
    borderColor: p.glassBorder,
  },
  anchorPill: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: p.glassSurface,
    borderWidth: 1,
    borderColor: p.glassBorder,
  },
  refinePillActive: {
    backgroundColor: p.secondarySoft,
    borderColor: p.secondaryBorder,
  },
  refineText: {
    ...t.label,
    color: p.textSecondary,
    fontSize: 12,
  },
  refineTextActive: {
    color: p.secondaryLight,
  },
  pinnedStrip: {
    gap: 6,
  },
  pinnedLabel: {
    ...t.button,
    color: p.textMuted,
    fontSize: 10,
    letterSpacing: 1,
  },
  pinnedList: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 8,
  },
  pinnedChip: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 7,
    paddingLeft: 5,
    paddingRight: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: p.glassSurface,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
    maxWidth: '48%' as const,
  },
  pinnedThumb: {
    width: 24,
    height: 24,
    borderRadius: 999,
    backgroundColor: p.primaryElevated,
  },
  pinnedName: {
    ...t.label,
    color: p.textPrimary,
    fontSize: 12,
    flexShrink: 1,
  },
  drawer: {
    gap: 8,
  },
  drawerDivider: {
    height: 1,
    backgroundColor: p.glassBorder,
    marginVertical: 2,
  },
  drawerLabel: {
    ...t.button,
    color: p.textMuted,
    fontSize: 10,
    letterSpacing: 1,
  },
  drawerChips: {
    flexGrow: 0,
    marginBottom: 4,
  },
  generateBtn: {
    flexDirection: 'row' as const,
    gap: 8,
    backgroundColor: p.secondary,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    marginTop: 2,
  },
  generateText: {
    ...t.button,
    color: p.onSecondary,
    fontSize: 15,
  },
  fallbackBanner: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
    backgroundColor: p.secondarySoft,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
  },
  fallbackText: {
    ...t.body,
    flex: 1,
    color: p.secondaryLight,
    fontSize: 12,
    lineHeight: 17,
  },
  emptyCard: {
    borderRadius: 20,
    padding: 22,
    alignItems: 'center' as const,
    gap: 8,
  },
  emptyIconBadge: {
    width: 48,
    height: 48,
    borderRadius: 999,
    backgroundColor: p.secondarySoft,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    marginBottom: 4,
  },
  emptyTitle: {
    ...t.heading,
    color: p.textPrimary,
    fontSize: 17,
  },
  emptySubtitle: {
    ...t.body,
    color: p.textSecondary,
    fontSize: 13,
    textAlign: 'center' as const,
    lineHeight: 19,
  },
  quickPromptsWrap: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    justifyContent: 'center' as const,
    gap: 8,
    marginTop: 8,
  },
  quickPromptChip: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: p.secondarySoft,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
  },
  quickPromptText: {
    ...t.label,
    color: p.secondaryLight,
    fontSize: 12,
  },
  lookbookHeader: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    marginBottom: 10,
    paddingHorizontal: 2,
  },
  lookbookEyebrow: {
    ...t.button,
    color: p.textMuted,
    fontSize: 11,
    letterSpacing: 1,
  },
  lookbookHint: {
    ...t.body,
    color: p.textMuted,
    fontSize: 11,
  },
});
