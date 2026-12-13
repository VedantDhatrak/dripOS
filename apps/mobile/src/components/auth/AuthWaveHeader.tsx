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
  onSelectMode?: (mode: AuthMode) => void;
}

export function AuthWaveHeader({
  mode,
  onToggleMode,
  onSelectMode,
}: AuthWaveHeaderProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { width } = useWindowDimensions();

  const headerHeight = 196;
  const wavePath = `M 0 0 L ${width} 0 L ${width} ${headerHeight - 54} C ${width * 0.72} ${headerHeight - 82}, ${width * 0.62} ${headerHeight + 16}, ${width * 0.28} ${headerHeight - 8} C ${width * 0.14} ${headerHeight - 20}, ${width * 0.05} ${headerHeight - 38}, 0 ${headerHeight - 32} Z`;

  const handleSelect = (nextMode: AuthMode) => {
    if (nextMode === mode) return;
    if (onSelectMode) {
      onSelectMode(nextMode);
    } else {
      onToggleMode();
    }
  };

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

          <View style={styles.segmentWrap}>
            <Pressable
              onPress={() => handleSelect('signin')}
              style={[
                styles.segmentBtn,
                mode === 'signin' && styles.segmentBtnActive,
              ]}
              accessibilityRole="tab"
              accessibilityState={{ selected: mode === 'signin' }}
            >
              <Text
                style={[
                  styles.segmentText,
                  mode === 'signin' && styles.segmentTextActive,
                ]}
              >
                Sign In
              </Text>
            </Pressable>
            <Pressable
              onPress={() => handleSelect('signup')}
              style={[
                styles.segmentBtn,
                mode === 'signup' && styles.segmentBtnActive,
              ]}
              accessibilityRole="tab"
              accessibilityState={{ selected: mode === 'signup' }}
            >
              <Text
                style={[
                  styles.segmentText,
                  mode === 'signup' && styles.segmentTextActive,
                ]}
              >
                Sign Up
              </Text>
            </Pressable>
          </View>
        </View>

        <Text style={styles.title}>
          {mode === 'signin' ? 'Welcome Back' : 'Create Account'}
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
  segmentWrap: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    backgroundColor: p.backdrop,
    borderRadius: 999,
    padding: 3,
    gap: 2,
  },
  segmentBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  segmentBtnActive: {
    backgroundColor: p.onSecondary,
  },
  segmentText: {
    ...t.button,
    color: p.onSecondary,
    fontSize: 12,
  },
  segmentTextActive: {
    color: p.secondary,
  },
  title: {
    ...t.display,
    color: p.onSecondary,
    fontSize: 30,
    textAlign: 'center' as const,
    marginTop: 18,
  },
});

