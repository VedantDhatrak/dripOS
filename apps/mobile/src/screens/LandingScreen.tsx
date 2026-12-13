import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SlideToStartButton } from '../components/auth/SlideToStartButton';
import { GlassView } from '../components/GlassView';
import { useDialog } from '../context/DialogContext';
import type { GlobalPalette } from '../theme/palette';
import { useTheme, useThemedStyles } from '../theme/ThemeProvider';
import type { GlobalTypography } from '../theme/typography';

interface LandingScreenProps {
  onStart: () => void;
}

const HIGHLIGHTS = [
  {
    icon: 'camera-outline' as const,
    text: 'AI Auto-Tagging & Cutouts',
    detail: 'Snap any piece to remove backgrounds and tag color, fit, and season.',
  },
  {
    icon: 'layers-outline' as const,
    text: 'Daily Flat-Lay Outfits',
    detail: 'Curated outfit combinations built from clothes you already own.',
  },
  {
    icon: 'sparkles-outline' as const,
    text: 'Wardrobe Gap Insights',
    detail: 'Spot missing staples and track wear frequency across your closet.',
  },
];

export function LandingScreen({ onStart }: LandingScreenProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { alert } = useDialog();
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % HIGHLIGHTS.length);
    }, 4000);
    return () => clearInterval(timer);
  }, []);

  const handleInfo = () => {
    alert(
      'DripOS',
      'Your personal AI wardrobe operating system. Slide or tap Get Started to sign in.',
      undefined,
      'info'
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.topRow}>
        <Text style={styles.brand}>DripOS</Text>
        <View style={styles.topRight}>
          <View style={styles.versionPill}>
            <Text style={styles.versionText}>AI WARDROBE OS</Text>
          </View>
          <Pressable
            onPress={handleInfo}
            style={styles.infoBtn}
            accessibilityRole="button"
            accessibilityLabel="About DripOS"
          >
            <Ionicons
              name="information-circle-outline"
              size={18}
              color={palette.textSecondary}
            />
          </Pressable>
        </View>
      </View>

      <View style={styles.heroBlock}>
        <Text style={styles.headline}>
          {'Style\nYour Entire\nCloset'}
        </Text>
        <Text style={styles.subheadline}>
          Organize every piece, build effortless fits, and unlock your wardrobe.
        </Text>
      </View>

      <View style={styles.visualArea}>
        <LinearGradient
          colors={[palette.secondaryGlow, palette.secondarySoft, 'transparent']}
          start={{ x: 0.2, y: 0 }}
          end={{ x: 0.8, y: 1 }}
          style={styles.glowOrb}
        />
        <GlassView variant="elevated" blur style={styles.showcaseCard}>
          <View style={styles.showcaseHeader}>
            <Text style={styles.showcaseEyebrow}>CORE FEATURES</Text>
            <View style={styles.dotsRow}>
              {HIGHLIGHTS.map((item, idx) => (
                <Pressable
                  key={item.text}
                  onPress={() => setActiveIndex(idx)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={`Highlight ${item.text}`}
                >
                  <View
                    style={
                      idx === activeIndex ? styles.dotActive : styles.dotMuted
                    }
                  />
                </Pressable>
              ))}
            </View>
          </View>
          {HIGHLIGHTS.map((item, idx) => {
            const isActive = idx === activeIndex;
            return (
              <Pressable
                key={item.text}
                onPress={() => setActiveIndex(idx)}
                style={[
                  styles.highlightRow,
                  isActive && styles.highlightRowActive,
                ]}
              >
                <View
                  style={[
                    styles.iconCircle,
                    isActive && styles.iconCircleActive,
                  ]}
                >
                  <Ionicons
                    name={item.icon}
                    size={18}
                    color={
                      isActive ? palette.onSecondary : palette.secondaryLight
                    }
                  />
                </View>
                <View style={styles.highlightCopy}>
                  <Text style={styles.highlightText}>{item.text}</Text>
                  {isActive && (
                    <Text style={styles.highlightDetail}>{item.detail}</Text>
                  )}
                </View>
              </Pressable>
            );
          })}
        </GlassView>
      </View>

      <View style={styles.bottomBar}>
        <SlideToStartButton label="Get Started" onComplete={onStart} />
      </View>
    </SafeAreaView>
  );
}

const createStyles = (p: GlobalPalette, t: GlobalTypography) => ({
  safeArea: {
    flex: 1,
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 18,
    justifyContent: 'space-between' as const,
  },
  topRow: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
  },
  topRight: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
  },
  brand: {
    ...t.heading,
    color: p.textPrimary,
    fontSize: 18,
  },
  versionPill: {
    backgroundColor: p.secondarySoft,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  versionText: {
    ...t.button,
    color: p.secondaryLight,
    fontSize: 10,
    letterSpacing: 1,
  },
  infoBtn: {
    width: 34,
    height: 34,
    borderRadius: 999,
    backgroundColor: p.glassSurface,
    borderWidth: 1,
    borderColor: p.glassBorder,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  heroBlock: {
    marginTop: 18,
  },
  headline: {
    ...t.display,
    color: p.textPrimary,
    fontSize: 42,
    lineHeight: 48,
  },
  subheadline: {
    ...t.body,
    color: p.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 12,
    maxWidth: '88%' as const,
  },
  visualArea: {
    flex: 1,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
    position: 'relative' as const,
  },
  glowOrb: {
    position: 'absolute' as const,
    width: 240,
    height: 240,
    borderRadius: 999,
  },
  showcaseCard: {
    width: '100%' as const,
    borderRadius: 24,
    padding: 18,
    gap: 10,
  },
  showcaseHeader: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    marginBottom: 4,
  },
  showcaseEyebrow: {
    ...t.button,
    color: p.textMuted,
    fontSize: 10,
    letterSpacing: 1.1,
  },
  dotsRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
  },
  dotActive: {
    width: 18,
    height: 6,
    borderRadius: 999,
    backgroundColor: p.secondaryLight,
  },
  dotMuted: {
    width: 6,
    height: 6,
    borderRadius: 999,
    backgroundColor: p.glassBorderStrong,
  },
  highlightRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 12,
    padding: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  highlightRowActive: {
    backgroundColor: p.secondarySoft,
    borderColor: p.secondaryBorder,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: p.secondarySoft,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  iconCircleActive: {
    backgroundColor: p.secondary,
    borderColor: p.secondaryBorder,
  },
  highlightCopy: {
    flex: 1,
    gap: 2,
  },
  highlightText: {
    ...t.label,
    color: p.textPrimary,
    fontSize: 14,
  },
  highlightDetail: {
    ...t.body,
    color: p.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
  bottomBar: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
  },
});

