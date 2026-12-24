import { createMMKV } from 'react-native-mmkv';
import { create } from 'zustand';
import { createJSONStorage, persist, StateStorage } from 'zustand/middleware';

import {
  DEFAULT_DIFFICULTY,
  DeveloperDifficultyOverrides,
  DifficultyLevel,
} from '@/constants/difficulty';

export type { DeveloperDifficultyOverrides, DifficultyLevel };

export type RiddleId = 'ice-cat' | 'gyro-maze' | 'color-match' | 'sequence-tap' | 'blow-up-a-balloon';
export type RiddleChoice = RiddleId | 'random';

export type DifficultySolveTimes = Partial<Record<DifficultyLevel, number>>;
export type RiddleSolveRecord = number | DifficultySolveTimes;
export type DailySolveTimes = Record<string, Partial<Record<RiddleId, RiddleSolveRecord>>>;

export interface SolveTimeStats {
  todayMs: number | null;
  bestMs: number | null;
  previousMs: number | null;
}

export interface SolveHistoryEntry {
  dateKey: string;
  durationMs: number;
}

export interface RiddleHistorySummary {
  totalDays: number;
  bestMs: number | null;
  bestDateKey: string | null;
  averageMs: number | null;
  latestMs: number | null;
  latestDateKey: string | null;
  entries: SolveHistoryEntry[];
}

export interface CalendarDayCell {
  dateKey: string;
  dayNumber: number;
  inCurrentMonth: boolean;
}

export interface MonthSolveStats {
  solvedCount: number;
  monthBestMs: number | null;
  monthAverageMs: number | null;
}

export interface WakeWindow {
  startHour: number;
  startMinute: number;
  endHour: number;
  endMinute: number;
}

export interface GuardedAppOption {
  id: string;
  label: string;
  androidPackage: string;
}

export const GUARDED_APP_OPTIONS: GuardedAppOption[] = [
  { id: 'instagram', label: 'Instagram', androidPackage: 'com.instagram.android' },
  { id: 'tiktok', label: 'TikTok', androidPackage: 'com.zhiliaoapp.musically' },
  { id: 'youtube', label: 'YouTube', androidPackage: 'com.google.android.youtube' },
  { id: 'x', label: 'X', androidPackage: 'com.twitter.android' },
  { id: 'reddit', label: 'Reddit', androidPackage: 'com.reddit.frontpage' },
  { id: 'snapchat', label: 'Snapchat', androidPackage: 'com.snapchat.android' },
];

export const DEFAULT_WAKE_WINDOW: WakeWindow = {
  startHour: 6,
  startMinute: 30,
  endHour: 8,
  endMinute: 30,
};

const memoryFallback = new Map<string, string>();

function createSafeStorage(): StateStorage {
  try {
    const mmkv = createMMKV({ id: 'morning-shield-store' });
    return {
      getItem: (name) => mmkv.getString(name) ?? null,
      setItem: (name, value) => {
        mmkv.set(name, value);
      },
      removeItem: (name) => {
        mmkv.remove(name);
      },
    };
  } catch {
    return {
      getItem: (name) => memoryFallback.get(name) ?? null,
      setItem: (name, value) => {
        memoryFallback.set(name, value);
      },
      removeItem: (name) => {
        memoryFallback.delete(name);
      },
    };
  }
}

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatTime24(hour: number, minute: number): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export function formatWakeWindow(window: WakeWindow): string {
  return `${formatTime24(window.startHour, window.startMinute)} – ${formatTime24(window.endHour, window.endMinute)}`;
}

/**
 * Formats a solve duration in milliseconds for user-facing display (e.g. "12.4s" or "1m 08s").
 */
export function formatDurationMs(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return '0.0s';
  const totalTenths = Math.round(ms / 100);
  if (totalTenths < 600) {
    return `${(totalTenths / 10).toFixed(1)}s`;
  }
  const totalSeconds = Math.round(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}m ${String(seconds).padStart(2, '0')}s`;
}

/**
 * Formats a duration into a compact label suited for tight calendar day cells.
 */
export function formatCompactDurationMs(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return '0.0s';
  const totalTenths = Math.round(ms / 100);
  if (totalTenths < 600) {
    return `${(totalTenths / 10).toFixed(1)}s`;
  }
  const totalSeconds = Math.round(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Parses a local YYYY-MM-DD key into a Date at local noon to avoid DST boundary shifts.
 */
export function parseLocalDateKey(dateKey: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return null;
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(year, monthIndex, day, 12, 0, 0, 0);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== monthIndex ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

/**
 * Formats a YYYY-MM-DD key into a readable local date string (e.g. "Sun, Nov 22, 2026").
 */
export function formatDateKeyLabel(dateKey: string, includeWeekday: boolean = true): string {
  const date = parseLocalDateKey(dateKey);
  if (!date) return dateKey;
  return date.toLocaleDateString('en-US', {
    weekday: includeWeekday ? 'short' : undefined,
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function isValidDuration(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

/**
 * Extracts a valid solve duration for the given difficulty tier.
 * Legacy numeric records (recorded before difficulty levels existed) map to DEFAULT_DIFFICULTY.
 */
export function getRecordedDurationForDifficulty(
  record: RiddleSolveRecord | undefined,
  difficulty: DifficultyLevel = DEFAULT_DIFFICULTY
): number | null {
  if (typeof record === 'number') {
    return difficulty === DEFAULT_DIFFICULTY && isValidDuration(record) ? record : null;
  }
  if (record && typeof record === 'object') {
    const value = record[difficulty];
    return isValidDuration(value) ? value : null;
  }
  return null;
}

/**
 * Summarizes all recorded daily solve times for a specific riddle and difficulty (newest first).
 */
export function getRiddleHistorySummary(
  solveTimes: DailySolveTimes,
  riddleId: RiddleId,
  difficulty: DifficultyLevel = DEFAULT_DIFFICULTY
): RiddleHistorySummary {
  const entries: SolveHistoryEntry[] = [];
  let bestMs: number | null = null;
  let bestDateKey: string | null = null;
  let totalDuration = 0;

  for (const [dateKey, dayMap] of Object.entries(solveTimes)) {
    const durationMs = getRecordedDurationForDifficulty(dayMap?.[riddleId], difficulty);
    if (durationMs === null) continue;
    entries.push({ dateKey, durationMs });
    totalDuration += durationMs;
    if (bestMs === null || durationMs < bestMs) {
      bestMs = durationMs;
      bestDateKey = dateKey;
    }
  }

  entries.sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  const latest = entries[0] ?? null;

  return {
    totalDays: entries.length,
    bestMs,
    bestDateKey,
    averageMs: entries.length > 0 ? Math.round(totalDuration / entries.length) : null,
    latestMs: latest?.durationMs ?? null,
    latestDateKey: latest?.dateKey ?? null,
    entries,
  };
}

/**
 * Builds a Monday-first calendar grid covering all days of the given year and 0-based month.
 */
export function getMonthCalendarDays(year: number, monthIndex: number): CalendarDayCell[] {
  const firstOfMonth = new Date(year, monthIndex, 1, 12, 0, 0, 0);
  const daysInMonth = new Date(year, monthIndex + 1, 0, 12, 0, 0, 0).getDate();
  const leadingEmptyDays = (firstOfMonth.getDay() + 6) % 7;
  const totalCells = Math.ceil((leadingEmptyDays + daysInMonth) / 7) * 7;

  const cells: CalendarDayCell[] = [];
  for (let i = 0; i < totalCells; i++) {
    const dayOffset = i - leadingEmptyDays + 1;
    const cellDate = new Date(year, monthIndex, dayOffset, 12, 0, 0, 0);
    cells.push({
      dateKey: getLocalDateKey(cellDate),
      dayNumber: cellDate.getDate(),
      inCurrentMonth: dayOffset >= 1 && dayOffset <= daysInMonth,
    });
  }
  return cells;
}

/**
 * Computes monthly aggregate statistics for a single riddle and difficulty in the specified year/month.
 */
export function getMonthStatsForRiddle(
  solveTimes: DailySolveTimes,
  riddleId: RiddleId,
  year: number,
  monthIndex: number,
  difficulty: DifficultyLevel = DEFAULT_DIFFICULTY
): MonthSolveStats {
  const monthPrefix = `${year}-${String(monthIndex + 1).padStart(2, '0')}-`;
  let solvedCount = 0;
  let monthBestMs: number | null = null;
  let totalDuration = 0;

  for (const [dateKey, dayMap] of Object.entries(solveTimes)) {
    if (!dateKey.startsWith(monthPrefix)) continue;
    const durationMs = getRecordedDurationForDifficulty(dayMap?.[riddleId], difficulty);
    if (durationMs === null) continue;
    solvedCount += 1;
    totalDuration += durationMs;
    if (monthBestMs === null || durationMs < monthBestMs) {
      monthBestMs = durationMs;
    }
  }

  return {
    solvedCount,
    monthBestMs,
    monthAverageMs: solvedCount > 0 ? Math.round(totalDuration / solvedCount) : null,
  };
}

/**
 * Computes today's fastest time, overall personal best, and the most recent prior day's time
 * scoped to the selected difficulty tier.
 */
export function getSolveTimeStats(
  solveTimes: DailySolveTimes,
  riddleId: RiddleId,
  currentDateKey: string = getLocalDateKey(),
  difficulty: DifficultyLevel = DEFAULT_DIFFICULTY
): SolveTimeStats {
  const todayMs = getRecordedDurationForDifficulty(
    solveTimes[currentDateKey]?.[riddleId],
    difficulty
  );

  let bestMs: number | null = null;
  let previousDateKey: string | null = null;
  let previousMs: number | null = null;

  for (const [dateKey, dayMap] of Object.entries(solveTimes)) {
    const duration = getRecordedDurationForDifficulty(dayMap?.[riddleId], difficulty);
    if (duration === null) {
      continue;
    }
    if (bestMs === null || duration < bestMs) {
      bestMs = duration;
    }
    if (dateKey < currentDateKey && (previousDateKey === null || dateKey > previousDateKey)) {
      previousDateKey = dateKey;
      previousMs = duration;
    }
  }

  return { todayMs, bestMs, previousMs };
}

/**
 * Builds a concise user-facing summary comparing a solve duration against personal records.
 */
export function formatSolveSummary(
  elapsedMs: number,
  stats: SolveTimeStats,
  isNewBest: boolean
): string {
  const solvedLabel = `Solved in ${formatDurationMs(elapsedMs)}`;
  const fasterDeltaMs =
    stats.previousMs !== null && stats.previousMs - elapsedMs >= 100
      ? stats.previousMs - elapsedMs
      : null;

  if (isNewBest) {
    return fasterDeltaMs !== null
      ? `${solvedLabel} • Personal Best! (${formatDurationMs(fasterDeltaMs)} faster)`
      : `${solvedLabel} • Personal Best!`;
  }

  if (fasterDeltaMs !== null) {
    const fasterText = `${formatDurationMs(fasterDeltaMs)} faster than last time`;
    if (stats.bestMs !== null && stats.bestMs < elapsedMs) {
      return `${solvedLabel} • ${fasterText} • Best: ${formatDurationMs(stats.bestMs)}`;
    }
    return `${solvedLabel} • ${fasterText}`;
  }

  if (stats.bestMs !== null) {
    return `${solvedLabel} • Best: ${formatDurationMs(stats.bestMs)}`;
  }

  return solvedLabel;
}

export type ActiveRiddleRoute =
  | '/riddle/ice-cat'
  | '/riddle/color-match'
  | '/riddle/sequence-tap'
  | '/riddle/gyro-maze'
  | '/riddle/blow-up-a-balloon';

/**
 * Resolves the target challenge route for automatic morning lock redirects.
 * Daily Mix ('random') rotates across implemented challenges by day of month.
 */
export function resolveActiveRiddleRoute(
  selectedRiddle: RiddleChoice,
  now: Date = new Date()
): ActiveRiddleRoute {
  if (selectedRiddle === 'ice-cat') return '/riddle/ice-cat';
  if (selectedRiddle === 'color-match') return '/riddle/color-match';
  if (selectedRiddle === 'sequence-tap') return '/riddle/sequence-tap';
  if (selectedRiddle === 'gyro-maze') return '/riddle/gyro-maze';

  const implemented: ActiveRiddleRoute[] = [
    '/riddle/ice-cat',
    '/riddle/color-match',
    '/riddle/sequence-tap',
  ];
  return implemented[now.getDate() % implemented.length];
}

function shiftTimeMinutes(hour: number, minute: number, deltaMinutes: number): { hour: number; minute: number } {
  const total = ((hour * 60 + minute + deltaMinutes) % 1440 + 1440) % 1440;
  return {
    hour: Math.floor(total / 60),
    minute: total % 60,
  };
}

export function isWithinWakeWindow(window: WakeWindow, now: Date = new Date()): boolean {
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const startMinutes = window.startHour * 60 + window.startMinute;
  const endMinutes = window.endHour * 60 + window.endMinute;

  if (startMinutes === endMinutes) return false;
  if (startMinutes < endMinutes) {
    return currentMinutes >= startMinutes && currentMinutes < endMinutes;
  }
  return currentMinutes >= startMinutes || currentMinutes < endMinutes;
}

export interface MorningState {
  shieldEnabled: boolean;
  wakeWindow: WakeWindow;
  selectedRiddle: RiddleChoice;
  difficulty: DifficultyLevel;
  developerOverrides: DeveloperDifficultyOverrides;
  notificationsEnabled: boolean;
  blockedApps: string[];
  lastSolvedDate: string | null;
  solveTimes: DailySolveTimes;

  setShieldEnabled: (enabled: boolean) => void;
  setWakeWindow: (window: WakeWindow) => void;
  adjustStartTime: (deltaMinutes: number) => void;
  adjustEndTime: (deltaMinutes: number) => void;
  setSelectedRiddle: (riddle: RiddleChoice) => void;
  setDifficulty: (difficulty: DifficultyLevel) => void;
  setDeveloperOverride: <K extends keyof DeveloperDifficultyOverrides>(
    key: K,
    value: DeveloperDifficultyOverrides[K]
  ) => void;
  resetDeveloperOverrides: () => void;
  setNotificationsEnabled: (enabled: boolean) => void;
  toggleBlockedApp: (appId: string) => void;
  markRiddleSolved: () => void;
  recordSolveTime: (riddleId: RiddleId, durationMs: number, difficulty?: DifficultyLevel) => void;
  resetTodayCompletion: () => void;
  isMorningLocked: (now?: Date) => boolean;
}

export const useMorningStore = create<MorningState>()(
  persist(
    (set, get) => ({
      shieldEnabled: true,
      wakeWindow: DEFAULT_WAKE_WINDOW,
      selectedRiddle: 'random',
      difficulty: DEFAULT_DIFFICULTY,
      developerOverrides: {},
      notificationsEnabled: true,
      blockedApps: ['instagram', 'tiktok', 'youtube'],
      lastSolvedDate: null,
      solveTimes: {},

      setShieldEnabled: (shieldEnabled) => set({ shieldEnabled }),
      setWakeWindow: (wakeWindow) => set({ wakeWindow }),
      adjustStartTime: (deltaMinutes) =>
        set((state) => {
          const next = shiftTimeMinutes(
            state.wakeWindow.startHour,
            state.wakeWindow.startMinute,
            deltaMinutes
          );
          return {
            wakeWindow: {
              ...state.wakeWindow,
              startHour: next.hour,
              startMinute: next.minute,
            },
          };
        }),
      adjustEndTime: (deltaMinutes) =>
        set((state) => {
          const next = shiftTimeMinutes(
            state.wakeWindow.endHour,
            state.wakeWindow.endMinute,
            deltaMinutes
          );
          return {
            wakeWindow: {
              ...state.wakeWindow,
              endHour: next.hour,
              endMinute: next.minute,
            },
          };
        }),
      setSelectedRiddle: (selectedRiddle) => set({ selectedRiddle }),
      setDifficulty: (difficulty) => set({ difficulty }),
      setDeveloperOverride: (key, value) =>
        set((state) => ({
          developerOverrides: {
            ...state.developerOverrides,
            [key]: value,
          },
        })),
      resetDeveloperOverrides: () => set({ developerOverrides: {} }),
      setNotificationsEnabled: (notificationsEnabled) => set({ notificationsEnabled }),
      toggleBlockedApp: (appId) =>
        set((state) => {
          const exists = state.blockedApps.includes(appId);
          return {
            blockedApps: exists
              ? state.blockedApps.filter((id) => id !== appId)
              : [...state.blockedApps, appId],
          };
        }),
      markRiddleSolved: () => set({ lastSolvedDate: getLocalDateKey() }),
      recordSolveTime: (riddleId, durationMs, difficulty) => {
        if (!Number.isFinite(durationMs) || durationMs <= 0) return;
        const roundedMs = Math.max(1, Math.round(durationMs));
        const dateKey = getLocalDateKey();
        const tier = difficulty ?? get().difficulty;
        set((state) => {
          const dayTimes = state.solveTimes[dateKey] ?? {};
          const existingRecord = dayTimes[riddleId];
          const normalizedRecord: DifficultySolveTimes =
            typeof existingRecord === 'number'
              ? isValidDuration(existingRecord)
                ? { [DEFAULT_DIFFICULTY]: existingRecord }
                : {}
              : existingRecord && typeof existingRecord === 'object'
                ? { ...existingRecord }
                : {};
          const existingTierMs = normalizedRecord[tier];
          const nextMs =
            typeof existingTierMs === 'number' &&
            Number.isFinite(existingTierMs) &&
            existingTierMs > 0
              ? Math.min(existingTierMs, roundedMs)
              : roundedMs;
          normalizedRecord[tier] = nextMs;
          return {
            solveTimes: {
              ...state.solveTimes,
              [dateKey]: {
                ...dayTimes,
                [riddleId]: normalizedRecord,
              },
            },
          };
        });
      },
      resetTodayCompletion: () => set({ lastSolvedDate: null }),
      isMorningLocked: (now = new Date()) => {
        const state = get();
        if (!state.shieldEnabled) return false;
        if (!isWithinWakeWindow(state.wakeWindow, now)) return false;
        return state.lastSolvedDate !== getLocalDateKey(now);
      },
    }),
    {
      name: 'morning-shield-preferences',
      storage: createJSONStorage(createSafeStorage),
      partialize: (state) => ({
        shieldEnabled: state.shieldEnabled,
        wakeWindow: state.wakeWindow,
        selectedRiddle: state.selectedRiddle,
        difficulty: state.difficulty,
        developerOverrides: state.developerOverrides,
        notificationsEnabled: state.notificationsEnabled,
        blockedApps: state.blockedApps,
        lastSolvedDate: state.lastSolvedDate,
        solveTimes: state.solveTimes,
      }),
    }
  )
);
