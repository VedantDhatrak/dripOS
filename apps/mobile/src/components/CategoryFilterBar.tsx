import type { GarmentCategory } from '@dripos/shared';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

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
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      style={styles.container}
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

const styles = StyleSheet.create({
  container: {
    flexGrow: 0,
    marginBottom: 12,
  },
  row: {
    paddingHorizontal: 16,
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#17171C',
    borderWidth: 1,
    borderColor: '#27272F',
  },
  chipActive: {
    backgroundColor: '#38BDF8',
    borderColor: '#38BDF8',
  },
  label: {
    color: '#A1A1AA',
    fontSize: 13,
    fontWeight: '600',
  },
  labelActive: {
    color: '#09090B',
  },
});

