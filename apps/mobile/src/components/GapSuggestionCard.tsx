import type { GapAnalysisSuggestion } from '@dripos/shared';
import { StyleSheet, Text, View } from 'react-native';

interface GapSuggestionCardProps {
  suggestion: GapAnalysisSuggestion;
  index: number;
}

export function GapSuggestionCard({
  suggestion,
  index,
}: GapSuggestionCardProps) {
  return (
    <View style={styles.card}>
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
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#141418',
    borderRadius: 14,
    padding: 15,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#25252E',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  rank: {
    color: '#38BDF8',
    fontSize: 13,
    fontWeight: '800',
  },
  categoryBadge: {
    backgroundColor: '#1E1E26',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  categoryText: {
    color: '#D4D4D8',
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  comboBadge: {
    marginLeft: 'auto',
    backgroundColor: '#14532D',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  comboText: {
    color: '#86EFAC',
    fontSize: 11,
    fontWeight: '700',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
  },
  rationale: {
    color: '#A1A1AA',
    fontSize: 13,
    lineHeight: 18,
  },
});

