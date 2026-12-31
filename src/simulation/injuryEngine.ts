import type { CareerState, MinorInjury } from '../types';
import { COACH_MAP } from '../data/coaches';
import { clamp } from '../utils/hash';

export interface InjuryType {
  id: string;
  name: string;
  weeks: number;
  speedPenalty: number;
  blurb: string;
}

export const INJURY_TYPES: InjuryType[] = [
  { id: 'calves', name: 'Tight Calves', weeks: 1, speedPenalty: 0.03, blurb: 'Heavy legs on every stride. Easy to fix with a quiet week.' },
  { id: 'shins', name: 'Mild Shin Splints', weeks: 2, speedPenalty: 0.04, blurb: 'A nagging ache on impact. Rehab and rest clear it up.' },
  { id: 'hamstring', name: 'Tweaked Hamstring', weeks: 2, speedPenalty: 0.06, blurb: 'A sharp pull when you open up. Racing through it hurts top speed.' },
  { id: 'knee', name: "Runner's Knee", weeks: 3, speedPenalty: 0.05, blurb: 'Stiffness on the bends. Physical therapy speeds up the return.' },
];

export function maxEnergyFor(career: CareerState): number {
  const coach = COACH_MAP[career.coachId] ?? COACH_MAP.volunteer;
  const agePenalty = Math.max(0, career.age - 30) * 2;
  const raw = 100 + career.stats.recovery * 0.15 + coach.recoveryBonus - agePenalty;
  return Math.round(clamp(raw, 78, 150));
}

export function strainGainFor(career: CareerState, base: number): number {
  const coach = COACH_MAP[career.coachId] ?? COACH_MAP.volunteer;
  const recoveryMitigation = clamp((career.stats.recovery - 15) * 0.006, 0, 0.32);
  return Math.max(0, base * (1 - recoveryMitigation) * coach.strainFactor);
}

export function passiveStrainRecovery(career: CareerState): number {
  const coach = COACH_MAP[career.coachId] ?? COACH_MAP.volunteer;
  const agePenalty = Math.max(0, career.age - 31) * 0.6;
  const athlete = 3 + career.stats.recovery * 0.09;
  const coachCut = (1 - coach.strainFactor) * 14;
  return Math.max(2, athlete + coachCut - agePenalty);
}

/**
 * Pushing strain to 100 triggers a minor injury and resets strain to a
 * manageable level. Never career-ending — just a 1-3 week setback.
 */
export function checkStrainInjury(career: CareerState, strainAfter: number, rng: () => number = Math.random): { injury: MinorInjury; newStrain: number; triggered: boolean } {
  if (strainAfter < 100) {
    return { injury: career.activeInjury as MinorInjury, newStrain: strainAfter, triggered: false };
  }
  const pickIdx = Math.floor(rng() * INJURY_TYPES.length) % INJURY_TYPES.length;
  const type = INJURY_TYPES[pickIdx];
  const recoveryCut = career.stats.recovery >= 55 && type.weeks > 1 ? 1 : 0;
  const injury: MinorInjury = {
    id: type.id,
    name: type.name,
    weeksRemaining: Math.max(1, type.weeks - recoveryCut),
    speedPenalty: Math.round(type.speedPenalty * (1 - clamp((career.stats.recovery - 40) * 0.002, 0, 0.2)) * 1000) / 1000,
  };
  return { injury, newStrain: 32, triggered: true };
}

export function injuryBlurb(injury: MinorInjury): string {
  return INJURY_TYPES.find((t) => t.id === injury.id)?.blurb ?? 'A minor setback. Rest and rehab will clear it.';
}

export function strainStatus(strain: number): { label: string; color: string } {
  if (strain < 35) return { label: 'Fresh', color: '#4FBF83' };
  if (strain < 60) return { label: 'Working', color: '#C6F135' };
  if (strain < 82) return { label: 'Loaded', color: '#FFC53D' };
  return { label: 'Injury risk', color: '#E8552F' };
}
