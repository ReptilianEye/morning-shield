import { StyleSheet, View } from 'react-native';
import { SymbolView } from 'expo-symbols';

import { ThemedText } from '@/components/themed-text';
import { DIFFICULTY_META, DifficultyLevel } from '@/constants/difficulty';
import { useTheme } from '@/hooks/use-theme';
import { formatSolveSummary, SolveTimeStats } from '@/store/useMorningStore';

interface SolveTimeBadgeProps {
  elapsedMs: number;
  isNewBest: boolean;
  stats: SolveTimeStats;
  difficulty?: DifficultyLevel;
  variantLabel?: string;
  darkSurface?: boolean;
}

/**
 * Displays the completion duration and personal best / previous-day comparison pill.
 */
export function SolveTimeBadge({
  elapsedMs,
  isNewBest,
  stats,
  difficulty,
  variantLabel,
  darkSurface = false,
}: SolveTimeBadgeProps) {
  const theme = useTheme();
  const rawSummary = formatSolveSummary(elapsedMs, stats, isNewBest);
  const prefix = variantLabel ?? (difficulty ? DIFFICULTY_META[difficulty].shortLabel : undefined);
  const summary = prefix ? `${prefix} · ${rawSummary}` : rawSummary;
  const tintColor = darkSurface ? '#4ADE80' : theme.success;
  const backgroundColor = darkSurface ? 'rgba(34, 197, 94, 0.18)' : theme.successSoft;
  const borderColor = darkSurface ? 'rgba(74, 222, 128, 0.35)' : 'transparent';

  return (
    <View style={[styles.pill, { backgroundColor, borderColor, borderWidth: darkSurface ? 1 : 0 }]}>
      <SymbolView
        name={{ ios: 'timer' }}
        size={13}
        tintColor={tintColor}
        fallback={
          <ThemedText type="smallBold" style={{ color: tintColor }}>
            ⏱
          </ThemedText>
        }
      />
      <ThemedText type="smallBold" style={[styles.text, { color: tintColor }]}>
        {summary}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    maxWidth: '100%',
  },
  text: {
    flexShrink: 1,
    textAlign: 'center',
  },
});
