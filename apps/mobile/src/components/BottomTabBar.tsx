import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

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
  return (
    <SafeAreaView edges={['bottom']} style={styles.safeWrap}>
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
  );
}

const styles = StyleSheet.create({
  safeWrap: {
    backgroundColor: '#111115',
    borderTopWidth: 1,
    borderTopColor: '#23232B',
  },
  bar: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 12,
  },
  tabActive: {
    backgroundColor: '#1E293B',
  },
  label: {
    color: '#9CA3AF',
    fontSize: 13,
    fontWeight: '600',
  },
  labelActive: {
    color: '#38BDF8',
    fontWeight: '700',
  },
});

