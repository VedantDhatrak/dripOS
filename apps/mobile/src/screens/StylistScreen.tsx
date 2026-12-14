import { Ionicons } from '@expo/vector-icons';
import type {
  GeneratedOutfitResult,
  Season,
  StyleVibe,
} from '@dripos/shared';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AnchorPickerModal } from '../components/AnchorPickerModal';
import { GlassView } from '../components/GlassView';
import { OutfitCollageCard } from '../components/OutfitCollageCard';
import { useDialog } from '../context/DialogContext';
import { useGenerateOutfits, useSaveOutfit } from '../hooks/useOutfits';
import {
  SMOOTH_HORIZONTAL_SCROLL_PROPS,
  SMOOTH_SCROLL_VIEW_PROPS,
  SMOOTH_WEB_SCROLL_STYLE,
} from '../lib/scrollConfig';
import type { GlobalPalette } from '../theme/palette';
import { useTheme, useThemedStyles } from '../theme/ThemeProvider';
import type { GlobalTypography } from '../theme/typography';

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

const WEATHER_OPTIONS: Array<{ value: Season | undefined; label: string }> = [
  { value: undefined, label: 'Any Weather' },
  { value: 'all_season', label: 'All Season' },
  { value: 'summer', label: 'Summer' },
  { value: 'monsoon', label: 'Monsoon' },
  { value: 'winter', label: 'Winter' },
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
  const [anchorIds, setAnchorIds] = useState<string[]>([]);
  const [anchorModalOpen, setAnchorModalOpen] = useState(false);
  const [drafts, setDrafts] = useState<GeneratedOutfitResult[]>([]);
  const [fallbackNote, setFallbackNote] = useState<string | undefined>(undefined);
  const [savedSignatures, setSavedSignatures] = useState<Set<string>>(new Set());
  const [occasionFocused, setOccasionFocused] = useState(false);

  const generateMutation = useGenerateOutfits();
  const saveMutation = useSaveOutfit();

  useEffect(() => {
    if (scrollToTopTrigger > 0) {
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
    }
  }, [scrollToTopTrigger]);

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

  const handleGenerate = async () => {
    try {
      const res = await generateMutation.mutateAsync({
        occasion: occasion.trim() || undefined,
        weather,
        vibe,
        matchMode,
        anchorItemIds: anchorIds.length > 0 ? anchorIds : undefined,
        count: 4,
      });
      setDrafts(res.outfits);
      setFallbackNote(res.usedFallback ? res.fallbackReason : undefined);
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
        <Text style={styles.title}>AI Fashion Stylist</Text>
        <Text style={styles.subtitle}>
          Generates validated outfits strictly from your active wardrobe.
        </Text>

        <GlassView variant="card" style={styles.controlsCard}>
          <Text style={styles.sectionLabel}>OCCASION</Text>
          <View
            style={[
              styles.inputWrap,
              occasionFocused && styles.inputWrapFocused,
            ]}
          >
            <TextInput
              value={occasion}
              onChangeText={setOccasion}
              placeholder="Occasion (e.g. Anything, Rainy Friday, Date)"
              placeholderTextColor={palette.textMuted}
              returnKeyType="done"
              onFocus={() => setOccasionFocused(true)}
              onBlur={() => setOccasionFocused(false)}
              style={styles.input}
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

          <ScrollView
            {...SMOOTH_HORIZONTAL_SCROLL_PROPS}
            style={[styles.chipRow, SMOOTH_WEB_SCROLL_STYLE]}
          >
            {OCCASION_PRESETS.map((preset) => (
              <Pressable
                key={preset}
                onPress={() => setOccasion(preset)}
                style={[styles.chip, occasion === preset && styles.chipActive]}
              >
                <Text style={[styles.chipText, occasion === preset && styles.chipTextActive]}>
                  {preset}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          <Text style={styles.sectionLabel}>WEATHER</Text>
          <ScrollView
            {...SMOOTH_HORIZONTAL_SCROLL_PROPS}
            style={[styles.chipRow, SMOOTH_WEB_SCROLL_STYLE]}
          >
            {WEATHER_OPTIONS.map((opt) => (
              <Pressable
                key={opt.label}
                onPress={() => setWeather(opt.value)}
                style={[styles.chip, weather === opt.value && styles.chipActive]}
              >
                <Text style={[styles.chipText, weather === opt.value && styles.chipTextActive]}>
                  {opt.label}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          <Text style={styles.sectionLabel}>STYLE VIBE</Text>
          <ScrollView
            {...SMOOTH_HORIZONTAL_SCROLL_PROPS}
            style={[styles.chipRow, SMOOTH_WEB_SCROLL_STYLE]}
          >
            {VIBE_OPTIONS.map((opt) => (
              <Pressable
                key={opt.label}
                onPress={() => setVibe(opt.value)}
                style={[styles.chip, vibe === opt.value && styles.chipActive]}
              >
                <Text style={[styles.chipText, vibe === opt.value && styles.chipTextActive]}>
                  {opt.label}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          <View style={styles.modeRow}>
            <Pressable
              onPress={() => setMatchMode('flexible')}
              style={[styles.modeChip, matchMode === 'flexible' && styles.modeChipActive]}
            >
              <Text
                style={[
                  styles.modeText,
                  matchMode === 'flexible' && styles.modeTextActive,
                ]}
              >
                Match Anything (Flexible)
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setMatchMode('strict')}
              style={[styles.modeChip, matchMode === 'strict' && styles.modeChipActive]}
            >
              <Text
                style={[
                  styles.modeText,
                  matchMode === 'strict' && styles.modeTextActive,
                ]}
              >
                Strict Filters
              </Text>
            </Pressable>
          </View>

          <View style={styles.ctaRow}>
            <Pressable
              onPress={() => setAnchorModalOpen(true)}
              style={[
                styles.anchorBtn,
                anchorIds.length > 0 && styles.anchorBtnActive,
              ]}
            >
              <Ionicons
                name="pin-outline"
                size={16}
                color={
                  anchorIds.length > 0
                    ? palette.secondaryLight
                    : palette.textPrimary
                }
              />
              <Text
                style={[
                  styles.anchorText,
                  anchorIds.length > 0 && styles.anchorTextActive,
                ]}
              >
                {anchorIds.length > 0
                  ? `${anchorIds.length} Anchor`
                  : 'Anchor'}
              </Text>
            </Pressable>

            <Pressable
              disabled={generateMutation.isPending}
              onPress={() => void handleGenerate()}
              style={styles.generateBtn}
            >
              {generateMutation.isPending ? (
                <ActivityIndicator color={palette.onSecondary} />
              ) : (
                <>
                  <Ionicons
                    name="sparkles"
                    size={16}
                    color={palette.onSecondary}
                  />
                  <Text style={styles.generateText}>Generate Outfits</Text>
                </>
              )}
            </Pressable>
          </View>
        </GlassView>

        {fallbackNote ? (
          <View style={styles.fallbackBanner}>
            <Text style={styles.fallbackText}>{fallbackNote}</Text>
          </View>
        ) : null}

        {drafts.length === 0 && !generateMutation.isPending && (
          <GlassView variant="card" style={styles.emptyCard}>
            <Ionicons
              name="sparkles-outline"
              size={28}
              color={palette.secondaryLight}
            />
            <Text style={styles.emptyTitle}>Ready to style</Text>
            <Text style={styles.emptySubtitle}>
              Pick an occasion, vibe, or anchor piece above, then tap Generate Outfits.
            </Text>
          </GlassView>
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
    marginBottom: 14,
  },
  controlsCard: {
    borderRadius: 18,
    padding: 14,
    marginBottom: 14,
  },
  sectionLabel: {
    ...t.button,
    color: p.textMuted,
    fontSize: 10,
    letterSpacing: 1,
    marginBottom: 6,
  },
  inputWrap: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
    backgroundColor: p.glassSurface,
    borderWidth: 1,
    borderColor: p.glassBorder,
    borderRadius: 12,
    paddingHorizontal: 14,
    marginBottom: 10,
  },
  inputWrapFocused: {
    borderColor: p.secondaryBorder,
    backgroundColor: p.glassElevated,
  },
  input: {
    ...t.body,
    flex: 1,
    paddingVertical: 11,
    color: p.textPrimary,
    fontSize: 14,
  },
  chipRow: {
    flexGrow: 0,
    marginBottom: 10,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: p.glassSurface,
    borderWidth: 1,
    borderColor: p.glassBorder,
    marginRight: 8,
  },
  chipActive: {
    backgroundColor: p.secondary,
    borderColor: p.secondaryBorder,
  },
  chipText: {
    ...t.label,
    color: p.textSecondary,
    fontSize: 12,
  },
  chipTextActive: {
    ...t.button,
    color: p.onSecondary,
  },
  modeRow: {
    flexDirection: 'row' as const,
    gap: 8,
    marginBottom: 12,
  },
  modeChip: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: p.glassSurface,
    borderWidth: 1,
    borderColor: p.glassBorder,
    alignItems: 'center' as const,
  },
  modeChipActive: {
    borderColor: p.secondaryBorder,
    backgroundColor: p.secondarySoft,
  },
  modeText: {
    ...t.label,
    color: p.textSecondary,
    fontSize: 12,
  },
  modeTextActive: {
    ...t.button,
    color: p.secondaryLight,
  },
  ctaRow: {
    flexDirection: 'row' as const,
    gap: 10,
    marginTop: 2,
  },
  anchorBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: p.glassElevated,
    borderWidth: 1,
    borderColor: p.glassBorderStrong,
    justifyContent: 'center' as const,
  },
  anchorBtnActive: {
    backgroundColor: p.secondarySoft,
    borderColor: p.secondaryBorder,
  },
  anchorText: {
    ...t.label,
    color: p.textPrimary,
    fontSize: 13,
  },
  anchorTextActive: {
    color: p.secondaryLight,
  },
  generateBtn: {
    flex: 1,
    flexDirection: 'row' as const,
    gap: 8,
    backgroundColor: p.secondary,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  generateText: {
    ...t.button,
    color: p.onSecondary,
    fontSize: 15,
  },
  emptyCard: {
    borderRadius: 18,
    padding: 24,
    alignItems: 'center' as const,
    gap: 6,
  },
  emptyTitle: {
    ...t.heading,
    color: p.textPrimary,
    fontSize: 16,
    marginTop: 4,
  },
  emptySubtitle: {
    ...t.body,
    color: p.textSecondary,
    fontSize: 13,
    textAlign: 'center' as const,
    lineHeight: 19,
  },
  fallbackBanner: {
    backgroundColor: p.secondarySoft,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 14,
  },
  fallbackText: {
    ...t.body,
    color: p.secondaryLight,
    fontSize: 12,
    lineHeight: 17,
  },
});
