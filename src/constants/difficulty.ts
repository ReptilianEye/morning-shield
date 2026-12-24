export type DifficultyLevel = 'easy' | 'medium' | 'hard';

export const DIFFICULTY_LEVELS: readonly DifficultyLevel[] = ['easy', 'medium', 'hard'] as const;

export const DEFAULT_DIFFICULTY: DifficultyLevel = 'medium';

export interface DifficultyMeta {
  id: DifficultyLevel;
  label: string;
  shortLabel: string;
  description: string;
  tint: string;
  badgeBg: string;
}

export const DIFFICULTY_META: Record<DifficultyLevel, DifficultyMeta> = {
  easy: {
    id: 'easy',
    label: 'Easy',
    shortLabel: 'Easy',
    description: 'Lighter morning warmup',
    tint: '#16A34A',
    badgeBg: 'rgba(22, 163, 74, 0.14)',
  },
  medium: {
    id: 'medium',
    label: 'Medium',
    shortLabel: 'Medium',
    description: 'Balanced daily challenge',
    tint: '#4F46E5',
    badgeBg: 'rgba(79, 70, 229, 0.14)',
  },
  hard: {
    id: 'hard',
    label: 'Hard',
    shortLabel: 'Hard',
    description: 'Extra focus to wake up sharp',
    tint: '#DC2626',
    badgeBg: 'rgba(220, 38, 38, 0.14)',
  },
};

export interface DifficultyParams {
  iceCat: {
    maxHealth: number;
    weakSpotCount: number;
    shakeDamage: number;
    weakSpotDamage: number;
    chipDamage: number;
  };
  sequenceTap: {
    tileCount: number;
  };
  colorMatch: {
    similarityThreshold: number;
  };
  blowUpABalloon: {
    passLevel: number;
    holdSeconds: number;
  };
  gyroMaze: {
    complexity: 1 | 2 | 3;
  };
}

export const DIFFICULTY_PRESETS: Record<DifficultyLevel, DifficultyParams> = {
  easy: {
    iceCat: {
      maxHealth: 100,
      weakSpotCount: 3,
      shakeDamage: 18,
      weakSpotDamage: 25,
      chipDamage: 6,
    },
    sequenceTap: {
      tileCount: 12,
    },
    colorMatch: {
      similarityThreshold: 75,
    },
    blowUpABalloon: {
      passLevel: 0.6,
      holdSeconds: 3,
    },
    gyroMaze: {
      complexity: 1,
    },
  },
  medium: {
    iceCat: {
      maxHealth: 150,
      weakSpotCount: 3,
      shakeDamage: 15,
      weakSpotDamage: 25,
      chipDamage: 5,
    },
    sequenceTap: {
      tileCount: 20,
    },
    colorMatch: {
      similarityThreshold: 80,
    },
    blowUpABalloon: {
      passLevel: 0.7,
      holdSeconds: 5,
    },
    gyroMaze: {
      complexity: 2,
    },
  },
  hard: {
    iceCat: {
      maxHealth: 200,
      weakSpotCount: 4,
      shakeDamage: 12,
      weakSpotDamage: 20,
      chipDamage: 4,
    },
    sequenceTap: {
      tileCount: 26,
    },
    colorMatch: {
      similarityThreshold: 85,
    },
    blowUpABalloon: {
      passLevel: 0.78,
      holdSeconds: 7,
    },
    gyroMaze: {
      complexity: 3,
    },
  },
};

export interface DeveloperDifficultyOverrides {
  iceCatMaxHealth?: number;
  sequenceTapTileCount?: number;
  colorMatchThreshold?: number;
  balloonHoldSeconds?: number;
}

export const DEVELOPER_TUNING_LIMITS = {
  iceCatMaxHealth: { min: 50, max: 300, step: 25 },
  sequenceTapTileCount: { min: 8, max: 26, step: 2 },
  colorMatchThreshold: { min: 65, max: 95, step: 5 },
  balloonHoldSeconds: { min: 2, max: 10, step: 1 },
} as const;

export function clampOverrideValue(
  value: number,
  bounds: { min: number; max: number }
): number {
  return Math.max(bounds.min, Math.min(bounds.max, Math.round(value)));
}

/**
 * Resolves effective challenge parameters by layering clamped developer overrides on top of a preset.
 */
export function resolveDifficultyParams(
  difficulty: DifficultyLevel,
  overrides: DeveloperDifficultyOverrides = {}
): DifficultyParams {
  const preset = DIFFICULTY_PRESETS[difficulty];

  const iceCatMaxHealth =
    typeof overrides.iceCatMaxHealth === 'number' && Number.isFinite(overrides.iceCatMaxHealth)
      ? clampOverrideValue(overrides.iceCatMaxHealth, DEVELOPER_TUNING_LIMITS.iceCatMaxHealth)
      : preset.iceCat.maxHealth;

  const sequenceTapTileCount =
    typeof overrides.sequenceTapTileCount === 'number' &&
    Number.isFinite(overrides.sequenceTapTileCount)
      ? clampOverrideValue(
          overrides.sequenceTapTileCount,
          DEVELOPER_TUNING_LIMITS.sequenceTapTileCount
        )
      : preset.sequenceTap.tileCount;

  const colorMatchThreshold =
    typeof overrides.colorMatchThreshold === 'number' &&
    Number.isFinite(overrides.colorMatchThreshold)
      ? clampOverrideValue(
          overrides.colorMatchThreshold,
          DEVELOPER_TUNING_LIMITS.colorMatchThreshold
        )
      : preset.colorMatch.similarityThreshold;

  const balloonHoldSeconds =
    typeof overrides.balloonHoldSeconds === 'number' &&
    Number.isFinite(overrides.balloonHoldSeconds)
      ? clampOverrideValue(
          overrides.balloonHoldSeconds,
          DEVELOPER_TUNING_LIMITS.balloonHoldSeconds
        )
      : preset.blowUpABalloon.holdSeconds;

  return {
    iceCat: {
      ...preset.iceCat,
      maxHealth: iceCatMaxHealth,
    },
    sequenceTap: {
      tileCount: sequenceTapTileCount,
    },
    colorMatch: {
      similarityThreshold: colorMatchThreshold,
    },
    blowUpABalloon: {
      ...preset.blowUpABalloon,
      holdSeconds: balloonHoldSeconds,
    },
    gyroMaze: {
      ...preset.gyroMaze,
    },
  };
}

export function hasDeveloperOverrides(overrides?: DeveloperDifficultyOverrides): boolean {
  if (!overrides) return false;
  return (
    typeof overrides.iceCatMaxHealth === 'number' ||
    typeof overrides.sequenceTapTileCount === 'number' ||
    typeof overrides.colorMatchThreshold === 'number' ||
    typeof overrides.balloonHoldSeconds === 'number'
  );
}
