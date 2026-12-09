import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Alert, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SlideToStartButton } from '../components/auth/SlideToStartButton';
import { GlassView } from '../components/GlassView';
import type { GlobalPalette } from '../theme/palette';
import { useTheme, useThemedStyles } from '../theme/ThemeProvider';
import type { GlobalTypography } from '../theme/typography';

interface LandingScreenProps {
  onStart: () => void;
}

const HIGHLIGHTS = [
  { icon: 'camera-outline' as const, text: 'AI Auto-Tagging & Cutouts' },
  { icon: 'layers-outline' as const, text: 'Daily Flat-Lay Outfits' },
  { icon: 'sparkles-outline' as const, text: 'Wardrobe Gap Insights' },
];

export function LandingScreen({ onStart }: LandingScreenProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);

  const handleInfo = () => {
    Alert.alert(
      'DripOS',
      'Your personal AI wardrobe operating system. Slide or tap Start to sign in.'
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.topRow}>
        <Text style={styles.brand}>DripOS</Text>
        <View style={styles.versionPill}>
          <Text style={styles.versionText}>AI WARDROBE OS</Text>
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
            <View style={styles.dotActive} />
            <View style={styles.dotMuted} />
            <View style={styles.dotMuted} />
          </View>
          {HIGHLIGHTS.map((item) => (
            <View key={item.text} style={styles.highlightRow}>
              <View style={styles.iconCircle}>
                <Ionicons
                  name={item.icon}
                  size={18}
                  color={palette.secondaryLight}
                />
              </View>
              <Text style={styles.highlightText}>{item.text}</Text>
            </View>
          ))}
        </GlassView>
      </View>

      <View style={styles.bottomBar}>
        <Pressable onPress={handleInfo} style={styles.backCircle}>
          <Ionicons
            name="arrow-back"
            size={18}
            color={palette.textSecondary}
          />
        </Pressable>
        <SlideToStartButton label="Start" onComplete={onStart} />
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
    padding: 20,
    gap: 14,
  },
  showcaseHeader: {
    flexDirection: 'row' as const,
    gap: 6,
    marginBottom: 4,
  },
  dotActive: {
    width: 18,
    height: 6,
    borderRadius: 999,
    backgroundColor: p.secondary,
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
  highlightText: {
    ...t.label,
    color: p.textPrimary,
    fontSize: 14,
  },
  bottomBar: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 12,
  },
  backCircle: {
    width: 60,
    height: 60,
    borderRadius: 999,
    backgroundColor: p.glassSurface,
    borderWidth: 1,
    borderColor: p.glassBorder,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
});

