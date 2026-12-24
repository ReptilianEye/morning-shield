export type DifficultyLevel = 'easy' | 'medium' | 'hard';

export const DIFFICULTY_LEVELS: readonly DifficultyLevel[] = ['easy', 'medium', 'hard'] as const;

export const DEFAULT_DIFFICULTY: DifficultyLevel = 'medium';

export type SequenceSize = 'small' | 'medium' | 'large';
export type SequenceVariant = 'numbers-asc' | 'numbers-desc' | 'letters-asc' | 'letters-desc';

export const SEQUENCE_SIZE_OPTIONS: readonly {
  id: SequenceSize;
  label: string;
  tileCount: number;
}[] = [
  { id: 'small', label: 'Small', tileCount: 12 },
  { id: 'medium', label: 'Medium', tileCount: 20 },
  { id: 'large', label: 'Large', tileCount: 26 },
] as const;

export const SEQUENCE_VARIANT_OPTIONS: readonly {
  id: SequenceVariant;
  label: string;
  shortLabel: string;
}[] = [
  { id: 'numbers-asc', label: '1 → N', shortLabel: '1 → N' },
  { id: 'numbers-desc', label: 'N → 1', shortLabel: 'N → 1' },
  { id: 'letters-asc', label: 'A → Z', shortLabel: 'A → Z' },
  { id: 'letters-desc', label: 'Z → A', shortLabel: 'Z → A' },
] as const;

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
    shakesRequired: number;
    eagleCount: number;
  };
  sequenceTap: {
    size: SequenceSize;
    tileCount: number;
    allowedVariants: readonly SequenceVariant[];
    variantSummary: string;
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
      shakesRequired: 4,
      eagleCount: 3,
    },
    sequenceTap: {
      size: 'small',
      tileCount: 12,
      allowedVariants: ['numbers-asc'],
      variantSummary: 'Small · 1→N',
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
      shakesRequired: 6,
      eagleCount: 4,
    },
    sequenceTap: {
      size: 'medium',
      tileCount: 20,
      allowedVariants: ['numbers-asc', 'letters-asc', 'numbers-desc'],
      variantSummary: 'Medium · 1→N / A→Z / N→1',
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
      shakesRequired: 8,
      eagleCount: 6,
    },
    sequenceTap: {
      size: 'large',
      tileCount: 26,
      allowedVariants: ['letters-desc'],
      variantSummary: 'Large · Z→A',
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
  iceCatShakes?: number;
  iceCatEagles?: number;
  sequenceTapTileCount?: number;
  colorMatchThreshold?: number;
  balloonHoldSeconds?: number;
}

export const DEVELOPER_TUNING_LIMITS = {
  iceCatShakes: { min: 2, max: 12, step: 1 },
  iceCatEagles: { min: 2, max: 8, step: 1 },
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

  const iceCatShakes =
    typeof overrides.iceCatShakes === 'number' && Number.isFinite(overrides.iceCatShakes)
      ? clampOverrideValue(overrides.iceCatShakes, DEVELOPER_TUNING_LIMITS.iceCatShakes)
      : preset.iceCat.shakesRequired;

  const iceCatEagles =
    typeof overrides.iceCatEagles === 'number' && Number.isFinite(overrides.iceCatEagles)
      ? clampOverrideValue(overrides.iceCatEagles, DEVELOPER_TUNING_LIMITS.iceCatEagles)
      : preset.iceCat.eagleCount;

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
      shakesRequired: iceCatShakes,
      eagleCount: iceCatEagles,
    },
    sequenceTap: {
      ...preset.sequenceTap,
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
    typeof overrides.iceCatShakes === 'number' ||
    typeof overrides.iceCatEagles === 'number' ||
    typeof overrides.sequenceTapTileCount === 'number' ||
    typeof overrides.colorMatchThreshold === 'number' ||
    typeof overrides.balloonHoldSeconds === 'number'
  );
}

export function getSequenceSizeForTileCount(tileCount: number): SequenceSize | null {
  const match = SEQUENCE_SIZE_OPTIONS.find((option) => option.tileCount === tileCount);
  return match ? match.id : null;
}

export function getSequenceTapScoreKey(tileCount: number, variant: SequenceVariant): string {
  const size = getSequenceSizeForTileCount(tileCount);
  return `${size ?? `custom-${tileCount}`}:${variant}`;
}

export function formatSequenceTapVariantLabel(
  tileCount: number,
  variant: SequenceVariant
): string {
  const sizeOption = SEQUENCE_SIZE_OPTIONS.find((option) => option.tileCount === tileCount);
  const sizeLabel = sizeOption ? `${sizeOption.label} ${tileCount}` : `${tileCount} tiles`;
  const variantOption = SEQUENCE_VARIANT_OPTIONS.find((option) => option.id === variant);
  const variantLabel = variantOption ? variantOption.shortLabel : variant;
  return `${sizeLabel} · ${variantLabel}`;
}

export function getDefaultSequenceTapScoreKeys(
  difficulty: DifficultyLevel,
  overrides: DeveloperDifficultyOverrides = {}
): string[] {
  const { tileCount, allowedVariants } = resolveDifficultyParams(difficulty, overrides).sequenceTap;
  return allowedVariants.map((variant) => getSequenceTapScoreKey(tileCount, variant));
}
