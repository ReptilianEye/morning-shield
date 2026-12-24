import { useCallback, useEffect, useRef, useState } from 'react';

import { DifficultyLevel } from '@/constants/difficulty';
import { getSolveTimeStats, RiddleId, useMorningStore } from '@/store/useMorningStore';

export interface SolveResult {
  elapsedMs: number;
  isNewBest: boolean;
  difficulty: DifficultyLevel;
}

/**
 * Tracks elapsed solve time for a single riddle attempt using refs so render stays pure.
 */
export function useSolveTimer(riddleId: RiddleId, difficultyOverride?: DifficultyLevel) {
  const recordSolveTime = useMorningStore((state) => state.recordSolveTime);
  const startedAtRef = useRef<number | null>(null);
  const recordedRef = useRef(false);
  const [solveResult, setSolveResult] = useState<SolveResult | null>(null);

  useEffect(() => {
    startedAtRef.current = Date.now();
  }, []);

  const resetTimer = useCallback(() => {
    startedAtRef.current = Date.now();
    recordedRef.current = false;
    setSolveResult(null);
  }, []);

  const completeSolve = useCallback(() => {
    if (recordedRef.current) return;
    recordedRef.current = true;

    const startedAt = startedAtRef.current;
    if (startedAt === null) return;

    const elapsedMs = Math.max(1, Math.round(Date.now() - startedAt));
    const storeState = useMorningStore.getState();
    const activeDifficulty = difficultyOverride ?? storeState.difficulty;
    const priorStats = getSolveTimeStats(storeState.solveTimes, riddleId, undefined, activeDifficulty);
    const isNewBest = priorStats.bestMs === null || elapsedMs < priorStats.bestMs;

    recordSolveTime(riddleId, elapsedMs, activeDifficulty);
    setSolveResult({ elapsedMs, isNewBest, difficulty: activeDifficulty });
  }, [difficultyOverride, recordSolveTime, riddleId]);

  return {
    solveResult,
    completeSolve,
    resetTimer,
  };
}
