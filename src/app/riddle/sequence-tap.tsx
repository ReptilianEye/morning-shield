import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { SymbolView } from 'expo-symbols';

import { SolveTimeBadge } from '@/components/SolveTimeBadge';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import {
  DIFFICULTY_META,
  formatSequenceTapVariantLabel,
  getSequenceTapScoreKey,
  resolveDifficultyParams,
  SEQUENCE_SIZE_OPTIONS,
  SEQUENCE_VARIANT_OPTIONS,
  SequenceVariant,
} from '@/constants/difficulty';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useSolveTimer } from '@/hooks/useSolveTimer';
import { useTheme } from '@/hooks/use-theme';
import {
  getLocalDateKey,
  getSolveTimeStats,
  isWithinWakeWindow,
  useMorningStore,
} from '@/store/useMorningStore';

const ARENA_PADDING = 14;
const CELL_MARGIN = 4;

type SequenceContentMode = 'numbers' | 'letters';
type SequenceDirection = 'asc' | 'desc';

interface SequenceGridLayout {
  cols: number;
  rows: number;
  tileSize: number;
}

function getSequenceGridLayout(totalTiles: number): SequenceGridLayout {
  if (totalTiles <= 12) return { cols: 4, rows: 4, tileSize: 54 };
  if (totalTiles <= 20) return { cols: 4, rows: 6, tileSize: 50 };
  return { cols: 5, rows: 6, tileSize: 44 };
}

function getSequenceValues(mode: SequenceContentMode, totalTiles: number): string[] {
  if (mode === 'numbers') {
    return Array.from({ length: totalTiles }, (_, i) => String(i + 1));
  }
  return Array.from({ length: totalTiles }, (_, i) => String.fromCharCode(65 + i));
}

interface SequenceTile {
  value: string;
  x: number;
  y: number;
}

function getOrderedSequence(
  mode: SequenceContentMode,
  direction: SequenceDirection,
  totalTiles: number
): string[] {
  const base = getSequenceValues(mode, totalTiles);
  return direction === 'asc' ? base : [...base].reverse();
}

function variantToParts(variant: SequenceVariant): {
  mode: SequenceContentMode;
  direction: SequenceDirection;
} {
  switch (variant) {
    case 'numbers-asc':
      return { mode: 'numbers', direction: 'asc' };
    case 'numbers-desc':
      return { mode: 'numbers', direction: 'desc' };
    case 'letters-asc':
      return { mode: 'letters', direction: 'asc' };
    case 'letters-desc':
      return { mode: 'letters', direction: 'desc' };
  }
}

function pickRandomVariant(allowed: readonly SequenceVariant[]): SequenceVariant {
  if (allowed.length === 0) return 'numbers-asc';
  return allowed[Math.floor(Math.random() * allowed.length)];
}

/**
 * Places shuffled number or letter tiles across a jittered grid so tiles scatter
 * organically in 2D without ever overlapping.
 */
function generateShuffledTiles(
  width: number,
  height: number,
  mode: SequenceContentMode,
  totalTiles: number,
  layout: SequenceGridLayout
): SequenceTile[] {
  const { cols, rows, tileSize } = layout;
  const innerW = Math.max(tileSize * cols, width - ARENA_PADDING * 2);
  const innerH = Math.max(tileSize * rows, height - ARENA_PADDING * 2);
  const cellW = innerW / cols;
  const cellH = innerH / rows;

  const cells: { col: number; row: number }[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      cells.push({ col, row });
    }
  }

  for (let i = cells.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cells[i], cells[j]] = [cells[j], cells[i]];
  }

  const values = [...getSequenceValues(mode, totalTiles)];
  for (let i = values.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [values[i], values[j]] = [values[j], values[i]];
  }

  const jitterXMax = Math.max(0, cellW - tileSize - CELL_MARGIN * 2);
  const jitterYMax = Math.max(0, cellH - tileSize - CELL_MARGIN * 2);

  return values.map((value, idx) => {
    const { col, row } = cells[idx];
    const x = ARENA_PADDING + col * cellW + CELL_MARGIN + Math.random() * jitterXMax;
    const y = ARENA_PADDING + row * cellH + CELL_MARGIN + Math.random() * jitterYMax;
    return { value, x, y };
  });
}

interface TileViewProps {
  tile: SequenceTile;
  tileSize: number;
  contentMode: SequenceContentMode;
  isCleared: boolean;
  isWrongFlash: boolean;
  onPress: (value: string) => void;
}

function SequenceTileButton({
  tile,
  tileSize,
  contentMode,
  isCleared,
  isWrongFlash,
  onPress,
}: TileViewProps) {
  const theme = useTheme();
  const opacity = useSharedValue(1);
  const scale = useSharedValue(1);
  const shakeX = useSharedValue(0);

  useEffect(() => {
    if (isCleared) {
      scale.set(withTiming(0.65, { duration: 180 }));
      opacity.set(withTiming(0, { duration: 180 }));
    } else {
      scale.set(withTiming(1, { duration: 180 }));
      opacity.set(withTiming(1, { duration: 180 }));
    }
  }, [isCleared, opacity, scale]);

  useEffect(() => {
    if (isWrongFlash) {
      shakeX.set(
        withSequence(
          withTiming(-7, { duration: 45 }),
          withTiming(7, { duration: 45 }),
          withTiming(-5, { duration: 45 }),
          withTiming(5, { duration: 45 }),
          withTiming(0, { duration: 45 })
        )
      );
    }
  }, [isWrongFlash, shakeX]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateX: shakeX.value }, { scale: scale.value }],
  }));

  const tileLabel =
    contentMode === 'numbers' ? `Number ${tile.value}` : `Letter ${tile.value}`;

  return (
    <Animated.View
      pointerEvents={isCleared ? 'none' : 'auto'}
      style={[
        styles.tileWrapper,
        animatedStyle,
        {
          left: tile.x,
          top: tile.y,
          width: tileSize,
          height: tileSize,
        },
      ]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tileLabel}
        disabled={isCleared}
        onPress={() => onPress(tile.value)}
        style={({ pressed }) => [
          styles.tileButton,
          {
            width: tileSize,
            height: tileSize,
            borderRadius: tileSize < 48 ? 13 : 16,
            backgroundColor: isWrongFlash ? 'rgba(239, 68, 68, 0.16)' : theme.card,
            borderColor: isWrongFlash ? '#EF4444' : theme.border,
          },
          pressed && styles.tilePressed,
        ]}>
        <ThemedText
          type="bigger"
          style={[
            contentMode === 'numbers' && styles.tileNumberText,
            isWrongFlash && styles.tileWrongText,
          ]}>
          {tile.value}
        </ThemedText>
      </Pressable>
    </Animated.View>
  );
}

export default function SequenceTapRiddleScreen() {
  const difficulty = useMorningStore((state) => state.difficulty);
  const developerOverrides = useMorningStore((state) => state.developerOverrides);
  const seqPreset = useMemo(
    () => resolveDifficultyParams(difficulty, developerOverrides).sequenceTap,
    [difficulty, developerOverrides]
  );

  return (
    <SequenceTapRiddleInner
      key={`${difficulty}-${seqPreset.tileCount}`}
      difficulty={difficulty}
      initialTileCount={seqPreset.tileCount}
      allowedVariants={seqPreset.allowedVariants}
    />
  );
}

interface SequenceTapRiddleInnerProps {
  difficulty: ReturnType<typeof useMorningStore.getState>['difficulty'];
  initialTileCount: number;
  allowedVariants: readonly SequenceVariant[];
}

function SequenceTapRiddleInner({
  difficulty,
  initialTileCount,
  allowedVariants,
}: SequenceTapRiddleInnerProps) {
  const theme = useTheme();
  const markRiddleSolved = useMorningStore((state) => state.markRiddleSolved);
  const shieldEnabled = useMorningStore((state) => state.shieldEnabled);
  const wakeWindow = useMorningStore((state) => state.wakeWindow);
  const lastSolvedDate = useMorningStore((state) => state.lastSolvedDate);
  const solveTimes = useMorningStore((state) => state.solveTimes);

  const isLockedMode =
    shieldEnabled && isWithinWakeWindow(wakeWindow) && lastSolvedDate !== getLocalDateKey();
  const difficultyMeta = DIFFICULTY_META[difficulty];

  const [tileCount, setTileCount] = useState(initialTileCount);
  const [variant, setVariant] = useState<SequenceVariant>(() =>
    pickRandomVariant(allowedVariants)
  );
  const scoreKey = useMemo(
    () => getSequenceTapScoreKey(tileCount, variant),
    [tileCount, variant]
  );
  const variantLabel = useMemo(
    () => formatSequenceTapVariantLabel(tileCount, variant),
    [tileCount, variant]
  );
  const { solveResult, completeSolve, resetTimer } = useSolveTimer(
    'sequence-tap',
    scoreKey,
    variantLabel
  );
  const solveStats = useMemo(
    () => getSolveTimeStats(solveTimes, 'sequence-tap', undefined, scoreKey),
    [solveTimes, scoreKey]
  );
  const { mode: contentMode, direction } = variantToParts(variant);
  const gridLayout = useMemo(() => getSequenceGridLayout(tileCount), [tileCount]);
  const lastLetter = String.fromCharCode(64 + tileCount);

  const [arenaSize, setArenaSize] = useState({ width: 0, height: 0 });
  const [tiles, setTiles] = useState<SequenceTile[]>([]);
  const [clearedValues, setClearedValues] = useState<string[]>([]);
  const [wrongTileValue, setWrongTileValue] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const arenaSizeRef = useRef({ width: 0, height: 0 });
  const contentModeRef = useRef<SequenceContentMode>(contentMode);
  const clearedCountRef = useRef(0);
  const wrongTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    contentModeRef.current = contentMode;
  }, [contentMode]);

  const sequence = useMemo(
    () => getOrderedSequence(contentMode, direction, tileCount),
    [contentMode, direction, tileCount]
  );

  const clearedCount = clearedValues.length;
  useEffect(() => {
    clearedCountRef.current = clearedCount;
  }, [clearedCount]);
  const isCompleted = clearedCount >= tileCount;
  const expectedValue = sequence[clearedCount];

  useEffect(() => {
    return () => {
      if (wrongTimerRef.current) {
        clearTimeout(wrongTimerRef.current);
      }
    };
  }, []);

  const handleArenaLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const { width, height } = event.nativeEvent.layout;
      if (width <= 0 || height <= 0) return;

      const prevSize = arenaSizeRef.current;
      const sizeChanged =
        Math.abs(width - prevSize.width) > 2 || Math.abs(height - prevSize.height) > 2;

      if (!sizeChanged) return;

      arenaSizeRef.current = { width, height };
      setArenaSize({ width, height });

      setTiles((prev) => {
        if (prev.length === 0 || clearedCountRef.current === 0) {
          return generateShuffledTiles(
            width,
            height,
            contentModeRef.current,
            tileCount,
            gridLayout
          );
        }
        const maxX = Math.max(ARENA_PADDING, width - ARENA_PADDING - gridLayout.tileSize);
        const maxY = Math.max(ARENA_PADDING, height - ARENA_PADDING - gridLayout.tileSize);
        return prev.map((t) => ({
          ...t,
          x: Math.max(ARENA_PADDING, Math.min(maxX, t.x)),
          y: Math.max(ARENA_PADDING, Math.min(maxY, t.y)),
        }));
      });
    },
    [gridLayout, tileCount]
  );

  const handleTilePress = useCallback(
    (value: string) => {
      if (isCompleted || expectedValue === undefined) return;

      if (value === expectedValue) {
        const nextCount = clearedCount + 1;
        if (nextCount >= tileCount) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          setStatusMessage(
            contentMode === 'numbers'
              ? 'All numbers cleared! Your morning shield is ready to unlock.'
              : 'All letters cleared! Your morning shield is ready to unlock.'
          );
          markRiddleSolved();
          completeSolve();
        } else {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          setStatusMessage(null);
        }
        setWrongTileValue(null);
        setClearedValues((prev) => (prev.includes(value) ? prev : [...prev, value]));
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
        setWrongTileValue(value);
        if (contentMode === 'numbers') {
          setStatusMessage(
            direction === 'asc'
              ? 'Wrong number — keep tapping in ascending order.'
              : 'Wrong number — keep tapping in descending order.'
          );
        } else {
          setStatusMessage(
            direction === 'asc'
              ? 'Wrong letter — keep tapping in alphabetical order.'
              : 'Wrong letter — keep tapping in reverse alphabetical order.'
          );
        }

        if (wrongTimerRef.current) {
          clearTimeout(wrongTimerRef.current);
        }
        wrongTimerRef.current = setTimeout(() => {
          setWrongTileValue(null);
        }, 380);
      }
    },
    [
      clearedCount,
      completeSolve,
      contentMode,
      direction,
      expectedValue,
      isCompleted,
      markRiddleSolved,
      tileCount,
    ]
  );

  const handleSelectSize = useCallback(
    (nextTileCount: number) => {
      if (nextTileCount === tileCount) return;
      Haptics.selectionAsync().catch(() => {});
      if (wrongTimerRef.current) {
        clearTimeout(wrongTimerRef.current);
        wrongTimerRef.current = null;
      }
      setTileCount(nextTileCount);
      setClearedValues([]);
      setWrongTileValue(null);
      setStatusMessage(null);
      resetTimer();

      const nextLayout = getSequenceGridLayout(nextTileCount);
      const { width, height } = arenaSizeRef.current;
      if (width > 0 && height > 0) {
        setTiles(
          generateShuffledTiles(width, height, contentModeRef.current, nextTileCount, nextLayout)
        );
      }
    },
    [resetTimer, tileCount]
  );

  const handleSelectVariant = useCallback(
    (nextVariant: SequenceVariant) => {
      if (nextVariant === variant) return;
      Haptics.selectionAsync().catch(() => {});
      if (wrongTimerRef.current) {
        clearTimeout(wrongTimerRef.current);
        wrongTimerRef.current = null;
      }
      const nextParts = variantToParts(nextVariant);
      contentModeRef.current = nextParts.mode;
      setVariant(nextVariant);
      setClearedValues([]);
      setWrongTileValue(null);
      setStatusMessage(null);
      resetTimer();

      const { width, height } = arenaSizeRef.current;
      if (width > 0 && height > 0) {
        setTiles(generateShuffledTiles(width, height, nextParts.mode, tileCount, gridLayout));
      }
    },
    [gridLayout, resetTimer, tileCount, variant]
  );

  const handleReset = useCallback(() => {
    if (wrongTimerRef.current) {
      clearTimeout(wrongTimerRef.current);
      wrongTimerRef.current = null;
    }
    setClearedValues([]);
    setWrongTileValue(null);
    setStatusMessage(null);
    resetTimer();

    const { width, height } = arenaSizeRef.current;
    if (width > 0 && height > 0) {
      setTiles(
        generateShuffledTiles(width, height, contentModeRef.current, tileCount, gridLayout)
      );
    }
  }, [gridLayout, resetTimer, tileCount]);

  const defaultSubtitle =
    contentMode === 'numbers'
      ? direction === 'asc'
        ? `Tap the numbers from 1 to ${tileCount} in ascending order.`
        : `Tap the numbers from ${tileCount} down to 1 in descending order.`
      : direction === 'asc'
        ? `Tap the letters from A to ${lastLetter} in alphabetical order.`
        : `Tap the letters from ${lastLetter} back to A in reverse alphabetical order.`;

  const orderLabel =
    contentMode === 'numbers'
      ? direction === 'asc'
        ? `Ascending (1 → ${tileCount})`
        : `Descending (${tileCount} → 1)`
      : direction === 'asc'
        ? `Alphabetical (A → ${lastLetter})`
        : `Reverse (${lastLetter} → A)`;

  const hintOrderLabel =
    contentMode === 'numbers'
      ? direction === 'asc'
        ? 'Smallest to largest'
        : 'Largest to smallest'
      : direction === 'asc'
        ? 'A to Z order'
        : 'Z to A order';

  const completionBody =
    contentMode === 'numbers'
      ? `You cleared all ${tileCount} numbers in ${direction === 'asc' ? 'ascending' : 'descending'} order.`
      : `You cleared all ${tileCount} letters in ${direction === 'asc' ? 'alphabetical' : 'reverse alphabetical'} order.`;

  const progressColor = isCompleted ? theme.success : '#0D9488';

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        {/* Top Bar */}
        <View style={styles.topBar}>
          {isLockedMode && !isCompleted ? (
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
            CHALLENGE 4
          </ThemedText>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={contentMode === 'numbers' ? 'Shuffle numbers' : 'Shuffle letters'}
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

        {/* Header */}
        <View style={styles.header}>
          <ThemedText type="title">Sequence Tap</ThemedText>
          <ThemedText
            type="small"
            style={wrongTileValue !== null ? styles.errorText : undefined}
            themeColor={wrongTileValue !== null ? undefined : 'textSecondary'}>
            {statusMessage ?? defaultSubtitle}
          </ThemedText>
        </View>

        {/* Order & Progress Card */}
        <View
          style={[
            styles.progressCard,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}>
          {/* Size Selector */}
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel="Board size"
            style={[
              styles.modeSegmentedControl,
              { backgroundColor: theme.backgroundSelected },
            ]}>
            {SEQUENCE_SIZE_OPTIONS.map((option) => {
              const selected = tileCount === option.tileCount;
              return (
                <Pressable
                  key={option.id}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  accessibilityLabel={`${option.label} size, ${option.tileCount} tiles`}
                  onPress={() => handleSelectSize(option.tileCount)}
                  style={({ pressed }) => [
                    styles.modeSegmentButton,
                    selected && [
                      styles.modeSegmentButtonActive,
                      { backgroundColor: theme.card, borderColor: theme.border },
                    ],
                    pressed && !selected && styles.pressed,
                  ]}>
                  <ThemedText
                    type="smallBold"
                    themeColor={selected ? 'text' : 'textSecondary'}>
                    {option.label}
                  </ThemedText>
                  <ThemedText
                    type="small"
                    style={[
                      styles.modeSegmentBadge,
                      { color: selected ? '#0D9488' : theme.textSecondary },
                    ]}>
                    {option.tileCount}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>

          {/* Sequence Type Selector */}
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel="Sequence type"
            style={[
              styles.modeSegmentedControl,
              { backgroundColor: theme.backgroundSelected },
            ]}>
            {SEQUENCE_VARIANT_OPTIONS.map((option) => {
              const selected = variant === option.id;
              return (
                <Pressable
                  key={option.id}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  accessibilityLabel={`Sequence type ${option.label}`}
                  onPress={() => handleSelectVariant(option.id)}
                  style={({ pressed }) => [
                    styles.typeSegmentButton,
                    selected && [
                      styles.modeSegmentButtonActive,
                      { backgroundColor: theme.card, borderColor: theme.border },
                    ],
                    pressed && !selected && styles.pressed,
                  ]}>
                  <ThemedText
                    type="smallBold"
                    style={{ color: selected ? '#0D9488' : theme.textSecondary }}>
                    {option.shortLabel}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.progressLabelRow}>
            <View style={styles.orderTag}>
              <SymbolView
                name={{
                  ios: direction === 'asc' ? 'arrow.up.right' : 'arrow.down.right',
                }}
                size={13}
                tintColor={progressColor}
                fallback={
                  <ThemedText type="smallBold" style={{ color: progressColor }}>
                    {direction === 'asc' ? '↗' : '↘'}
                  </ThemedText>
                }
              />
              <ThemedText type="smallBold">{orderLabel}</ThemedText>
              <View style={[styles.difficultyPill, { backgroundColor: difficultyMeta.badgeBg }]}>
                <ThemedText
                  type="small"
                  style={[styles.difficultyPillText, { color: difficultyMeta.tint }]}>
                  {difficultyMeta.shortLabel}
                </ThemedText>
              </View>
            </View>
            <ThemedText type="smallBold" style={{ color: progressColor }}>
              {isCompleted ? 'Done!' : `${clearedCount} / ${tileCount}`}
            </ThemedText>
          </View>
          <View style={[styles.progressTrack, { backgroundColor: theme.backgroundSelected }]}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${(clearedCount / tileCount) * 100}%`,
                  backgroundColor: progressColor,
                },
              ]}
            />
          </View>
        </View>

        {/* 2D Shuffled Tile Arena */}
        <View
          onLayout={handleArenaLayout}
          style={[
            styles.arena,
            {
              backgroundColor: theme.backgroundSelected,
              borderColor: isCompleted ? theme.success : theme.border,
            },
          ]}>
          {arenaSize.width > 0 &&
            arenaSize.height > 0 &&
            tiles.map((tile) => {
              const clampedTile: SequenceTile = {
                ...tile,
                x: Math.max(
                  ARENA_PADDING,
                  Math.min(arenaSize.width - ARENA_PADDING - gridLayout.tileSize, tile.x)
                ),
                y: Math.max(
                  ARENA_PADDING,
                  Math.min(arenaSize.height - ARENA_PADDING - gridLayout.tileSize, tile.y)
                ),
              };
              return (
                <SequenceTileButton
                  key={`${contentMode}-${direction}-${tile.value}`}
                  tile={clampedTile}
                  tileSize={gridLayout.tileSize}
                  contentMode={contentMode}
                  isCleared={clearedValues.includes(tile.value)}
                  isWrongFlash={wrongTileValue === tile.value}
                  onPress={handleTilePress}
                />
              );
            })}

          {isCompleted && (
            <View style={styles.completeOverlay}>
              <View style={[styles.completeBadge, { backgroundColor: theme.successSoft }]}>
                <SymbolView
                  name={{ ios: 'checkmark.circle.fill' }}
                  size={36}
                  tintColor={theme.success}
                  fallback={<ThemedText style={{ fontSize: 32, lineHeight: 36 }}>✅</ThemedText>}
                />
              </View>
              <ThemedText type="subtitle">Sequence Complete!</ThemedText>
              <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
                {completionBody}
              </ThemedText>
              {solveResult && (
                <SolveTimeBadge
                  elapsedMs={solveResult.elapsedMs}
                  isNewBest={solveResult.isNewBest}
                  stats={solveStats}
                  variantLabel={solveResult.variantLabel}
                />
              )}
            </View>
          )}
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          {isCompleted ? (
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
              <View style={styles.hintItem}>
                <SymbolView
                  name={{ ios: 'hand.tap.fill' }}
                  size={15}
                  tintColor="#0D9488"
                  fallback={<ThemedText>👆</ThemedText>}
                />
                <ThemedText type="smallBold">{hintOrderLabel}</ThemedText>
              </View>
              <View style={[styles.hintDivider, { backgroundColor: theme.border }]} />
              <View style={styles.hintItem}>
                <SymbolView
                  name={{ ios: 'sparkles' }}
                  size={15}
                  tintColor={theme.accent}
                  fallback={<ThemedText>✨</ThemedText>}
                />
                <ThemedText type="smallBold">Clear all {tileCount}</ThemedText>
              </View>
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
    minHeight: 80,
  },
  errorText: {
    color: '#EF4444',
  },
  progressCard: {
    paddingHorizontal: Spacing.three,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  modeSegmentedControl: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: 11,
    gap: 4,
  },
  modeSegmentButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'transparent',
  },
  modeSegmentButtonActive: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
  },
  typeSegmentButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 6,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'transparent',
  },
  modeSegmentBadge: {
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.4,
  },
  progressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  orderTag: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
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
  arena: {
    flex: 1,
    borderRadius: 24,
    borderWidth: 1.5,
    position: 'relative',
    overflow: 'hidden',
  },
  tileWrapper: {
    position: 'absolute',
  },
  tileButton: {
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  tilePressed: {
    transform: [{ scale: 0.94 }],
  },
  tileNumberText: {
    fontVariant: ['tabular-nums'],
  },
  tileWrongText: {
    color: '#EF4444',
  },
  completeOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
    gap: Spacing.two,
  },
  completeBadge: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerText: {
    textAlign: 'center',
    maxWidth: 250,
  },
  footer: {
    paddingTop: 2,
  },
  hintBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    paddingVertical: 12,
    paddingHorizontal: Spacing.three,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
  },
  hintItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  hintDivider: {
    width: StyleSheet.hairlineWidth,
    height: 18,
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
