import RiddleTemplate from "@/components/riddle-template";
import { ThemedText } from "@/components/themed-text";
import { useBlowDetector } from "@/hooks/use-blow-detector";
import { useTheme } from '@/hooks/use-theme';
import { getLocalDateKey, isWithinWakeWindow, useMorningStore } from "@/store/useMorningStore";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";

const riddleHeaderData = {
  topBarHeader: 'CHALLENGE 5',
  title: 'Blow up a balloon!',
  subtitle: 'Take a deep breath do blow up a balloon and keep it inflated. Make sure not to pop it up.'
}

const PASS_LEVEL = 0.7;
const COUNTDOWN_SECONDS = 5;
const balloonOpt = {DEADZONE: 0.08, K_IN: 0.65, K_OUT: 0.10, C_MIN: 0.04}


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
  const [gameFinished, setGameFinished] = useState(false);
  const { level: micLevel, error, startListening, stopListening } = useBlowDetector();

  const levelRef = useRef(micLevel);
  const volumeRef = useRef(0);
  const [volume, setVolume] = useState(0);
  const [radius, setRadius] = useState(0);
  const [status, setStatus] = useState<string | null>("123");
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [remaining, setRemaining] = useState<number | null>(null);
  const endTimeRef = useRef<number>(0);

  const poppedRef = useRef(false);
  const [popped, setPopped] = useState(false);

  const markRiddleSolved = useMorningStore((state) => state.markRiddleSolved);
  const shieldEnabled = useMorningStore((state) => state.shieldEnabled);
  const wakeWindow = useMorningStore((state) => state.wakeWindow);
  const lastSolvedDate = useMorningStore((state) => state.lastSolvedDate);
  const isLockedMode = shieldEnabled && isWithinWakeWindow(wakeWindow) && lastSolvedDate !== getLocalDateKey();

  useEffect(() => {
    levelRef.current = micLevel;
  }, [micLevel]);

  useEffect(() => {
    void startListening();
    return () => {
      void stopListening();
    };
  }, [startListening, stopListening]);

  useEffect(() => {
    if (!popped) return;
    setGameFinished(true);
    setStatus("Balon pękł! Spróbuj jeszcze raz.");
  }, [popped]);

  // Pętla animacji — tylko aktualizuje refy i stan volume/radius
  useEffect(() => {
    let frameId: number;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;

      const next = stepBalloon(volumeRef.current, levelRef.current, dt);
      volumeRef.current = next.volume;

      setVolume(next.volume);
      setRadius(next.radius);

      if (next.popped && !poppedRef.current) {
        poppedRef.current = true;
        setPopped(true);
        return;
      }

      frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, []);

  // Start/stop odliczania na podstawie progu
  useEffect(() => {
    const aboveThreshold = volume >= PASS_LEVEL;

    if (aboveThreshold && remaining === null) {
      endTimeRef.current = Date.now() + COUNTDOWN_SECONDS * 1000;
      setRemaining(COUNTDOWN_SECONDS * 1000);
    } else if (!aboveThreshold && remaining !== null) {
      if (intervalRef.current !== null) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      endTimeRef.current = 0;
      setRemaining(null);
      setStatus("123");
    }
  }, [volume, remaining]);

  // Interwał odświeżający pozostały czas
  useEffect(() => {
    if (remaining === null) return;

    const tick = () => {
      const left = Math.max(0, endTimeRef.current - Date.now());
      setRemaining(left);

      if (left <= 0) {
        if (intervalRef.current !== null) {
          clearInterval(intervalRef.current);
          intervalRef.current = null;
        }
        setStatus("Udało się! Balon jest gotowy.");
        setGameFinished(true);
        markRiddleSolved();
      } else {
        setStatus(`Pozostało Ci jeszcze: ${(left / 1000).toFixed(1)} sekund.`);
      }
    };

    tick();
    intervalRef.current = setInterval(tick, 100);

    return () => {
      if (intervalRef.current !== null) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [remaining === null, markRiddleSolved]);

  function handleReset() {
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    endTimeRef.current = 0;
    volumeRef.current = 0;
    setVolume(0);
    setRadius(0);
    setRemaining(null);
    setStatus("123");
    setGameFinished(false);
  }

  return (
    <RiddleTemplate isLockedMode={isLockedMode} gameFinished={gameFinished} handleReset={handleReset} headerData={riddleHeaderData}>
      <View style={{display: "flex", flex: 1, justifyContent: "center", alignItems: "center", width: "100%", gap: 8}}>
        {error ? <ThemedText>{error}</ThemedText> : null}
        <View style={{flexDirection: "row", gap: 32}}>
          <View style={{borderWidth: 2, borderColor: theme.text, width: 100, height: 300, justifyContent: "flex-end", borderRadius: 16, overflow: "hidden"}}>
            <View style={{backgroundImage: 'linear-gradient(0deg, #00c889, #80d93c, #FFEB3B, #FF9800, #F44336, #7c241d)', width: "100%", height: "100%"}}>
              <View style={{backgroundColor: theme.card, width: "100%", height: `${(1 - micLevel) * 100}%`}}/>
            </View>
          </View>
          <View style={{borderWidth: 2, borderColor: theme.text, width: 100, height: 300, justifyContent: "flex-end", position: "relative", borderRadius: 16, overflow: "hidden"}}>
            <View style={{backgroundImage: 'linear-gradient(0deg, #00C853, #FFEB3B, #FF9800, #F44336)', width: "100%", height: "100%"}}>
              <View style={{backgroundColor: theme.card, width: "100%", height: `${(1 - volume) * 100}%`}}/>
            </View>
            <View style={{position: "absolute", backgroundColor: "#ff000040", width: "100%", height: `${(1 - PASS_LEVEL) * 100}%`, top: 0, borderBottomColor: "red", borderBottomWidth: 2}}/>
          </View>
        </View>
      </View>
      {status !== null &&
        <View style={{backgroundColor: "lightgreen", margin: 12, padding: 6, borderRadius: 12}}>
          <ThemedText style={{textAlign: "center"}}>
            {status}
          </ThemedText>
        </View>
      }
    </RiddleTemplate>
  )
}
