import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, Text, View, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { GlobalPalette } from '../theme/palette';
import { useTheme, useThemedStyles } from '../theme/ThemeProvider';
import type { GlobalTypography } from '../theme/typography';
import { GlassView } from './GlassView';

export type AppTab = 'closet' | 'stylist' | 'saved' | 'insights';

const TABS: Array<{
  id: AppTab;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
}> = [
  { id: 'closet', label: 'Closet', icon: 'shirt-outline', activeIcon: 'shirt' },
  {
    id: 'stylist',
    label: 'Stylist',
    icon: 'sparkles-outline',
    activeIcon: 'sparkles',
  },
  {
    id: 'saved',
    label: 'Saved',
    icon: 'bookmark-outline',
    activeIcon: 'bookmark',
  },
  {
    id: 'insights',
    label: 'Insights',
    icon: 'stats-chart-outline',
    activeIcon: 'stats-chart',
  },
];

interface BottomTabBarProps {
  activeTab: AppTab;
  onSelect: (tab: AppTab) => void;
  onAddPress?: () => void;
}

export function BottomTabBar({
  activeTab,
  onSelect,
  onAddPress,
}: BottomTabBarProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <SafeAreaView
      edges={['bottom']}
      pointerEvents="box-none"
      style={styles.floatingWrap}
    >
      <View pointerEvents="box-none" style={styles.row}>
        <GlassView variant="bar" blur style={styles.pillBar}>
          {TABS.map((tab) => {
            const active = tab.id === activeTab;
            return (
              <Pressable
                key={tab.id}
                onPress={() => onSelect(tab.id)}
                style={[styles.tab, active && styles.tabActive]}
                accessibilityRole="tab"
                accessibilityLabel={tab.label}
                accessibilityState={{ selected: active }}
              >
                {tab.id === 'stylist' ? (
                  <MaterialCommunityIcons
                    name="hanger"
                    size={20}
                    color={
                      active ? palette.textPrimary : palette.textSecondary
                    }
                  />
                ) : (
                  <Ionicons
                    name={active ? tab.activeIcon : tab.icon}
                    size={19}
                    color={
                      active ? palette.textPrimary : palette.textSecondary
                    }
                  />
                )}
                {active && <Text style={styles.labelActive}>{tab.label}</Text>}
              </Pressable>
            );
          })}
        </GlassView>

        {onAddPress ? (
          <Pressable
            onPress={onAddPress}
            style={styles.addBtn}
            accessibilityRole="button"
            accessibilityLabel="Add Garment"
          >
            <Ionicons name="add" size={26} color={palette.onSecondary} />
          </Pressable>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const createStyles = (p: GlobalPalette, t: GlobalTypography) => ({
  floatingWrap: {
    position: 'absolute' as const,
    left: 16,
    right: 16,
    bottom: 0,
    paddingBottom: 10,
  },
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
  },
  pillBar: {
    flex: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    padding: 6,
    borderRadius: 999,
    borderColor: p.glassBorderStrong,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.4,
    shadowRadius: 20,
    elevation: 14,
  } as ViewStyle,
  tab: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  tabActive: {
    backgroundColor: p.secondarySoft,
    borderColor: p.secondaryBorder,
    paddingHorizontal: 16,
    gap: 7,
  },
  labelActive: {
    ...t.button,
    color: p.textPrimary,
    fontSize: 13,
  },
  addBtn: {
    width: 56,
    height: 56,
    borderRadius: 999,
    backgroundColor: p.secondary,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    shadowColor: p.secondary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.45,
    shadowRadius: 16,
    elevation: 14,
  },
});
