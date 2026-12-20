import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';

const recordingOptions = {
  ...RecordingPresets.LOW_QUALITY,
  isMeteringEnabled: true,
};

const MIN_DB = -40;
const MAX_DB = -15;
const GLITCH_HOLD_MS = 250;

export function useBlowDetector() {
  const recorder = useAudioRecorder(recordingOptions);
  const recorderState = useAudioRecorderState(recorder, 100);
  const [error, setError] = useState<string | null>(null);
  const levelRef = useRef(0);

  const lastValidRef = useRef({ value: 0, time: 0 });
  const isRecordingRef = useRef(false);

  const startListening = useCallback(async () => {
    setError(null);
    if (isRecordingRef.current) return;
    try {
      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!permission.granted) {
        setError('Brak dostępu do mikrofonu.');
        return;
      }
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await recorder.prepareToRecordAsync();
      recorder.record();
      isRecordingRef.current = true;
    } catch (cause) {
      isRecordingRef.current = false;
      setError(cause instanceof Error ? cause.message : 'Nie udało się uruchomić mikrofonu.');
    }
  }, [recorder]);

  const stopListening = useCallback(async () => {
    if (!isRecordingRef.current) return;
    isRecordingRef.current = false;
    try {
      await recorder.stop();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Nie udało się zatrzymać mikrofonu.');
    }
  }, [recorder]);

  useEffect(() => {
    if (!recorderState.isRecording) {
      lastValidRef.current = { value: 0, time: 0 };
      levelRef.current = 0;
      return;
    }
    const db = recorderState.metering;
    const raw = typeof db === 'number' && Number.isFinite(db)
      ? Math.max(0, Math.min(1, (db - MIN_DB) / (MAX_DB - MIN_DB)))
      : 0;

    const now = Date.now();

    if (raw > 0) {
      lastValidRef.current = { value: raw, time: now };
      levelRef.current = raw;
    } else if (now - lastValidRef.current.time > GLITCH_HOLD_MS) {
      // Prawdziwa cisza (zero trwa dłużej niż 250 ms)
      lastValidRef.current.value = 0;
      levelRef.current = 0;
    }
    // W przeciwnym razie: to był pojedynczy glitch "0" — trzymamy poprzedni level
  }, [recorderState.isRecording, recorderState.metering]);

  return {
    levelRef,
    isListening: recorderState.isRecording,
    error,
    startListening,
    stopListening,
  };
}
