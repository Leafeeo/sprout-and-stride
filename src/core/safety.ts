import { parqExpired, type ParqOutcome } from './parq';
import type { AgeBand, Profile } from './types';

export type PlanMode = 'standard' | 'conservative';

export interface SafetyStatus {
  mode: PlanMode;
  /** Plain-language reasons, shown to the user. */
  reasons: string[];
  /** True when the app should recommend talking to a doctor or qualified exercise professional. */
  recommendProfessional: boolean;
  parqDue: boolean;
}

export function isAdult(age: AgeBand | undefined): boolean {
  return age !== undefined && age !== 'under18';
}

/**
 * Decides how cautious plans must be. Stage 4's planner reads `mode`; nothing in the game
 * or personalization may relax it.
 */
export function safetyStatus(p: Profile, now: Date = new Date()): SafetyStatus {
  const reasons: string[] = [];
  let conservative = false;
  let recommendProfessional = false;
  const outcome: ParqOutcome | undefined = p.parq?.outcome;

  if (!p.parq || outcome === 'incomplete') {
    conservative = true;
    reasons.push('The readiness questions are not finished yet.');
  } else if (outcome === 'seek-advice') {
    conservative = true;
    recommendProfessional = true;
    reasons.push('Your PAR-Q+ answers suggest getting further advice before becoming more active.');
  } else if (outcome === 'cleared-after-followup') {
    recommendProfessional = true;
    reasons.push('The PAR-Q+ advises consulting a qualified exercise professional and building up gradually.');
  }
  if (p.pregnant) {
    conservative = true;
    recommendProfessional = true;
    reasons.push('You are pregnant: the PAR-Q+ advises talking with your health care practitioner first.');
  }
  if (p.recentSurgery) {
    conservative = true;
    recommendProfessional = true;
    reasons.push('You had recent surgery: check with your doctor before becoming more active.');
  }
  const parqDue = !!p.parq && parqExpired(new Date(p.parq.completedAt), now);
  if (parqDue) {
    conservative = true;
    reasons.push('Your PAR-Q+ is over 12 months old, so its clearance has expired.');
  }
  return { mode: conservative ? 'conservative' : 'standard', reasons, recommendProfessional, parqDue };
}
