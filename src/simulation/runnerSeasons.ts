import { clamp, hashInt, mulberry32 } from '../utils/hash';

export interface RunnerSeasonLine {
  year: number;
  races: number;
  wins: number;
  podiums: number;
  /** Season best time in the race's event (realistic seconds). */
  best: number;
  current: boolean;
}

export interface RunnerSeasonInput {
  name: string;
  countryCode: string;
  currentYear: number;
  time: number;
  placement: number;
  fieldSize: number;
}

/** Number of seasons shown in the popup (the current one plus four before it). */
export const RUNNER_SEASON_COUNT = 5;

/**
 * Deterministic season-by-season record for an opponent. The profile is
 * seeded by name and country so the same runner shows the same career in
 * every race. It covers the last five seasons; the current season includes
 * this race, and `best` is the season best in this race's event.
 */
export function runnerSeasonStats(input: RunnerSeasonInput): RunnerSeasonLine[] {
  const seed = hashInt('runner-seasons', input.name, input.countryCode);
  const profileRng = mulberry32(seed);
  const baseStrength = 0.25 + profileRng() * 0.65;
  const count = RUNNER_SEASON_COUNT;
  const startYear = input.currentYear - count + 1;
  const placementShift =
    input.fieldSize > 1 ? (1 - (input.placement - 1) / (input.fieldSize - 1) - 0.5) * 0.18 : 0;
  const strength = clamp(baseStrength + placementShift, 0.12, 0.96);
  const lines: RunnerSeasonLine[] = [];

  for (let year = startYear; year <= input.currentYear; year++) {
    const rng = mulberry32(hashInt(seed, 'season', year));
    const isCurrent = year === input.currentYear;
    const careerAge = (year - startYear) / Math.max(1, count - 1);
    const growth = 0.74 + 0.26 * careerAge;
    const races = 6 + Math.floor(rng() * 8);
    const winRate = clamp((0.04 + 0.3 * strength) * growth * (0.75 + rng() * 0.5), 0, 0.72);
    const podiumRate = clamp(winRate + (0.12 + 0.2 * strength) * growth * (0.75 + rng() * 0.5), 0, 0.92);
    let wins = Math.round(races * winRate);
    let podiums = Math.max(wins, Math.round(races * podiumRate));
    if (isCurrent) {
      if (input.placement === 1) wins += 1;
      if (input.placement <= 3) podiums += 1;
    }
    wins = clamp(wins, 0, races);
    podiums = clamp(Math.max(podiums, wins), 0, races);
    const gap = input.currentYear - year;
    const slower = gap === 0 ? 0 : gap * (0.012 + rng() * 0.006) + rng() * 0.008;
    lines.push({
      year,
      races,
      wins,
      podiums,
      best: isCurrent ? input.time : input.time * (1 + slower),
      current: isCurrent,
    });
  }

  return lines.reverse();
}
