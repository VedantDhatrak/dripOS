import { Ionicons } from '@expo/vector-icons';
import type { ClothingItem, GarmentCategory } from '@dripos/shared';
import { Image } from 'expo-image';
import { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useDialog } from '../context/DialogContext';
import { useSaveOutfit, useWearOutfit } from '../hooks/useOutfits';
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
  const { alert } = useDialog();

  const [name, setName] = useState('');
  const [occasion, setOccasion] = useState('Everyday');
  const [activeSlot, setActiveSlot] = useState<GarmentCategory>('top');
  const [showDetails, setShowDetails] = useState(false);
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
    setShowDetails(false);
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
      alert(
        'Incomplete Outfit',
        'Pick a Top + Bottom (or a One-Piece) to build an outfit.',
        undefined,
        'warning'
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
      alert(
        'Save Failed',
        err instanceof Error ? err.message : 'Unable to save outfit',
        undefined,
        'error'
      );
    }
  };

  const busy = saveMutation.isPending || wearMutation.isPending;

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="slide"
      onRequestClose={resetAndClose}
    >
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable style={styles.backdropDismiss} onPress={resetAndClose} />
        <GlassView variant="elevated" blur style={styles.sheet}>
          <View style={styles.handleBar} />
          <ScrollView
            {...SMOOTH_SCROLL_VIEW_PROPS}
            style={SMOOTH_WEB_SCROLL_STYLE}
          >
            <View style={styles.headerRow}>
              <View style={styles.headerCopy}>
                <Text style={styles.title}>Build Outfit</Text>
                <Text style={styles.subtitle}>
                  Pick a Top + Bottom (or One-Piece) from your closet.
                </Text>
              </View>
              <Pressable
                onPress={resetAndClose}
                style={styles.closeIconBtn}
                accessibilityRole="button"
                accessibilityLabel="Close"
              >
                <Ionicons name="close" size={18} color={palette.textSecondary} />
              </Pressable>
            </View>

            <ScrollView
              {...SMOOTH_HORIZONTAL_SCROLL_PROPS}
              style={[styles.slotRow, SMOOTH_WEB_SCROLL_STYLE]}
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
                    {picked && (
                      <Ionicons
                        name="checkmark-circle"
                        size={13}
                        color={
                          active ? palette.onSecondary : palette.secondaryLight
                        }
                      />
                    )}
                    <Text
                      style={[
                        styles.slotText,
                        active && styles.slotTextActive,
                      ]}
                    >
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <ScrollView
              {...SMOOTH_HORIZONTAL_SCROLL_PROPS}
              style={[styles.pickerRow, SMOOTH_WEB_SCROLL_STYLE]}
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
                      style={[
                        styles.garmentTile,
                        selected && styles.garmentSelected,
                      ]}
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

            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>
                Selected ({selectedItems.length})
              </Text>
              {!hasValidCore && (
                <Text style={styles.summaryHint}>
                  Needs Top + Bottom or One-Piece
                </Text>
              )}
            </View>

            {selectedItems.length > 0 && (
              <ScrollView
                {...SMOOTH_HORIZONTAL_SCROLL_PROPS}
                style={[styles.selectedChipsRow, SMOOTH_WEB_SCROLL_STYLE]}
              >
                {selectedItems.map(({ item }) => (
                  <Pressable
                    key={item.id}
                    onPress={() => toggleItem(item)}
                    style={styles.selectedChip}
                  >
                    <Text numberOfLines={1} style={styles.selectedChipText}>
                      {item.name}
                    </Text>
                    <Ionicons
                      name="close-circle"
                      size={14}
                      color={palette.secondaryLight}
                    />
                  </Pressable>
                ))}
              </ScrollView>
            )}

            <Pressable
              onPress={() => setShowDetails((prev) => !prev)}
              style={styles.detailsToggle}
            >
              <Text style={styles.detailsToggleText}>
                Details (Name & Occasion)
              </Text>
              <Ionicons
                name={showDetails ? 'chevron-up' : 'chevron-down'}
                size={16}
                color={palette.textSecondary}
              />
            </Pressable>

            {showDetails && (
              <View style={styles.detailsGroup}>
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
              </View>
            )}

            <View style={styles.actions}>
              <Pressable
                disabled={busy || !hasValidCore}
                onPress={() => void handleSave(false)}
                style={[
                  styles.secondaryBtn,
                  (!hasValidCore || busy) && styles.btnDisabled,
                ]}
              >
                <Text style={styles.secondaryText}>Save Fit</Text>
              </Pressable>
              <Pressable
                disabled={busy || !hasValidCore}
                onPress={() => void handleSave(true)}
                style={[
                  styles.primaryBtn,
                  (!hasValidCore || busy) && styles.btnDisabled,
                ]}
              >
                <Text style={styles.primaryText}>
                  {busy ? 'Saving...' : 'Save & Wore Today'}
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        </GlassView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const createStyles = (p: GlobalPalette, t: GlobalTypography) => ({
  backdrop: {
    flex: 1,
    backgroundColor: p.backdrop,
    justifyContent: 'flex-end' as const,
  },
  backdropDismiss: {
    flex: 1,
  },
  sheet: {
    maxHeight: '88%' as const,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 34,
    borderBottomWidth: 0,
  },
  handleBar: {
    width: 38,
    height: 4,
    borderRadius: 999,
    backgroundColor: p.glassBorderStrong,
    alignSelf: 'center' as const,
    marginBottom: 14,
  },
  headerRow: {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    justifyContent: 'space-between' as const,
    gap: 12,
    marginBottom: 14,
  },
  headerCopy: {
    flex: 1,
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
  },
  closeIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 999,
    backgroundColor: p.glassSurface,
    borderWidth: 1,
    borderColor: p.glassBorder,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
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
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 5,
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
  summaryRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    marginBottom: 8,
  },
  summaryLabel: {
    ...t.label,
    color: p.textPrimary,
    fontSize: 13,
  },
  summaryHint: {
    ...t.body,
    color: p.textMuted,
    fontSize: 12,
  },
  selectedChipsRow: {
    flexGrow: 0,
    marginBottom: 10,
  },
  selectedChip: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    maxWidth: 150,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: p.secondarySoft,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
    marginRight: 8,
  },
  selectedChipText: {
    ...t.label,
    color: p.secondaryLight,
    fontSize: 12,
    flexShrink: 1,
  },
  detailsToggle: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingVertical: 10,
    marginBottom: 4,
  },
  detailsToggleText: {
    ...t.label,
    color: p.textSecondary,
    fontSize: 13,
  },
  detailsGroup: {
    marginBottom: 6,
  },
  actions: {
    flexDirection: 'row' as const,
    gap: 10,
    marginTop: 6,
  },
  btnDisabled: {
    opacity: 0.45,
  },
  secondaryBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 999,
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
    paddingVertical: 13,
    borderRadius: 999,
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
});

