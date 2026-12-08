import type { ClothingItem, GarmentCategory } from '@dripos/shared';
import { Image } from 'expo-image';
import { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSaveOutfit, useWearOutfit } from '../hooks/useOutfits';
import { useWardrobeItems } from '../hooks/useWardrobe';
import { getMediaSource } from '../lib/apiClient';
import type { GlobalPalette } from '../theme/palette';
import { useTheme, useThemedStyles } from '../theme/ThemeProvider';
import type { GlobalTypography } from '../theme/typography';
import { GlassView } from './GlassView';

const SLOT_ORDER: Array<{ slot: GarmentCategory; label: string }> = [
  { slot: 'top', label: 'Top' },
  { slot: 'bottom', label: 'Bottom' },
  { slot: 'one_piece', label: 'One-Piece' },
  { slot: 'outerwear', label: 'Outerwear' },
  { slot: 'footwear', label: 'Footwear' },
  { slot: 'accessory', label: 'Accessory' },
];

interface ManualOutfitBuilderModalProps {
  visible: boolean;
  onClose: () => void;
}

export function ManualOutfitBuilderModal({
  visible,
  onClose,
}: ManualOutfitBuilderModalProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);

  const [name, setName] = useState('');
  const [occasion, setOccasion] = useState('Everyday');
  const [activeSlot, setActiveSlot] = useState<GarmentCategory>('top');
  const [selectedBySlot, setSelectedBySlot] = useState<
    Partial<Record<GarmentCategory, ClothingItem>>
  >({});

  const { data } = useWardrobeItems({ status: 'active', limit: 100 });
  const saveMutation = useSaveOutfit();
  const wearMutation = useWearOutfit();

  const itemsInSlot = useMemo(
    () => (data?.items ?? []).filter((item) => item.category === activeSlot),
    [data?.items, activeSlot]
  );

  const selectedItems = useMemo(
    () =>
      Object.entries(selectedBySlot)
        .filter((entry): entry is [GarmentCategory, ClothingItem] =>
          Boolean(entry[1])
        )
        .map(([slot, item]) => ({ slot, item })),
    [selectedBySlot]
  );

  const hasValidCore =
    Boolean(selectedBySlot.one_piece) ||
    (Boolean(selectedBySlot.top) && Boolean(selectedBySlot.bottom));

  const resetAndClose = () => {
    setName('');
    setOccasion('Everyday');
    setActiveSlot('top');
    setSelectedBySlot({});
    onClose();
  };

  const toggleItem = (item: ClothingItem) => {
    setSelectedBySlot((prev) => {
      const current = prev[item.category];
      if (current?.id === item.id) {
        const next = { ...prev };
        delete next[item.category];
        return next;
      }
      return { ...prev, [item.category]: item };
    });
  };

  const handleSave = async (logWornToday: boolean) => {
    if (!hasValidCore) {
      Alert.alert(
        'Incomplete Outfit',
        'Pick a Top + Bottom (or a One-Piece) to build an outfit.'
      );
      return;
    }

    const cleanOccasion = occasion.trim() || 'Everyday';
    const cleanName = name.trim() || `Custom ${cleanOccasion} Fit`;

    try {
      const saved = await saveMutation.mutateAsync({
        name: cleanName,
        occasion: cleanOccasion,
        source: 'manual',
        items: selectedItems.map(({ slot, item }) => ({
          itemId: item.id,
          slot,
        })),
        stylistNote: `Manually styled for ${cleanOccasion}.`,
        isFavorite: true,
        rating: 1,
      });

      if (logWornToday) {
        await wearMutation.mutateAsync(saved.id);
      }

      resetAndClose();
    } catch (err) {
      Alert.alert(
        'Save Failed',
        err instanceof Error ? err.message : 'Unable to save outfit'
      );
    }
  };

  const busy = saveMutation.isPending || wearMutation.isPending;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={resetAndClose}>
      <View style={styles.backdrop}>
        <GlassView variant="elevated" blur style={styles.sheet}>
          <Text style={styles.title}>Build Manual Outfit</Text>
          <Text style={styles.subtitle}>
            Pick pieces from each slot to save your own combination.
          </Text>

          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Outfit name (optional)"
            placeholderTextColor={palette.textMuted}
            style={styles.input}
          />
          <TextInput
            value={occasion}
            onChangeText={setOccasion}
            placeholder="Occasion (e.g. Everyday, Date Night)"
            placeholderTextColor={palette.textMuted}
            style={styles.input}
          />

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.slotRow}
          >
            {SLOT_ORDER.map(({ slot, label }) => {
              const active = activeSlot === slot;
              const picked = Boolean(selectedBySlot[slot]);
              return (
                <Pressable
                  key={slot}
                  onPress={() => setActiveSlot(slot)}
                  style={[
                    styles.slotChip,
                    active && styles.slotChipActive,
                    !active && picked && styles.slotChipPicked,
                  ]}
                >
                  <Text
                    style={[
                      styles.slotText,
                      active && styles.slotTextActive,
                    ]}
                  >
                    {picked ? `✓ ${label}` : label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.pickerRow}
          >
            {itemsInSlot.length === 0 ? (
              <Text style={styles.emptySlot}>
                No active {activeSlot.replace('_', ' ')} items found.
              </Text>
            ) : (
              itemsInSlot.map((item) => {
                const selected = selectedBySlot[activeSlot]?.id === item.id;
                const imgPath =
                  item.media.cutoutUrl ??
                  item.media.thumbnailUrl ??
                  item.media.originalUrl;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => toggleItem(item)}
                    style={[styles.garmentTile, selected && styles.garmentSelected]}
                  >
                    <Image
                      source={getMediaSource(imgPath)}
                      style={styles.garmentImg}
                      contentFit={item.media.cutoutUrl ? 'contain' : 'cover'}
                    />
                    <Text numberOfLines={1} style={styles.garmentName}>
                      {item.name}
                    </Text>
                  </Pressable>
                );
              })
            )}
          </ScrollView>

          <Text style={styles.summary}>
            Selected ({selectedItems.length}):{' '}
            {selectedItems.length > 0
              ? selectedItems.map((s) => s.item.name).join(' • ')
              : 'None yet'}
          </Text>

          <View style={styles.actions}>
            <Pressable
              disabled={busy}
              onPress={() => void handleSave(false)}
              style={styles.secondaryBtn}
            >
              <Text style={styles.secondaryText}>Save Fit</Text>
            </Pressable>
            <Pressable
              disabled={busy}
              onPress={() => void handleSave(true)}
              style={styles.primaryBtn}
            >
              <Text style={styles.primaryText}>
                {busy ? 'Saving...' : 'Save & Wore Today'}
              </Text>
            </Pressable>
          </View>

          <Pressable onPress={resetAndClose} style={styles.closeBtn}>
            <Text style={styles.closeText}>Cancel</Text>
          </Pressable>
        </GlassView>
      </View>
    </Modal>
  );
}

const createStyles = (p: GlobalPalette, t: GlobalTypography) => ({
  backdrop: {
    flex: 1,
    backgroundColor: p.backdrop,
    justifyContent: 'flex-end' as const,
  },
  sheet: {
    maxHeight: '88%' as const,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    borderBottomWidth: 0,
  },
  title: {
    ...t.heading,
    color: p.textPrimary,
    fontSize: 19,
  },
  subtitle: {
    ...t.body,
    color: p.textSecondary,
    fontSize: 13,
    marginTop: 2,
    marginBottom: 12,
  },
  input: {
    ...t.body,
    backgroundColor: p.primary,
    color: p.textPrimary,
    borderWidth: 1,
    borderColor: p.glassBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 10,
    fontSize: 14,
  },
  slotRow: {
    flexGrow: 0,
    marginBottom: 12,
  },
  slotChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: p.glassSurface,
    borderWidth: 1,
    borderColor: p.glassBorder,
    marginRight: 8,
  },
  slotChipActive: {
    backgroundColor: p.secondary,
    borderColor: p.secondaryBorder,
  },
  slotChipPicked: {
    backgroundColor: p.secondarySoft,
    borderColor: p.secondaryBorder,
  },
  slotText: {
    ...t.label,
    color: p.textSecondary,
    fontSize: 12,
  },
  slotTextActive: {
    ...t.button,
    color: p.onSecondary,
  },
  pickerRow: {
    flexGrow: 0,
    minHeight: 126,
    marginBottom: 10,
  },
  emptySlot: {
    ...t.body,
    color: p.textMuted,
    fontSize: 13,
    paddingVertical: 40,
  },
  garmentTile: {
    width: 96,
    marginRight: 10,
    borderRadius: 12,
    padding: 6,
    backgroundColor: p.glassSurface,
    borderWidth: 1,
    borderColor: p.glassBorder,
  },
  garmentSelected: {
    borderColor: p.secondaryBorder,
    backgroundColor: p.secondarySoft,
  },
  garmentImg: {
    width: '100%' as const,
    height: 86,
    borderRadius: 8,
  },
  garmentName: {
    ...t.label,
    color: p.textPrimary,
    fontSize: 11,
    marginTop: 5,
  },
  summary: {
    ...t.bodyMedium,
    color: p.textSecondary,
    fontSize: 12,
    marginBottom: 12,
  },
  actions: {
    flexDirection: 'row' as const,
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: p.glassElevated,
    borderWidth: 1,
    borderColor: p.glassBorderStrong,
    alignItems: 'center' as const,
  },
  secondaryText: {
    ...t.label,
    color: p.textPrimary,
    fontSize: 14,
  },
  primaryBtn: {
    flex: 1.3,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: p.secondary,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
    alignItems: 'center' as const,
  },
  primaryText: {
    ...t.button,
    color: p.onSecondary,
    fontSize: 14,
  },
  closeBtn: {
    alignItems: 'center' as const,
    paddingVertical: 12,
    marginTop: 4,
  },
  closeText: {
    ...t.label,
    color: p.textSecondary,
  },
});

