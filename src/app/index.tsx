import { Link } from 'expo-router';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SymbolView } from 'expo-symbols';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import {
  DIFFICULTY_META,
  getDefaultSequenceTapScoreKeys,
} from '@/constants/difficulty';
import { CHALLENGE_CATALOG } from '@/constants/riddles';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  formatDurationMs,
  formatWakeWindow,
  getLocalDateKey,
  getSolveTimeStats,
  isWithinWakeWindow,
  useMorningStore,
} from '@/store/useMorningStore';

export default function LandingScreen() {
  const theme = useTheme();
  const {
    shieldEnabled,
    wakeWindow,
    selectedRiddle,
    difficulty,
    developerOverrides,
    lastSolvedDate,
    solveTimes,
  } = useMorningStore();
  const activeDifficultyMeta = DIFFICULTY_META[difficulty];
  const todayKey = getLocalDateKey();
  const solvedToday = lastSolvedDate === todayKey;
  const inWindow = isWithinWakeWindow(wakeWindow);
  const isLocked = shieldEnabled && inWindow && !solvedToday;

  const statusLabel = !shieldEnabled
    ? 'Shield Paused'
    : isLocked
      ? 'Morning Lock Active'
      : solvedToday
        ? 'Completed Today'
        : 'Unlocked';

  const statusHeadline = !shieldEnabled
    ? 'Shield is paused'
    : isLocked
      ? 'Time to wake up'
      : solvedToday
        ? 'Great job this morning'
        : 'Ready for the day';

  const statusBody = !shieldEnabled
    ? 'Your morning shield is turned off in Settings. You can still practice any challenge below.'
    : isLocked
      ? 'Complete a morning challenge below to unlock your day and stay clear of distractions.'
      : solvedToday
        ? 'You already cleared today’s morning challenge. Feel free to play any activity again.'
        : 'Your morning shield keeps distracting apps away during your window. Try any challenge below whenever you like.';

  const statusDotColor = !shieldEnabled
    ? theme.textSecondary
    : isLocked
      ? '#F59E0B'
      : theme.success;

  const statusPillBg = !shieldEnabled
    ? theme.backgroundSelected
    : isLocked
      ? 'rgba(245, 158, 11, 0.16)'
      : theme.successSoft;

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}>
          {/* Top Header */}
          <View style={styles.header}>
            <View style={styles.headerTextGroup}>
              <ThemedText type="eyebrow" themeColor="accent">
                GOOD MORNING
              </ThemedText>
              <ThemedText type="title" numberOfLines={1} adjustsFontSizeToFit>
                MorningShield
              </ThemedText>
            </View>

            <View style={styles.headerActions}>
              <Link href="/history" asChild>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Open solve history"
                  style={({ pressed }) => [styles.pressableRadius, pressed && styles.pressed]}>
                  <View
                    style={[
                      styles.settingsButton,
                      styles.cardShadow,
                      { backgroundColor: theme.card, borderColor: theme.border },
                    ]}>
                    <SymbolView
                      name={{ ios: 'calendar' }}
                      size={18}
                      tintColor={theme.text}
                      fallback={<ThemedText>📅</ThemedText>}
                    />
                  </View>
                </Pressable>
              </Link>

              <Link href="/settings" asChild>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Open settings"
                  style={({ pressed }) => [styles.pressableRadius, pressed && styles.pressed]}>
                  <View
                    style={[
                      styles.settingsButton,
                      styles.cardShadow,
                      { backgroundColor: theme.card, borderColor: theme.border },
                    ]}>
                    <SymbolView
                      name={{ ios: 'gearshape.fill' }}
                      size={18}
                      tintColor={theme.text}
                      fallback={<ThemedText>⚙️</ThemedText>}
                    />
                  </View>
                </Pressable>
              </Link>
            </View>
          </View>

          {/* Morning Status Card */}
          <View
            style={[
              styles.statusCard,
              styles.cardShadow,
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}>
            <View style={styles.statusTopRow}>
              <View style={[styles.statusPill, { backgroundColor: statusPillBg }]}>
                <View style={[styles.statusDot, { backgroundColor: statusDotColor }]} />
                <ThemedText type="smallBold" style={{ color: statusDotColor }}>
                  {statusLabel}
                </ThemedText>
              </View>
              <View style={styles.statusRightPills}>
                <View style={[styles.windowPill, { backgroundColor: activeDifficultyMeta.badgeBg }]}>
                  <ThemedText type="smallBold" style={{ color: activeDifficultyMeta.tint }}>
                    {activeDifficultyMeta.shortLabel}
                  </ThemedText>
                </View>
                <View style={[styles.windowPill, { backgroundColor: theme.backgroundSelected }]}>
                  <SymbolView
                    name={{ ios: 'sun.max.fill' }}
                    size={13}
                    tintColor="#F59E0B"
                    fallback={<ThemedText type="small">☀️</ThemedText>}
                  />
                  <ThemedText type="smallBold" themeColor="textSecondary">
                    {formatWakeWindow(wakeWindow)}
                  </ThemedText>
                </View>
              </View>
            </View>

            <ThemedText type="subtitle">{statusHeadline}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {statusBody}
            </ThemedText>
          </View>

          {/* Challenges Section */}
          <View style={styles.sectionHeaderRow}>
            <View style={styles.sectionHeader}>
              <ThemedText type="subtitle">Morning Challenges</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Choose a quick activity to get moving
              </ThemedText>
            </View>
            <Link href="/history" asChild>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="View solve history calendar"
                style={({ pressed }) => [styles.pressableRadius, pressed && styles.pressed]}>
                <View style={[styles.historyLinkPill, { backgroundColor: theme.accentSoft }]}>
                  <SymbolView
                    name={{ ios: 'calendar' }}
                    size={13}
                    tintColor={theme.accent}
                    fallback={<ThemedText type="small">📅</ThemedText>}
                  />
                  <ThemedText type="smallBold" style={{ color: theme.accent }}>
                    History
                  </ThemedText>
                </View>
              </Pressable>
            </Link>
          </View>

          <View style={styles.challengeList}>
            {CHALLENGE_CATALOG.map((challenge) => {
              const scoreKeyFilter =
                challenge.id === 'sequence-tap'
                  ? getDefaultSequenceTapScoreKeys(difficulty, developerOverrides)
                  : difficulty;
              const { bestMs } = getSolveTimeStats(
                solveTimes,
                challenge.id,
                todayKey,
                scoreKeyFilter
              );
              return (
                <Link key={challenge.href} href={challenge.href} asChild>
                  <Pressable
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.cardPressable, pressed && styles.pressed]}>
                    <View
                      style={[
                        styles.riddleCard,
                        styles.cardShadow,
                        { backgroundColor: theme.card, borderColor: theme.border },
                      ]}>
                      <View style={[styles.iconBadge, { backgroundColor: challenge.badgeBg }]}>
                        <SymbolView
                          name={{ ios: challenge.symbol }}
                          size={22}
                          tintColor={challenge.tint}
                          fallback={
                            <ThemedText style={styles.fallbackEmoji}>
                              {challenge.fallbackEmoji}
                            </ThemedText>
                          }
                        />
                      </View>

                      <View style={styles.cardBody}>
                        <View style={styles.cardTitleRow}>
                          <ThemedText type="bigger" style={styles.cardTitle}>
                            {challenge.title}
                          </ThemedText>
                          <View
                            style={[
                              styles.chevronCircle,
                              { backgroundColor: theme.backgroundSelected },
                            ]}>
                            <SymbolView
                              name={{ ios: 'chevron.right' }}
                              size={12}
                              tintColor={theme.textSecondary}
                              fallback={
                                <ThemedText type="smallBold" themeColor="textSecondary">
                                  ›
                                </ThemedText>
                              }
                            />
                          </View>
                        </View>

                        <ThemedText type="small" themeColor="textSecondary">
                          {challenge.description}
                        </ThemedText>

                        <View style={styles.tagRow}>
                          {selectedRiddle === challenge.id && (
                            <View style={[styles.tagPill, { backgroundColor: theme.accentSoft }]}>
                              <ThemedText
                                type="small"
                                style={[styles.tagText, { color: theme.accent }]}>
                                Preferred
                              </ThemedText>
                            </View>
                          )}
                          {bestMs !== null && (
                            <View style={[styles.bestPill, { backgroundColor: theme.successSoft }]}>
                              <SymbolView
                                name={{ ios: 'timer' }}
                                size={11}
                                tintColor={theme.success}
                                fallback={
                                  <ThemedText
                                    type="small"
                                    style={[styles.tagText, { color: theme.success }]}>
                                    ⏱
                                  </ThemedText>
                                }
                              />
                              <ThemedText
                                type="small"
                                style={[styles.tagText, { color: theme.success }]}>
                                Best {formatDurationMs(bestMs)}
                              </ThemedText>
                            </View>
                          )}
                          {challenge.tags.map((tag) => (
                            <View
                              key={tag}
                              style={[
                                styles.tagPill,
                                { backgroundColor: theme.backgroundSelected },
                              ]}>
                              <ThemedText
                                type="small"
                                themeColor="textSecondary"
                                style={styles.tagText}>
                                {tag}
                              </ThemedText>
                            </View>
                          ))}
                        </View>
                      </View>
                    </View>
                  </Pressable>
                </Link>
              );
            })}
          </View>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
  },
  safeArea: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
  },
  scrollContent: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.five,
    gap: Spacing.three,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.three,
  },
  headerTextGroup: {
    flex: 1,
    gap: 2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  pressableRadius: {
    borderRadius: 22,
  },
  settingsButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardShadow: Platform.select({
    ios: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.05,
      shadowRadius: 12,
    },
    android: {
      elevation: 2,
    },
    default: {},
  }),
  statusCard: {
    padding: Spacing.three,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  statusTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 2,
  },
  statusRightPills: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  windowPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  sectionHeaderRow: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  sectionHeader: {
    flex: 1,
    gap: 2,
  },
  historyLinkPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  challengeList: {
    gap: 12,
  },
  cardPressable: {
    borderRadius: 20,
  },
  riddleCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: Spacing.three,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 14,
  },
  iconBadge: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  fallbackEmoji: {
    fontSize: 22,
    lineHeight: 26,
  },
  cardBody: {
    flex: 1,
    gap: 6,
  },
  cardTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.two,
  },
  cardTitle: {
    flex: 1,
  },
  chevronCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  tagPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  bestPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  tagText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.99 }],
  },
});
