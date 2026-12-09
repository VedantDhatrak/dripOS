import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import type { GlobalPalette } from '../../theme/palette';
import { useTheme, useThemedStyles } from '../../theme/ThemeProvider';
import type { GlobalTypography } from '../../theme/typography';

export type AuthMode = 'signin' | 'signup';

interface AuthWaveHeaderProps {
  mode: AuthMode;
  onToggleMode: () => void;
}

export function AuthWaveHeader({ mode, onToggleMode }: AuthWaveHeaderProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { width } = useWindowDimensions();

  const headerHeight = 228;
  const wavePath = `M 0 0 L ${width} 0 L ${width} ${headerHeight - 62} C ${width * 0.72} ${headerHeight - 92}, ${width * 0.62} ${headerHeight + 18}, ${width * 0.28} ${headerHeight - 10} C ${width * 0.14} ${headerHeight - 22}, ${width * 0.05} ${headerHeight - 44}, 0 ${headerHeight - 36} Z`;

  return (
    <View style={[styles.container, { height: headerHeight }]}>
      <Svg
        width={width}
        height={headerHeight}
        style={styles.svgBg}
        pointerEvents="none"
      >
        <Path d={wavePath} fill={palette.secondary} />
      </Svg>

      <SafeAreaView edges={['top']} style={styles.safeContent}>
        <View style={styles.topBar}>
          <View style={styles.brandRow}>
            <View style={styles.emblem}>
              <Ionicons
                name="sparkles"
                size={16}
                color={palette.secondary}
              />
            </View>
            <Text style={styles.brandText}>DripOS</Text>
          </View>

          <Pressable onPress={onToggleMode} style={styles.switchBtn}>
            <Ionicons
              name="person-circle-outline"
              size={20}
              color={palette.onSecondary}
            />
            <Text style={styles.switchText}>
              {mode === 'signin' ? 'Sign Up' : 'Sign In'}
            </Text>
          </Pressable>
        </View>

        <Text style={styles.title}>
          {mode === 'signin' ? 'Sign In' : 'Sign Up'}
        </Text>
      </SafeAreaView>
    </View>
  );
}

const createStyles = (p: GlobalPalette, t: GlobalTypography) => ({
  container: {
    width: '100%' as const,
    position: 'relative' as const,
  },
  svgBg: {
    position: 'absolute' as const,
    top: 0,
    left: 0,
  },
  safeContent: {
    flex: 1,
    paddingHorizontal: 22,
    paddingTop: 8,
  },
  topBar: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
  },
  brandRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
  },
  emblem: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: p.onSecondary,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  brandText: {
    ...t.heading,
    color: p.onSecondary,
    fontSize: 16,
  },
  switchBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  switchText: {
    ...t.button,
    color: p.onSecondary,
    fontSize: 14,
  },
  title: {
    ...t.display,
    color: p.onSecondary,
    fontSize: 34,
    textAlign: 'center' as const,
    marginTop: 22,
  },
});

