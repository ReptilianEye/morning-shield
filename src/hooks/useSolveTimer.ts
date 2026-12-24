import { useCallback, useEffect, useRef, useState } from 'react';

import { DIFFICULTY_META, DifficultyLevel } from '@/constants/difficulty';
import { getSolveTimeStats, RiddleId, useMorningStore } from '@/store/useMorningStore';

export interface SolveResult {
  elapsedMs: number;
  isNewBest: boolean;
  scoreKey: string;
  variantLabel: string;
}

/**
 * Tracks elapsed solve time for a single riddle attempt using refs so render stays pure.
 */
export function useSolveTimer(
  riddleId: RiddleId,
  scoreKeyOverride?: string,
  variantLabelOverride?: string
) {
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
    const activeKey = scoreKeyOverride ?? storeState.difficulty;
    const activeLabel =
      variantLabelOverride ??
      (activeKey in DIFFICULTY_META ? DIFFICULTY_META[activeKey as DifficultyLevel].shortLabel : activeKey);
    const priorStats = getSolveTimeStats(storeState.solveTimes, riddleId, undefined, activeKey);
    const isNewBest = priorStats.bestMs === null || elapsedMs < priorStats.bestMs;

    recordSolveTime(riddleId, elapsedMs, activeKey);
    setSolveResult({ elapsedMs, isNewBest, scoreKey: activeKey, variantLabel: activeLabel });
  }, [recordSolveTime, riddleId, scoreKeyOverride, variantLabelOverride]);

  return {
    solveResult,
    completeSolve,
    resetTimer,
  };
}
