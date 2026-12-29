import { gearBonus, getGearTiers } from '../data/gear';
import type { CareerState, GearLoadout, GearTiers, RunnerStats, StatKey } from '../types';

export function effectiveStats(stats: RunnerStats, gear: GearLoadout): RunnerStats {
  const bonus = gearBonus(gear);
  const out = { ...stats };
  (Object.keys(bonus) as StatKey[]).forEach((k) => {
    out[k] += bonus[k] ?? 0;
  });
  return out;
}

export function getGearTiersSnapshot(gear: GearLoadout): GearTiers {
  return getGearTiers(gear);
}

export function totalCareerRaces(career: CareerState | null): number {
  return career ? career.careerRaces : 0;
}
