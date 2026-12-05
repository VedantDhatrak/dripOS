import type { GapAnalysisSuggestion } from '@dripos/shared';
import { Text, View } from 'react-native';
import type { GlobalPalette } from '../theme/palette';
import { useThemedStyles } from '../theme/ThemeProvider';
import type { GlobalTypography } from '../theme/typography';
import { GlassView } from './GlassView';

interface GapSuggestionCardProps {
  suggestion: GapAnalysisSuggestion;
  index: number;
}

export function GapSuggestionCard({
  suggestion,
  index,
}: GapSuggestionCardProps) {
  const styles = useThemedStyles(createStyles);

  return (
    <GlassView variant="card" style={styles.card}>
      <View style={styles.topRow}>
        <Text style={styles.rank}>#{index + 1}</Text>
        <View style={styles.categoryBadge}>
          <Text style={styles.categoryText}>
            {suggestion.category.replace('_', ' ')}
          </Text>
        </View>
        <View style={styles.comboBadge}>
          <Text style={styles.comboText}>
            +{suggestion.estimatedNewCombinations} outfits
          </Text>
        </View>
      </View>

      <Text style={styles.title}>{suggestion.title}</Text>
      <Text style={styles.rationale}>{suggestion.rationale}</Text>
    </GlassView>
  );
}

const createStyles = (p: GlobalPalette, t: GlobalTypography) => ({
  card: {
    borderRadius: 14,
    padding: 15,
    marginBottom: 10,
  },
  topRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
    marginBottom: 8,
  },
  rank: {
    ...t.button,
    color: p.secondaryLight,
    fontSize: 13,
  },
  categoryBadge: {
    backgroundColor: p.glassElevated,
    borderWidth: 1,
    borderColor: p.glassBorder,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  categoryText: {
    ...t.label,
    color: p.textPrimary,
    fontSize: 11,
    textTransform: 'capitalize' as const,
  },
  comboBadge: {
    marginLeft: 'auto' as const,
    backgroundColor: p.successSoft,
    borderWidth: 1,
    borderColor: p.successBorder,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  comboText: {
    ...t.button,
    color: p.success,
    fontSize: 11,
  },
  title: {
    ...t.heading,
    color: p.textPrimary,
    fontSize: 16,
    marginBottom: 4,
  },
  rationale: {
    ...t.body,
    color: p.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
});
