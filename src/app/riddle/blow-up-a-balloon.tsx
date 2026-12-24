import RiddleTemplate from "@/components/riddle-template";
import { SolveTimeBadge } from "@/components/SolveTimeBadge";
import ThemedPressable from "@/components/themed-pressable";
import { ThemedText } from "@/components/themed-text";
import Balloon from "@/components/ui/Balloon";
import { DIFFICULTY_META, resolveDifficultyParams } from "@/constants/difficulty";
import { Spacing } from "@/constants/theme";
import { useBlowDetector } from "@/hooks/use-blow-detector";
import { useTheme } from '@/hooks/use-theme';
import { useSolveTimer } from "@/hooks/useSolveTimer";
import { getLocalDateKey, getSolveTimeStats, isWithinWakeWindow, useMorningStore } from "@/store/useMorningStore";
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, Vibration, View, useWindowDimensions } from "react-native";
import Animated, { Easing, FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

const riddleHeaderData = {
  topBarHeader: 'CHALLENGE 5',
  title: 'Blow up a balloon!',
  subtitle: 'Take a deep breath do blow up a balloon and keep it inflated. Make sure not to pop it up.'
}

type STATES = 'ready' | 'popped' | 'success' | 'holding';

const stateToStatus: Record<STATES, string> = {
  'ready': "Blow up a balloon above the threshold",
  'popped': "Balloon popped! Try again.",
  'success': "You made it! Balloon is inflated.",
  'holding': ""
};

const balloonOpt = { K_IN: 0.65, K_OUT: 0.10, C_MIN: 0.04 }


function stepBalloon(
  currentVolume: number,
  blowForce: number,
  dt: number,
): { volume: number; radius: number, popped: boolean } {
  const elasticityFactor = 0.3 + 2 * currentVolume * (1.4 - currentVolume);
  const inflate = balloonOpt.K_IN * Math.pow(blowForce, 1.2) * elasticityFactor;
  const deflate = currentVolume > 0 ? balloonOpt.K_OUT * currentVolume + balloonOpt.C_MIN : 0;
  const nextVolume = currentVolume + (inflate - deflate) * dt;
  const nextVolumeConstrained = Math.max(0, Math.min(1, nextVolume));
  const radius = nextVolumeConstrained * (2 - nextVolumeConstrained)
  return { volume: nextVolumeConstrained, radius, popped: nextVolume > 1 };
}

function triggerExplosionVibration() {
  if (Platform.OS === 'android') {
    Vibration.vibrate([0, 120, 40, 220]);
  } else {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setTimeout(() => { void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error); }, 80);
  }
}

export default function BlowUpABalloonRiddleScreen() {
  const theme = useTheme();
  const { height: windowHeight } = useWindowDimensions();
  const reducedMotion = useReducedMotion();

  const markRiddleSolved = useMorningStore((state) => state.markRiddleSolved);
  const shieldEnabled = useMorningStore((state) => state.shieldEnabled);
  const wakeWindow = useMorningStore((state) => state.wakeWindow);
  const lastSolvedDate = useMorningStore((state) => state.lastSolvedDate);
  const solveTimes = useMorningStore((state) => state.solveTimes);
  const difficulty = useMorningStore((state) => state.difficulty);
  const developerOverrides = useMorningStore((state) => state.developerOverrides);
  const balloonConfig = useMemo(
    () => resolveDifficultyParams(difficulty, developerOverrides).blowUpABalloon,
    [difficulty, developerOverrides]
  );
  const difficultyMeta = DIFFICULTY_META[difficulty];
  const isLockedMode = shieldEnabled && isWithinWakeWindow(wakeWindow) && lastSolvedDate !== getLocalDateKey();
  const { solveResult, completeSolve, resetTimer } = useSolveTimer('blow-up-a-balloon', difficulty);
  const solveStats = useMemo(
    () => getSolveTimeStats(solveTimes, 'blow-up-a-balloon', undefined, difficulty),
    [solveTimes, difficulty]
  );

  const { levelRef: micLevel, error, startListening, stopListening } = useBlowDetector();

  const endTimeRef = useRef<number | null>(null);
  const [state, setState] = useState<STATES>('ready');
  const [timeLeftMs, setTimeLeftMs] = useState(0);
  const [gameFinished, setGameFinished] = useState(false);
  const [popped, setPopped] = useState(false);
  const [radius, setRadius] = useState(0);
  const volumeRef = useRef(0);
  const [volume, setVolume] = useState(0);
  const balloonY = useSharedValue(0);
  const balloonFlightStyle = useAnimatedStyle(() => ({ transform: [{ translateY: balloonY.get() }] }));

  const setBalloonStats = useCallback(({ volume, radius }: { volume: number, radius: number }) => {
    volumeRef.current = volume;
    setVolume(volume);
    setRadius(radius);
  }, []);

  const clearCountdown = useCallback(() => {
    endTimeRef.current = null;
  }, []);

  const finishGame = useCallback((newState: STATES, solved = false) => {
    if (gameFinished) return;
    setGameFinished(true);
    clearCountdown();
    void stopListening();
    setState(newState);
    if (solved) {
      markRiddleSolved();
      completeSolve();
    }
  }, [clearCountdown, completeSolve, gameFinished, markRiddleSolved, stopListening]);

  const startGame = useCallback(() => {
    setPopped(false);
    setTimeLeftMs(0);
    balloonY.set(0);
    setGameFinished(false);
    clearCountdown();
    setBalloonStats({ volume: 0, radius: 0 });
    setState('ready');
    void startListening();
    resetTimer();
  }, [balloonY, clearCountdown, resetTimer, setBalloonStats, startListening]);

  useEffect(() => {
    void startListening();
    return () => {
      void stopListening();
    };
  }, [startListening, stopListening]);

  // For visual effect of inflating a balloon
  useEffect(() => {
    if (gameFinished) return;
    let lastTime = performance.now();

    const intervalId = setInterval(() => {
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;
      const next = stepBalloon(volumeRef.current, micLevel.current, dt);
      setBalloonStats(next);
      if (next.popped) {
        setPopped(true);
        clearInterval(intervalId);
      }
    }, 15);
    return () => clearInterval(intervalId);
  }, [gameFinished, micLevel, setBalloonStats]);


  const aboveThreshold = volume >= balloonConfig.passLevel;
  const visibleState = state === 'holding' && !aboveThreshold && !gameFinished ? 'ready' : state;

  // For counting time updating status
  useEffect(() => {
    if (gameFinished || !aboveThreshold) {
      endTimeRef.current = null;
      return;
    }
    const endTime = Date.now() + balloonConfig.holdSeconds * 1000;
    endTimeRef.current = endTime;

    const tick = () => {
      const left = Math.max(0, endTime - Date.now());
      if (left <= 0) {
        finishGame('success', true);
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      }
      else if (popped) {
        finishGame('popped');
        triggerExplosionVibration();
      }
      else {
        setState('holding');
        setTimeLeftMs(left);
      }
    };

    tick();
    const intervalId = setInterval(tick, 100);
    return () => clearInterval(intervalId);
  }, [aboveThreshold, balloonConfig.holdSeconds, gameFinished, finishGame, popped]);

  useEffect(() => {
    if (!gameFinished || state !== 'success' || reducedMotion) return;
    const config = { duration: 15000, easing: Easing.bezier(0.23, 1, 0.32, 1) };
    balloonY.set(withTiming(-windowHeight, config));
  }, [balloonY, gameFinished, reducedMotion, state, windowHeight]);

  return (
    <RiddleTemplate isLockedMode={isLockedMode} gameFinished={gameFinished} handleReset={startGame} headerData={riddleHeaderData}
      footer={
        <View>
          {gameFinished ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.back()}
              style={({ pressed }) => [styles.finishButton, pressed && styles.pressed, { backgroundColor: theme.success }]}>
              <ThemedText type="smallBold" style={styles.finishButtonText}>Start Your Day</ThemedText>
              <SymbolView
                name={{ ios: 'arrow.right' }}
                size={15}
                tintColor="#FFFFFF"
                fallback={<ThemedText style={styles.finishButtonText}>→</ThemedText>}
              />
            </Pressable>
          ) : (
            <View
              style={[styles.hintBar, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <View style={styles.hintItem}>
                <SymbolView
                  name={{}}
                  size={16}
                  tintColor={theme.accent}
                  fallback={<ThemedText>🎤</ThemedText>}
                />
                <ThemedText type="smallBold">Use your mic</ThemedText>
              </View>
              <View style={[styles.hintDivider, { backgroundColor: theme.border }]} />
              <View style={styles.hintItem}>
                <SymbolView
                  name={{ ios: 'hand.tap.fill' }}
                  size={16}
                  tintColor="#F59E0B"
                  fallback={<ThemedText>🎯</ThemedText>}
                />
                <ThemedText type="smallBold">Keep above the bar</ThemedText>
              </View>
            </View>
          )}
        </View>
      }
    >
      <View style={{ display: "flex", flex: 1, justifyContent: "center", alignItems: "center" }}>
        <View style={{ position: "absolute", top: 0, zIndex: 2, width: "100%", padding: 8 }}>
          {error ? <ThemedText>{error}</ThemedText> : null}
          {solveResult &&
            <SolveTimeBadge
              elapsedMs={solveResult.elapsedMs}
              isNewBest={solveResult.isNewBest}
              stats={solveStats}
              variantLabel={solveResult.variantLabel}
              darkSurface
            />
          }
          {!solveResult && (
            <ThemedText type="smallBold" style={{ textAlign: 'center', color: difficultyMeta.tint }}>
              {`${difficultyMeta.label} · Hold ${balloonConfig.holdSeconds}s above ${Math.round(balloonConfig.passLevel * 100)}%`}
            </ThemedText>
          )}
        </View>
        <View style={{ position: "absolute", left: 8, zIndex: 2, display: "flex", gap: 16, alignItems: "center" }}>
          <View style={{ borderWidth: 2, borderColor: theme.textSecondary, width: 50, height: 300, justifyContent: "flex-end", borderRadius: 16, overflow: "hidden" }}>
            <View style={{ backgroundImage: 'linear-gradient(0deg, #00c889, #80d93c, #FFEB3B, #FF9800, #F44336, #7c241d)', width: "100%", height: "100%" }}>
              <View style={{ backgroundColor: theme.card, width: "100%", height: `${(1 - micLevel.current) * 100}%` }} />
            </View>
          </View>
          <SymbolView
            name={{ ios: "microphone.and.signal.meter", android: "mic", web: "mic" }}
            size={40}
            tintColor={theme.textSecondary}
          />
        </View>
        <View style={{ position: "absolute", right: 8, zIndex: 2, display: "flex", gap: 16, alignItems: "center" }}>
          <View style={{ borderWidth: 2, borderColor: theme.textSecondary, width: 50, height: 300, justifyContent: "flex-end", position: "relative", borderRadius: 16, overflow: "hidden" }}>
            <View style={{ backgroundImage: 'linear-gradient(0deg, #00C853, #FFEB3B, #FF9800, #F44336)', width: "100%", height: "100%" }}>
              <View style={{ backgroundColor: theme.card, width: "100%", height: `${(1 - volume) * 100}%` }} />
            </View>
            <View style={{ position: "absolute", backgroundColor: theme.primary + "40", width: "100%", height: `${(1 - balloonConfig.passLevel) * 100}%`, top: 0, borderBottomColor: theme.primary, borderBottomWidth: 2 }} />
          </View>
          <SymbolView
            name={{ ios: "gauge.medium", android: "speed", web: "speed" }}
            size={40}
            tintColor={theme.textSecondary}
          />
        </View>
        <View style={{ position: "absolute", bottom: 32, zIndex: 2, width: "100%", paddingHorizontal: 16 }}>
          <ThemedText type="title" style={{ textAlign: "center" }}>
            {visibleState !== 'holding' ? stateToStatus[visibleState] :
              <>Keep for: <Text style={{ fontSize: 48, color: theme.primary }}>{(timeLeftMs / 1000).toFixed(1)}</Text> seconds more.</>
            }
          </ThemedText>
        </View>
        <Animated.View style={[{ zIndex: 1 }, balloonFlightStyle]}>
          <Balloon progress={radius} bursted={popped} />
        </Animated.View>
        {popped &&
          <Animated.View entering={FadeIn.delay(500).duration(1000)}
            style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%, -50%)", zIndex: 1 }}>
            <ThemedPressable
              accessibilityRole="button"
              accessibilityLabel="Get another balloon"
              onPress={startGame} style={{}}>
              <SymbolView
                name={{ ios: 'arrow.counterclockwise' }}
                size={80}
                tintColor={theme.text}
                fallback={<Text style={{ fontSize: 80, color: theme.text, lineHeight: 70, marginBottom: 16 }}>↻</Text>}
              />
              <ThemedText type="default">Try again!</ThemedText>
            </ThemedPressable>
          </Animated.View>
        }
      </View>
    </RiddleTemplate>
  )
}


const styles = StyleSheet.create({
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
    gap: 8,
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