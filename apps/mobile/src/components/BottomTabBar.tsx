import { Pressable, Text, View, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { GlobalPalette } from '../theme/palette';
import { useThemedStyles } from '../theme/ThemeProvider';
import type { GlobalTypography } from '../theme/typography';
import { GlassView } from './GlassView';

export type AppTab = 'closet' | 'stylist' | 'saved' | 'insights';

const TABS: Array<{ id: AppTab; label: string }> = [
  { id: 'closet', label: 'Closet' },
  { id: 'stylist', label: 'Stylist' },
  { id: 'saved', label: 'Saved' },
  { id: 'insights', label: 'Insights' },
];

interface BottomTabBarProps {
  activeTab: AppTab;
  onSelect: (tab: AppTab) => void;
}

export function BottomTabBar({ activeTab, onSelect }: BottomTabBarProps) {
  const styles = useThemedStyles(createStyles);

  return (
    <GlassView variant="bar" blur style={styles.glassWrap}>
      <SafeAreaView edges={['bottom']}>
        <View style={styles.bar}>
          {TABS.map((tab) => {
            const active = tab.id === activeTab;
            return (
              <Pressable
                key={tab.id}
                onPress={() => onSelect(tab.id)}
                style={[styles.tab, active && styles.tabActive]}
              >
                <Text style={[styles.label, active && styles.labelActive]}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </SafeAreaView>
    </GlassView>
  );
}

const createStyles = (p: GlobalPalette, t: GlobalTypography) => ({
  glassWrap: {
    borderWidth: 0,
    borderTopWidth: 1,
    borderTopColor: p.glassBorder,
  } as ViewStyle,
  bar: {
    flexDirection: 'row' as const,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  tab: {
    flex: 1,
    alignItems: 'center' as const,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  tabActive: {
    backgroundColor: p.secondarySoft,
    borderColor: p.secondaryBorder,
  },
  label: {
    ...t.label,
    color: p.textSecondary,
    fontSize: 13,
  },
  labelActive: {
    ...t.button,
    color: p.secondaryLight,
  },
});
