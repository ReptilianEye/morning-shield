import RiddleTemplate from "@/components/riddle-template";
import { ThemedText } from "@/components/themed-text";
import Balloon from "@/components/ui/Balloon";
import { useBlowDetector } from "@/hooks/use-blow-detector";
import { useTheme } from '@/hooks/use-theme';
import { getLocalDateKey, isWithinWakeWindow, useMorningStore } from "@/store/useMorningStore";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useRef, useState } from "react";
import { View } from "react-native";

const riddleHeaderData = {
  topBarHeader: 'CHALLENGE 5',
  title: 'Blow up a balloon!',
  subtitle: 'Take a deep breath do blow up a balloon and keep it inflated. Make sure not to pop it up.'
}

const READY_STATUS = "Blow up a balloon above the threshold";
const POPPED_STATUS = "Balloon popped! Try again.";
const SUCCESS_STATUS = "You made it! Balloon is inflated.";

const PASS_LEVEL = 0.7;
const COUNTDOWN_SECONDS = 5;
const balloonOpt = { DEADZONE: 0.08, K_IN: 0.65, K_OUT: 0.10, C_MIN: 0.04 }


function stepBalloon(
  currentVolume: number,
  blowForce: number,
  dt: number,
): { volume: number; radius: number, popped: boolean } {
  const cleanForce = blowForce <= balloonOpt.DEADZONE ? 0 : (blowForce - balloonOpt.DEADZONE) / (1 - balloonOpt.DEADZONE);
  const elasticityFactor = 0.3 + 2 * currentVolume * (1 - currentVolume);
  const inflate = balloonOpt.K_IN * Math.pow(cleanForce, 1.2) * elasticityFactor;
  const deflate = currentVolume > 0 ? balloonOpt.K_OUT * currentVolume + balloonOpt.C_MIN : 0;
  const nextVolume = currentVolume + (inflate - deflate) * dt;
  const nextVolumeConstrained = Math.max(0, Math.min(1, nextVolume));
  const radius = Math.cbrt(nextVolumeConstrained);
  return { volume: nextVolumeConstrained, radius, popped: nextVolume > 1 };
}

export default function BlowUpABalloonRiddleScreen() {
  const theme = useTheme();

  const markRiddleSolved = useMorningStore((state) => state.markRiddleSolved);
  const shieldEnabled = useMorningStore((state) => state.shieldEnabled);
  const wakeWindow = useMorningStore((state) => state.wakeWindow);
  const lastSolvedDate = useMorningStore((state) => state.lastSolvedDate);
  const isLockedMode = shieldEnabled && isWithinWakeWindow(wakeWindow) && lastSolvedDate !== getLocalDateKey();

  const { levelRef: micLevel, error, startListening, stopListening } = useBlowDetector();

  const endTimeRef = useRef<number | null>(null);
  const [status, setStatus] = useState(READY_STATUS);
  const [gameFinished, setGameFinished] = useState(false);
  const poppedRef = useRef(false);
  const [radius, setRadius] = useState(0);
  const volumeRef = useRef(0);

  const setBalloonStats = useCallback(({ volume, radius }: { volume: number, radius: number }) => {
    volumeRef.current = volume;
    setRadius(radius);
  }, []);

  const clearCountdown = useCallback(() => {
    endTimeRef.current = null;
    setGameFinished(false);
  }, []);

  const finishGame = useCallback((message: string, solved = false) => {
    if (gameFinished) return;
    setGameFinished(true);
    clearCountdown();
    void stopListening();
    setStatus(message);
    setGameFinished(true);
    if (solved) markRiddleSolved();
  }, [clearCountdown, markRiddleSolved, stopListening]);

  const startGame = useCallback(() => {
    poppedRef.current = false;
    setGameFinished(false);
    clearCountdown();
    setBalloonStats({ volume: 0, radius: 0 });
    setStatus(READY_STATUS);
    setGameFinished(false);

    void startListening();
  }, [clearCountdown, startListening]);

  useEffect(() => {
    startGame();
    return () => {
      setGameFinished(true);
      void stopListening();
    };
  }, [startGame, stopListening]);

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
        poppedRef.current = true;
        clearInterval(intervalId);
      }
    }, 15);
    return () => clearInterval(intervalId);
  }, [gameFinished, finishGame]);


  const aboveThreshold = radius >= PASS_LEVEL;

  // For counting time updating status
  useEffect(() => {
    if (gameFinished || !aboveThreshold) {
      endTimeRef.current = null;
      if (!gameFinished) setStatus(READY_STATUS);
      return;
    }
    const endTime = Date.now() + COUNTDOWN_SECONDS * 1000;
    endTimeRef.current = endTime;

    const tick = () => {
      const left = Math.max(0, endTime - Date.now());
      if (left <= 0) finishGame(SUCCESS_STATUS, true);
      else if (poppedRef.current) finishGame(POPPED_STATUS);
      else setStatus(`Keep for: ${(left / 1000).toFixed(1)} seconds more.`);
      console.log("Aktualizacja!");
    };

    tick();
    const intervalId = setInterval(tick, 100);
    return () => clearInterval(intervalId);
  }, [aboveThreshold, gameFinished, finishGame]);

  return (
    <RiddleTemplate isLockedMode={isLockedMode} gameFinished={gameFinished} handleReset={startGame} headerData={riddleHeaderData}>
      <View style={{ display: "flex", flex: 1, justifyContent: "center", alignItems: "center" }}>
        <View style={{ position: "absolute", top: 0, zIndex: 1, width: "100%", padding: 8 }}>
          {error ? <ThemedText>{error}</ThemedText> : null}
        </View>
        <View style={{ position: "absolute", left: 4, zIndex: 1, display: "flex", gap: 16, alignItems: "center" }}>
          <View style={{ borderWidth: 2, borderColor: theme.text, width: 50, height: 300, justifyContent: "flex-end", borderRadius: 16, overflow: "hidden" }}>
            <View style={{ backgroundImage: 'linear-gradient(0deg, #00c889, #80d93c, #FFEB3B, #FF9800, #F44336, #7c241d)', width: "100%", height: "100%" }}>
              <View style={{ backgroundColor: theme.card, width: "100%", height: `${(1 - micLevel.current) * 100}%` }} />
            </View>
          </View>
          <SymbolView
            name={{ ios: "microphone.and.signal.meter", android: "mic", web: "mic" }}
            size={48}
            tintColor={theme.text}
          />
        </View>
        <View style={{ position: "absolute", right: 4, zIndex: 1, display: "flex", gap: 16, alignItems: "center" }}>
          <View style={{ borderWidth: 2, borderColor: theme.text, width: 50, height: 300, justifyContent: "flex-end", position: "relative", borderRadius: 16, overflow: "hidden" }}>
            <View style={{ backgroundImage: 'linear-gradient(0deg, #00C853, #FFEB3B, #FF9800, #F44336)', width: "100%", height: "100%" }}>
              <View style={{ backgroundColor: theme.card, width: "100%", height: `${(1 - radius) * 100}%` }} />
            </View>
            <View style={{ position: "absolute", backgroundColor: "#ff000040", width: "100%", height: `${(1 - PASS_LEVEL) * 100}%`, top: 0, borderBottomColor: "red", borderBottomWidth: 2 }} />
          </View>
          <SymbolView
            name={{ ios: "gauge.medium", android: "speed", web: "speed" }}
            size={48}
            tintColor={theme.text}
          />
        </View>
        {status !== null &&
          <View style={{ position: "absolute", bottom: 16, zIndex: 1, width: "100%", paddingHorizontal: 16 }}>
            <ThemedText type="title" style={{ textAlign: "center" }}>
              {status}
            </ThemedText>
          </View>
        }
        <Balloon progress={radius} bursted={poppedRef.current} />
      </View>
    </RiddleTemplate>
  )
}
