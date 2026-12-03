import type {
  GeneratedOutfitResult,
  Season,
  StyleVibe,
} from '@dripos/shared';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AnchorPickerModal } from '../components/AnchorPickerModal';
import { OutfitCollageCard } from '../components/OutfitCollageCard';
import { useGenerateOutfits, useSaveOutfit } from '../hooks/useOutfits';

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

export function StylistScreen() {
  const [occasion, setOccasion] = useState('Anything / Everyday');
  const [weather, setWeather] = useState<Season | undefined>(undefined);
  const [vibe, setVibe] = useState<StyleVibe | undefined>(undefined);
  const [matchMode, setMatchMode] = useState<'flexible' | 'strict'>('flexible');
  const [anchorIds, setAnchorIds] = useState<string[]>([]);
  const [anchorModalOpen, setAnchorModalOpen] = useState(false);
  const [drafts, setDrafts] = useState<GeneratedOutfitResult[]>([]);
  const [fallbackNote, setFallbackNote] = useState<string | undefined>(undefined);
  const [savedSignatures, setSavedSignatures] = useState<Set<string>>(new Set());

  const generateMutation = useGenerateOutfits();
  const saveMutation = useSaveOutfit();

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
        Alert.alert(
          'No New Outfits Found',
          'You may have already saved or skipped all combinations for your current items. Try adding more pieces or clearing filters.'
        );
      }
    } catch (err) {
      Alert.alert(
        'Stylist Error',
        err instanceof Error ? err.message : 'Could not generate outfits'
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
      Alert.alert(
        'Save Failed',
        err instanceof Error ? err.message : 'Unable to save outfit'
      );
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>AI Fashion Stylist</Text>
        <Text style={styles.subtitle}>
          Generates validated outfits strictly from your active wardrobe.
        </Text>

        <TextInput
          value={occasion}
          onChangeText={setOccasion}
          placeholder="Occasion (e.g. Anything, Rainy Friday, Date)"
          placeholderTextColor="#52525B"
          style={styles.input}
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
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

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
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

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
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
            style={styles.anchorBtn}
          >
            <Text style={styles.anchorText}>
              {anchorIds.length > 0
                ? `${anchorIds.length} Anchor Selected`
                : 'Pick Anchor Piece'}
            </Text>
          </Pressable>

          <Pressable
            disabled={generateMutation.isPending}
            onPress={() => void handleGenerate()}
            style={styles.generateBtn}
          >
            {generateMutation.isPending ? (
              <ActivityIndicator color="#09090B" />
            ) : (
              <Text style={styles.generateText}>Generate Outfits</Text>
            )}
          </Pressable>
        </View>

        {fallbackNote ? (
          <View style={styles.fallbackBanner}>
            <Text style={styles.fallbackText}>{fallbackNote}</Text>
          </View>
        ) : null}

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
    marginBottom: 14,
  },
  input: {
    backgroundColor: '#141418',
    borderWidth: 1,
    borderColor: '#24242C',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: '#FFFFFF',
    fontSize: 14,
    marginBottom: 10,
  },
  chipRow: {
    flexGrow: 0,
    marginBottom: 10,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#17171C',
    borderWidth: 1,
    borderColor: '#27272F',
    marginRight: 8,
  },
  chipActive: {
    backgroundColor: '#38BDF8',
    borderColor: '#38BDF8',
  },
  chipText: {
    color: '#A1A1AA',
    fontSize: 12,
    fontWeight: '600',
  },
  chipTextActive: {
    color: '#09090B',
    fontWeight: '700',
  },
  modeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  modeChip: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#141418',
    borderWidth: 1,
    borderColor: '#27272F',
    alignItems: 'center',
  },
  modeChipActive: {
    borderColor: '#38BDF8',
    backgroundColor: '#172536',
  },
  modeText: {
    color: '#9CA3AF',
    fontSize: 12,
    fontWeight: '600',
  },
  modeTextActive: {
    color: '#38BDF8',
    fontWeight: '700',
  },
  ctaRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 2,
    marginBottom: 14,
  },
  anchorBtn: {
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: '#17171C',
    borderWidth: 1,
    borderColor: '#2E2E38',
    justifyContent: 'center',
  },
  anchorText: {
    color: '#E4E4E7',
    fontSize: 13,
    fontWeight: '600',
  },
  generateBtn: {
    flex: 1,
    backgroundColor: '#38BDF8',
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  generateText: {
    color: '#09090B',
    fontSize: 15,
    fontWeight: '800',
  },
  fallbackBanner: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 14,
  },
  fallbackText: {
    color: '#93C5FD',
    fontSize: 12,
    lineHeight: 17,
  },
});
