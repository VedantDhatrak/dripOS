import type { GarmentCategory } from '@dripos/shared';
import { Pressable, ScrollView, Text } from 'react-native';
import {
  SMOOTH_HORIZONTAL_SCROLL_PROPS,
  SMOOTH_WEB_SCROLL_STYLE,
} from '../lib/scrollConfig';
import type { GlobalPalette } from '../theme/palette';
import { useThemedStyles } from '../theme/ThemeProvider';
import type { GlobalTypography } from '../theme/typography';

export type ClosetFilter = 'all' | 'laundry' | GarmentCategory;

const FILTER_OPTIONS: Array<{ value: ClosetFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'top', label: 'Tops' },
  { value: 'bottom', label: 'Bottoms' },
  { value: 'footwear', label: 'Footwear' },
  { value: 'outerwear', label: 'Outerwear' },
  { value: 'one_piece', label: 'One-Piece' },
  { value: 'accessory', label: 'Accessories' },
  { value: 'laundry', label: 'In Laundry' },
];

interface CategoryFilterBarProps {
  selected: ClosetFilter;
  onSelect: (filter: ClosetFilter) => void;
}

export function CategoryFilterBar({
  selected,
  onSelect,
}: CategoryFilterBarProps) {
  const styles = useThemedStyles(createStyles);

  return (
    <ScrollView
      {...SMOOTH_HORIZONTAL_SCROLL_PROPS}
      contentContainerStyle={styles.row}
      style={[styles.container, SMOOTH_WEB_SCROLL_STYLE]}
    >
      {FILTER_OPTIONS.map((option) => {
        const active = selected === option.value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onSelect(option.value)}
            style={[styles.chip, active && styles.chipActive]}
          >
            <Text style={[styles.label, active && styles.labelActive]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const createStyles = (p: GlobalPalette, t: GlobalTypography) => ({
  container: {
    flexGrow: 0,
    flexShrink: 0,
    marginBottom: 12,
  },
  row: {
    paddingHorizontal: 16,
    paddingVertical: 2,
    alignItems: 'center' as const,
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    minHeight: 34,
    justifyContent: 'center' as const,
    borderRadius: 999,
    backgroundColor: p.glassSurface,
    borderWidth: 1,
    borderColor: p.glassBorder,
  },
  chipActive: {
    backgroundColor: p.secondary,
    borderColor: p.secondaryBorder,
  },
  label: {
    ...t.label,
    color: p.textSecondary,
    fontSize: 13,
  },
  labelActive: {
    ...t.button,
    color: p.onSecondary,
  },
});
