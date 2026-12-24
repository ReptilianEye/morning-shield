import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import {
  Canvas,
  Circle,
  Group,
  Path,
} from '@shopify/react-native-skia';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { SymbolView } from 'expo-symbols';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { DIFFICULTY_META, resolveDifficultyParams } from '@/constants/difficulty';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useShakeDetector } from '@/hooks/useShakeDetector';
import { useSolveTimer } from '@/hooks/useSolveTimer';
import { IceOverlayCanvas, ImpactPoint } from '@/components/IceOverlayCanvas';
import { IceCatIllustration } from '@/components/IceCatIllustration';
import { SolveTimeBadge } from '@/components/SolveTimeBadge';
import {
  getLocalDateKey,
  getSolveTimeStats,
  isWithinWakeWindow,
  useMorningStore,
} from '@/store/useMorningStore';

type IceCatPhase = 'ice' | 'eagles' | 'solved';

interface EagleTarget {
  id: string;
  xPercent: number;
  yPercent: number;
  facingRight: boolean;
  delayMs: number;
}

const EAGLE_SIZE = 62;

// Well-spaced perimeter slots around the cat so eagles never obscure the cat's face or overlap
const EAGLE_SLOTS: { xPercent: number; yPercent: number; facingRight: boolean }[] = [
  { xPercent: 0.19, yPercent: 0.17, facingRight: true },
  { xPercent: 0.81, yPercent: 0.17, facingRight: false },
  { xPercent: 0.16, yPercent: 0.49, facingRight: true },
  { xPercent: 0.84, yPercent: 0.49, facingRight: false },
  { xPercent: 0.21, yPercent: 0.81, facingRight: true },
  { xPercent: 0.79, yPercent: 0.81, facingRight: false },
  { xPercent: 0.5, yPercent: 0.12, facingRight: true },
  { xPercent: 0.5, yPercent: 0.88, facingRight: false },
];

function createEagles(count: number): EagleTarget[] {
  const safeCount = Math.max(1, Math.min(EAGLE_SLOTS.length, count));
  return EAGLE_SLOTS.slice(0, safeCount).map((slot, index) => ({
    id: `eagle-${index}`,
    xPercent: slot.xPercent + (Math.random() - 0.5) * 0.04,
    yPercent: slot.yPercent + (Math.random() - 0.5) * 0.04,
    facingRight: slot.facingRight,
    delayMs: index * 140,
  }));
}

interface AttackingEagleProps {
  eagle: EagleTarget;
  x: number;
  y: number;
  onDefeat: (id: string, tapX: number, tapY: number) => void;
}

function AttackingEagle({ eagle, x, y, onDefeat }: AttackingEagleProps) {
  const swoop = useSharedValue(0);
  const pulse = useSharedValue(1);

  useEffect(() => {
    swoop.set(
      withRepeat(
        withSequence(
          withTiming(1, { duration: 680 }),
          withTiming(0, { duration: 680 })
        ),
        -1,
        true
      )
    );
    pulse.set(
      withRepeat(
        withSequence(
          withTiming(1.12, { duration: 540 }),
          withTiming(0.94, { duration: 540 })
        ),
        -1,
        true
      )
    );
  }, [pulse, swoop]);

  const animatedStyle = useAnimatedStyle(() => {
    const dir = eagle.facingRight ? 1 : -1;
    return {
      transform: [
        { translateX: swoop.value * 6 * dir },
        { translateY: -swoop.value * 6 },
        { scale: pulse.value },
      ],
    };
  });

  const flipTransform = eagle.facingRight
    ? undefined
    : [{ translateX: EAGLE_SIZE }, { scaleX: -1 }];

  return (
    <Animated.View
      style={[
        styles.eagleWrapper,
        animatedStyle,
        {
          left: x - EAGLE_SIZE / 2,
          top: y - EAGLE_SIZE / 2,
        },
      ]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Tap attacking eagle"
        onPress={() => onDefeat(eagle.id, x, y)}
        style={({ pressed }) => [styles.eaglePressable, pressed && styles.pressed]}>
        <View style={styles.eagleDangerRing} />
        <Canvas style={{ width: EAGLE_SIZE, height: EAGLE_SIZE }}>
          <Group transform={flipTransform}>
            {/* Swept dark-brown wings */}
            <Path
              path="M 8 18 Q 20 12 31 28 Q 22 33 10 29 Z"
              color="#5C3A21"
            />
            <Path
              path="M 12 28 Q 22 24 34 32 Q 24 41 11 39 Z"
              color="#432818"
            />
            {/* Tail feathers */}
            <Path
              path="M 8 36 L 17 34 L 18 42 L 6 44 Z"
              color="#3A2213"
            />
            {/* Body */}
            <Path
              path="M 16 32 Q 28 24 41 29 Q 42 40 28 43 Q 17 42 16 32 Z"
              color="#6F4526"
            />
            {/* White head */}
            <Circle cx={40} cy={24} r={9.5} color="#F8FAFC" />
            {/* Fierce dark eye */}
            <Circle cx={42.5} cy={22.5} r={2.2} color="#0F172A" />
            <Path
              path="M 38 19.5 L 45.5 21"
              style="stroke"
              strokeWidth={2}
              strokeCap="round"
              color="#0F172A"
            />
            {/* Curved golden beak */}
            <Path
              path="M 48 22 L 57 25 L 51 29.5 L 47.5 26.5 Z"
              color="#F59E0B"
            />
            {/* Golden talons aimed toward the cat */}
            <Path
              path="M 30 42 L 34 50 L 39 48 M 34 50 L 33 54"
              style="stroke"
              strokeWidth={2.6}
              strokeCap="round"
              strokeJoin="round"
              color="#F59E0B"
            />
            {/* Crisp wing outline */}
            <Path
              path="M 8 18 Q 20 12 31 28"
              style="stroke"
              strokeWidth={2}
              strokeCap="round"
              color="#2A180D"
            />
          </Group>
        </Canvas>
      </Pressable>
    </Animated.View>
  );
}

export default function IceCatRiddleScreen() {
  const difficulty = useMorningStore((state) => state.difficulty);
  const developerOverrides = useMorningStore((state) => state.developerOverrides);
  const iceConfig = useMemo(
    () => resolveDifficultyParams(difficulty, developerOverrides).iceCat,
    [difficulty, developerOverrides]
  );

  return (
    <IceCatRiddleInner
      key={`${difficulty}-${iceConfig.shakesRequired}-${iceConfig.eagleCount}`}
      difficulty={difficulty}
      iceConfig={iceConfig}
    />
  );
}

interface IceCatRiddleInnerProps {
  difficulty: ReturnType<typeof useMorningStore.getState>['difficulty'];
  iceConfig: ReturnType<typeof resolveDifficultyParams>['iceCat'];
}

function IceCatRiddleInner({ difficulty, iceConfig }: IceCatRiddleInnerProps) {
  const theme = useTheme();
  const markRiddleSolved = useMorningStore((state) => state.markRiddleSolved);
  const shieldEnabled = useMorningStore((state) => state.shieldEnabled);
  const wakeWindow = useMorningStore((state) => state.wakeWindow);
  const lastSolvedDate = useMorningStore((state) => state.lastSolvedDate);
  const solveTimes = useMorningStore((state) => state.solveTimes);
  const isLockedMode =
    shieldEnabled && isWithinWakeWindow(wakeWindow) && lastSolvedDate !== getLocalDateKey();
  const { solveResult, completeSolve, resetTimer } = useSolveTimer('ice-cat', difficulty);
  const solveStats = useMemo(
    () => getSolveTimeStats(solveTimes, 'ice-cat', undefined, difficulty),
    [solveTimes, difficulty]
  );
  const difficultyMeta = DIFFICULTY_META[difficulty];

  const [shakesCompleted, setShakesCompleted] = useState(0);
  const [impactPoints, setImpactPoints] = useState<ImpactPoint[]>([]);
  const [eagles, setEagles] = useState<EagleTarget[]>(() => createEagles(iceConfig.eagleCount));
  const [canvasDimensions, setCanvasDimensions] = useState({ width: 0, height: 0 });
  const [statusMessage, setStatusMessage] = useState(
    `Shake your phone ${iceConfig.shakesRequired} times to shatter the ice.`
  );

  const joltX = useSharedValue(0);

  const iceBroken = shakesCompleted >= iceConfig.shakesRequired;
  const phase: IceCatPhase = !iceBroken ? 'ice' : eagles.length > 0 ? 'eagles' : 'solved';
  const isSolved = phase === 'solved';

  const iceHealthPercent = iceBroken
    ? 0
    : Math.max(
        0,
        Math.min(
          100,
          Math.round(
            ((iceConfig.shakesRequired - shakesCompleted) / iceConfig.shakesRequired) * 100
          )
        )
      );

  const eaglesDefeated = iceConfig.eagleCount - eagles.length;

  useEffect(() => {
    if (!isSolved) return;

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    markRiddleSolved();
    completeSolve();
  }, [completeSolve, isSolved, markRiddleSolved]);

  const triggerJolt = useCallback(
    (intensity: number) => {
      joltX.set(
        withSequence(
          withTiming(-intensity, { duration: 40 }),
          withTiming(intensity, { duration: 40 }),
          withTiming(-intensity * 0.5, { duration: 40 }),
          withTiming(0, { duration: 40 })
        )
      );
    },
    [joltX]
  );

  const arenaAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: joltX.value }],
  }));

  const handleCanvasLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setCanvasDimensions({ width, height });
  }, []);

  const handleShake = useCallback(() => {
    if (phase !== 'ice') return;

    const nextShakes = Math.min(iceConfig.shakesRequired, shakesCompleted + 1);
    setShakesCompleted(nextShakes);

    const { width, height } = canvasDimensions;
    if (width > 0 && height > 0) {
      const shakeX = width * (0.28 + Math.random() * 0.44);
      const shakeY = height * (0.28 + Math.random() * 0.44);

      setImpactPoints((prev) => [
        ...prev,
        {
          id: `shake-${Date.now()}-${prev.length}`,
          x: shakeX,
          y: shakeY,
          radius: 125 + Math.random() * 35,
          branches: 7,
        },
      ]);
    }

    if (nextShakes >= iceConfig.shakesRequired) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      triggerJolt(10);
      setStatusMessage(
        `The ice shattered — eagles are attacking! Tap all ${iceConfig.eagleCount} eagles to protect the cat.`
      );
    } else {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
      triggerJolt(7);
      const remaining = iceConfig.shakesRequired - nextShakes;
      setStatusMessage(
        `Nice crack! Shake ${remaining} more ${remaining === 1 ? 'time' : 'times'} to break free.`
      );
    }
  }, [phase, iceConfig.shakesRequired, iceConfig.eagleCount, shakesCompleted, canvasDimensions, triggerJolt]);

  useShakeDetector({
    onShake: handleShake,
    threshold: 2.2,
    interval: 80,
    cooldownMs: 380,
    enabled: phase === 'ice',
  });

  const handleIceTapNudge = useCallback(() => {
    if (phase !== 'ice') return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    triggerJolt(2.5);
    setStatusMessage('Shake your phone first to shatter the ice!');
  }, [phase, triggerJolt]);

  const iceTapGesture = useMemo(() => {
    return Gesture.Tap()
      .enabled(phase === 'ice')
      .onEnd(() => {
        runOnJS(handleIceTapNudge)();
      });
  }, [phase, handleIceTapNudge]);

  const handleDefeatEagle = useCallback(
    (eagleId: string) => {
      if (phase !== 'eagles') return;
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
      triggerJolt(5);

      setEagles((prev) => {
        const next = prev.filter((e) => e.id !== eagleId);
        if (next.length > 0) {
          setStatusMessage(
            `${next.length} ${next.length === 1 ? 'eagle' : 'eagles'} left — keep tapping!`
          );
        } else {
          setStatusMessage('All eagles chased away! The cat is warm and safe.');
        }
        return next;
      });
    },
    [phase, triggerJolt]
  );

  const handleReset = useCallback(() => {
    setShakesCompleted(0);
    setImpactPoints([]);
    setEagles(createEagles(iceConfig.eagleCount));
    setStatusMessage(`Shake your phone ${iceConfig.shakesRequired} times to shatter the ice.`);
    resetTimer();
  }, [iceConfig.eagleCount, iceConfig.shakesRequired, resetTimer]);

  const progressColor = isSolved
    ? theme.success
    : phase === 'eagles'
      ? '#EF4444'
      : iceHealthPercent > 50
        ? '#0EA5E9'
        : '#F59E0B';

  const progressPercent = isSolved
    ? 100
    : phase === 'ice'
      ? Math.round((shakesCompleted / iceConfig.shakesRequired) * 100)
      : Math.round((eaglesDefeated / iceConfig.eagleCount) * 100);

  const progressLabel = isSolved
    ? 'Cat Protected!'
    : phase === 'ice'
      ? 'Step 1/2 · Break the Ice'
      : 'Step 2/2 · Defeat Eagles';

  const progressCounter = isSolved
    ? 'Safe!'
    : phase === 'ice'
      ? `${shakesCompleted} / ${iceConfig.shakesRequired} shakes`
      : `${eaglesDefeated} / ${iceConfig.eagleCount} cleared`;

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        {/* Top Bar */}
        <View style={styles.topBar}>
          {isLockedMode && !isSolved ? (
            <View
              style={[
                styles.navPill,
                { backgroundColor: theme.card, borderColor: theme.border },
              ]}>
              <SymbolView
                name={{ ios: 'lock.fill' }}
                size={13}
                tintColor={theme.textSecondary}
                fallback={<ThemedText type="smallBold">🔒</ThemedText>}
              />
              <ThemedText type="smallBold" themeColor="textSecondary">
                Locked
              </ThemedText>
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back to home"
              onPress={() => router.back()}
              style={({ pressed }) => [
                styles.navPill,
                { backgroundColor: theme.card, borderColor: theme.border },
                pressed && styles.pressed,
              ]}>
              <SymbolView
                name={{ ios: 'chevron.left' }}
                size={14}
                tintColor={theme.text}
                fallback={<ThemedText type="smallBold">‹</ThemedText>}
              />
              <ThemedText type="smallBold">Back</ThemedText>
            </Pressable>
          )}

          <ThemedText type="eyebrow" themeColor="textSecondary">
            CHALLENGE 1
          </ThemedText>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Reset ice cat challenge"
            onPress={handleReset}
            style={({ pressed }) => [
              styles.navPill,
              { backgroundColor: theme.card, borderColor: theme.border },
              pressed && styles.pressed,
            ]}>
            <SymbolView
              name={{ ios: 'arrow.counterclockwise' }}
              size={13}
              tintColor={theme.text}
              fallback={<ThemedText type="smallBold">↻</ThemedText>}
            />
            <ThemedText type="smallBold">Reset</ThemedText>
          </Pressable>
        </View>

        {/* Title & Subtitle */}
        <View style={styles.header}>
          <ThemedText type="title">Break the Ice Cat</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {isSolved ? 'You freed and protected the cat! Morning shield is ready.' : statusMessage}
          </ThemedText>
        </View>

        {/* Progress Card */}
        <View
          style={[
            styles.progressCard,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}>
          <View style={styles.progressLabelRow}>
            <View style={styles.progressTitleGroup}>
              <ThemedText type="smallBold">{progressLabel}</ThemedText>
              <View style={[styles.difficultyPill, { backgroundColor: difficultyMeta.badgeBg }]}>
                <ThemedText
                  type="small"
                  style={[styles.difficultyPillText, { color: difficultyMeta.tint }]}>
                  {difficultyMeta.shortLabel}
                </ThemedText>
              </View>
            </View>
            <ThemedText type="smallBold" style={{ color: progressColor }}>
              {progressCounter}
            </ThemedText>
          </View>
          <View style={[styles.progressTrack, { backgroundColor: theme.backgroundSelected }]}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${progressPercent}%`,
                  backgroundColor: progressColor,
                },
              ]}
            />
          </View>
        </View>

        {/* Interactive Arena */}
        <Animated.View
          style={[
            styles.canvasContainer,
            arenaAnimatedStyle,
            isSolved
              ? styles.canvasFreed
              : phase === 'eagles'
                ? styles.canvasEagles
                : styles.canvasFrozen,
          ]}
          onLayout={handleCanvasLayout}>
          <GestureDetector gesture={iceTapGesture}>
            <View style={styles.canvasInteractiveArea}>
              <View style={styles.catStage}>
                <IceCatIllustration iceHealth={iceHealthPercent} size={200} />
                <ThemedText type="subtitle" style={styles.catTitle}>
                  {isSolved
                    ? 'Warm & Safe!'
                    : phase === 'eagles'
                      ? 'Eagles Attacking!'
                      : 'Chilly Cat Inside'}
                </ThemedText>
                <ThemedText type="small" style={styles.catSubtext}>
                  {isSolved
                    ? 'Great job shattering the ice and protecting the cat.'
                    : phase === 'eagles'
                      ? 'Tap every eagle before it reaches the cat!'
                      : 'Shake your phone to break open the ice.'}
                </ThemedText>
                {isSolved && solveResult && (
                  <SolveTimeBadge
                    elapsedMs={solveResult.elapsedMs}
                    isNewBest={solveResult.isNewBest}
                    stats={solveStats}
                    variantLabel={solveResult.variantLabel}
                    darkSurface
                  />
                )}
              </View>

              {/* Frost & Procedural Crack Layer (Phase 1 only) */}
              {phase === 'ice' && canvasDimensions.width > 0 && canvasDimensions.height > 0 && (
                <IceOverlayCanvas
                  width={canvasDimensions.width}
                  height={canvasDimensions.height}
                  iceHealth={iceHealthPercent}
                  impactPoints={impactPoints}
                />
              )}

              {/* Attacking Eagles (Phase 2 only) */}
              {phase === 'eagles' &&
                canvasDimensions.width > 0 &&
                canvasDimensions.height > 0 &&
                eagles.map((eagle) => (
                  <AttackingEagle
                    key={eagle.id}
                    eagle={eagle}
                    x={eagle.xPercent * canvasDimensions.width}
                    y={eagle.yPercent * canvasDimensions.height}
                    onDefeat={handleDefeatEagle}
                  />
                ))}
            </View>
          </GestureDetector>
        </Animated.View>

        {/* Footer */}
        <View style={styles.footer}>
          {isSolved ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.back()}
              style={({ pressed }) => [
                styles.finishButton,
                { backgroundColor: theme.success },
                pressed && styles.pressed,
              ]}>
              <ThemedText type="smallBold" style={styles.finishButtonText}>
                Start Your Day
              </ThemedText>
              <SymbolView
                name={{ ios: 'arrow.right' }}
                size={15}
                tintColor="#FFFFFF"
                fallback={<ThemedText style={styles.finishButtonText}>→</ThemedText>}
              />
            </Pressable>
          ) : (
            <View
              style={[
                styles.hintBar,
                { backgroundColor: theme.card, borderColor: theme.border },
              ]}>
              {phase === 'ice' ? (
                <View style={styles.hintItem}>
                  <SymbolView
                    name={{ ios: 'iphone.radiowaves.left.and.right' }}
                    size={16}
                    tintColor={theme.accent}
                    fallback={<ThemedText>📱</ThemedText>}
                  />
                  <ThemedText type="smallBold">Shake phone to shatter ice</ThemedText>
                </View>
              ) : (
                <View style={styles.hintItem}>
                  <SymbolView
                    name={{ ios: 'hand.tap.fill' }}
                    size={16}
                    tintColor="#EF4444"
                    fallback={<ThemedText>🦅</ThemedText>}
                  />
                  <ThemedText type="smallBold">Tap all attacking eagles</ThemedText>
                </View>
              )}
            </View>
          )}
        </View>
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
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.three,
    gap: Spacing.three,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  navPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  header: {
    gap: 4,
  },
  progressCard: {
    paddingHorizontal: Spacing.three,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  progressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  progressTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  difficultyPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  difficultyPillText: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '700',
  },
  progressTrack: {
    height: 8,
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  canvasContainer: {
    flex: 1,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1.5,
  },
  canvasFrozen: {
    backgroundColor: '#0F1E33',
    borderColor: 'rgba(125, 211, 252, 0.45)',
  },
  canvasEagles: {
    backgroundColor: '#27191B',
    borderColor: 'rgba(239, 68, 68, 0.55)',
  },
  canvasFreed: {
    backgroundColor: '#1E1B2E',
    borderColor: 'rgba(251, 191, 36, 0.55)',
  },
  canvasInteractiveArea: {
    flex: 1,
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  catStage: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
    gap: 6,
  },
  catTitle: {
    color: '#F8FAFC',
    textAlign: 'center',
  },
  catSubtext: {
    color: 'rgba(226, 232, 240, 0.85)',
    textAlign: 'center',
    maxWidth: 250,
  },
  eagleWrapper: {
    position: 'absolute',
    width: EAGLE_SIZE,
    height: EAGLE_SIZE,
    zIndex: 20,
  },
  eaglePressable: {
    width: EAGLE_SIZE,
    height: EAGLE_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eagleDangerRing: {
    position: 'absolute',
    width: EAGLE_SIZE - 4,
    height: EAGLE_SIZE - 4,
    borderRadius: (EAGLE_SIZE - 4) / 2,
    borderWidth: 2,
    borderColor: 'rgba(248, 113, 113, 0.82)',
    backgroundColor: 'rgba(239, 68, 68, 0.16)',
  },
  footer: {
    paddingTop: 2,
  },
  hintBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: Spacing.three,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
  },
  hintItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  finishButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    paddingHorizontal: Spacing.four,
    borderRadius: 16,
  },
  finishButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
  },
  pressed: {
    opacity: 0.78,
  },
});
