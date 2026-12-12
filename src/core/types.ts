import type { DayKey } from './dates';
import type { ParqAnswers, ParqOutcome } from './parq';

/** Daily health metrics brought in from Apple Health. */
export type MetricKind =
  | 'steps'
  | 'exerciseMin'
  | 'workoutMin'
  | 'sleepMin'
  | 'restingHr'
  | 'hrvSdnnMs'
  | 'heartRateAvg'
  | 'mindfulMin'
  | 'waterMl'
  | 'activeEnergyKcal';

export const METRIC_META: Record<MetricKind, { label: string; unit: string; decimals: number }> = {
  steps: { label: 'Steps', unit: 'steps', decimals: 0 },
  exerciseMin: { label: 'Exercise minutes', unit: 'min', decimals: 0 },
  workoutMin: { label: 'Workouts', unit: 'min', decimals: 0 },
  sleepMin: { label: 'Sleep', unit: 'min', decimals: 0 },
  restingHr: { label: 'Resting heart rate', unit: 'bpm', decimals: 0 },
  hrvSdnnMs: { label: 'Heart rate variability (SDNN)', unit: 'ms', decimals: 0 },
  heartRateAvg: { label: 'Average heart rate', unit: 'bpm', decimals: 0 },
  mindfulMin: { label: 'Mindful minutes', unit: 'min', decimals: 0 },
  waterMl: { label: 'Water', unit: 'ml', decimals: 0 },
  activeEnergyKcal: { label: 'Active energy', unit: 'kcal', decimals: 0 },
};

export const METRIC_KINDS = Object.keys(METRIC_META) as MetricKind[];

export type MetricSource = 'shortcut' | 'export';

export interface DailyMetric {
  kind: MetricKind;
  day: DayKey;
  value: number;
  source: MetricSource;
  /** Device or app that recorded it, when known (e.g. "Apple Watch"). */
  sourceName?: string;
  /** True when the value is calculated rather than measured (e.g. a sum chosen from one of several sources). */
  estimate: boolean;
  /** How it was combined, shown to the user when it is an estimate. */
  method?: string;
  importedAt: string;
}

export type Scale5 = 1 | 2 | 3 | 4 | 5;

export type ManualEntry =
  | { type: 'water'; glasses: number }
  | { type: 'vegetables'; portions: number }
  | { type: 'meal'; meal: 'breakfast' | 'lunch' | 'dinner' | 'snack' }
  | { type: 'mood'; value: Scale5 }
  | { type: 'energy'; value: Scale5 }
  | { type: 'stress'; value: Scale5 }
  | { type: 'symptom'; symptomId: string; label: string }
  | { type: 'note'; text: string }
  | { type: 'workout'; activity: string; minutes: number; effort: 'easy' | 'moderate' | 'hard' }
  | { type: 'weight'; kg: number };

export interface LogRecord {
  id: string;
  day: DayKey;
  at: string; // ISO instant
  timeZone: string;
  entry: ManualEntry;
}

export type AgeBand = 'under18' | '18-44' | '45-64' | '65plus';
export type ActivityLevel = 'rarely' | 'sometimes' | 'regularly' | 'very';
export type FocusArea = 'movement' | 'strength' | 'cardio' | 'flexibility' | 'sleep' | 'nourish' | 'mind';

export interface Profile {
  name?: string;
  ageBand?: AgeBand;
  wellnessAcknowledgedAt?: string;
  parq?: {
    answers: ParqAnswers;
    outcome: ParqOutcome;
    completedAt: string;
    version: string;
    declarationName?: string;
    declarationAt?: string;
    listedConditions?: string;
  };
  pregnant?: boolean;
  recentSurgery?: boolean;
  activityLevel?: ActivityLevel;
  avoidMovements?: string;
  usesWheelchair?: boolean;
  focusAreas?: FocusArea[];
  showBodyMeasurements?: boolean;
  shortcutName?: string;
  onboardedAt?: string;
}
