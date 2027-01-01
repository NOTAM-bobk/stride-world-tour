import type { CareerState, RaceRecord } from '../types';
import { BOT_KIT_COLORS, firstNamesFor, LAST_NAMES } from './names';
import { COUNTRIES } from './countries';
import { RANKS } from './ranks';
import { hashInt, mulberry32 } from '../utils/hash';

/**
 * Season standings. The player's points come from real race history. The rest
 * of the field is simulated deterministically from each race's field size and
 * the player's finishing place, so the table is stable across reloads and
 * moves every time you race.
 */

export interface StandingRow {
  position: number;
  id: string;
  name: string;
  countryCode: string;
  colorPrimary: string;
  colorSecondary: string;
  isPlayer: boolean;
  isRival: boolean;
  points: number;
  races: number;
  wins: number;
  podiums: number;
  best: number | null;
}

export interface SeasonStanding {
  year: number;
  raceCount: number;
  rows: StandingRow[];
}

const POINTS_TABLE = [10, 8, 7, 6, 5, 4, 3, 2, 1, 1];

function pointsFor(place: number, championship: boolean): number {
  const base = POINTS_TABLE[place - 1] ?? 0;
  return championship ? Math.ceil(base * 1.5) : base;
}

function isHeat(r: RaceRecord): boolean {
  return /\bHEAT\b/.test(r.label);
}

interface Opponent {
  id: string;
  name: string;
  countryCode: string;
  archetype: string;
  power: number;
  colorPrimary: string;
  colorSecondary: string;
  isRival: boolean;
}

function buildRoster(career: CareerState, year: number): Opponent[] {
  const used = new Set<string>([career.profile.name]);
  const out: Opponent[] = [];
  const rankIndex = RANKS[career.rank]?.index ?? 0;
  const rivals = (career.rivals ?? []).filter((r) => (RANKS[r.sinceRank]?.index ?? 0) <= rankIndex).slice(0, 3);
  for (const r of rivals) {
    if (used.has(r.name)) continue;
    used.add(r.name);
    out.push({
      id: r.id,
      name: r.name,
      countryCode: r.countryCode,
      archetype: r.archetype,
      power: 0.62 + ((r.seed % 100) / 100) * 0.26,
      colorPrimary: r.colorPrimary,
      colorSecondary: r.colorSecondary,
      isRival: true,
    });
  }
  const rng = mulberry32(hashInt('standings-roster', year, career.createdAt % 100000, career.profile.name));
  const firstNames = firstNamesFor(career.profile.division);
  let guard = 0;
  while (out.length < 9 && guard < 200) {
    guard++;
    const first = firstNames[Math.floor(rng() * firstNames.length)];
    const last = LAST_NAMES[Math.floor(rng() * LAST_NAMES.length)];
    const name = `${first} ${last}`;
    if (used.has(name)) continue;
    used.add(name);
    const country = COUNTRIES[Math.floor(rng() * COUNTRIES.length)];
    const kit = BOT_KIT_COLORS[Math.floor(rng() * BOT_KIT_COLORS.length)];
    out.push({
      id: `field-${year}-${out.length}-${hashInt(name, year)}`,
      name,
      countryCode: country.code,
      archetype: 'GRINDER',
      power: 0.32 + rng() * 0.58,
      colorPrimary: kit[0],
      colorSecondary: kit[1],
      isRival: false,
    });
  }
  return out;
}

export function seasonStandingsFor(career: CareerState, year: number): SeasonStanding {
  // Olympic heats are qualifying rounds, not scoring races: skip them.
  const races = (career.history ?? [])
    .filter((r) => r.year === year && !isHeat(r))
    .slice()
    .sort((a, b) => a.week - b.week);
  const roster = buildRoster(career, year);
  const rows = new Map<string, StandingRow>();
  rows.set('player', {
    position: 0,
    id: 'player',
    name: career.profile.name,
    countryCode: career.profile.countryCode,
    colorPrimary: career.profile.colorPrimary,
    colorSecondary: career.profile.colorSecondary,
    isPlayer: true,
    isRival: false,
    points: 0,
    races: 0,
    wins: 0,
    podiums: 0,
    best: null,
  });
  for (const o of roster) {
    rows.set(o.id, {
      position: 0,
      id: o.id,
      name: o.name,
      countryCode: o.countryCode,
      colorPrimary: o.colorPrimary,
      colorSecondary: o.colorSecondary,
      isPlayer: false,
      isRival: o.isRival,
      points: 0,
      races: 0,
      wins: 0,
      podiums: 0,
      best: null,
    });
  }

  for (const race of races) {
    const heat = isHeat(race);
    const fieldSize = Math.max(2, race.fieldSize);
    const championship = race.championship && !heat;
    const playerPts = pointsFor(race.placement, championship);
    const playerRow = rows.get('player')!;
    playerRow.points += playerPts;
    playerRow.races += 1;
    if (!heat) {
      if (race.placement === 1) playerRow.wins += 1;
      if (race.placement <= 3) playerRow.podiums += 1;
    }
    playerRow.best = playerRow.best === null ? race.placement : Math.min(playerRow.best, race.placement);

    // Simulate the rest of the field for this race. Each athlete gets a
    // performance score (base strength + race-day noise) and takes one of the
    // finishing places that the player did not take.
    const rng = mulberry32(hashInt('standings-race', year, race.week, race.meetName, race.eventId, race.id));
    const available: number[] = [];
    for (let place = 1; place <= fieldSize; place++) {
      if (place !== race.placement) available.push(place);
    }
    const entrants = roster
      .map((o) => ({ o, perf: o.power + (rng() - 0.5) * 0.55 }))
      .sort((a, b) => b.perf - a.perf)
      .slice(0, available.length);
    entrants.forEach(({ o }, i) => {
      const place = available[i];
      const row = rows.get(o.id)!;
      row.points += pointsFor(place, championship);
      row.races += 1;
      if (!heat) {
        if (place === 1) row.wins += 1;
        if (place <= 3) row.podiums += 1;
      }
      row.best = row.best === null ? place : Math.min(row.best, place);
    });
  }

  const sorted = [...rows.values()]
    .filter((r) => r.races > 0)
    .sort((a, b) => b.points - a.points || b.wins - a.wins || b.podiums - a.podiums || (a.best ?? 99) - (b.best ?? 99) || a.name.localeCompare(b.name))
    .map((r, i) => ({ ...r, position: i + 1 }));

  return { year, raceCount: races.length, rows: sorted };
}

/** Standings for every season with at least one race, newest first. */
export function allSeasonStandings(career: CareerState): SeasonStanding[] {
  const years = [...new Set((career.history ?? []).filter((r) => !isHeat(r)).map((r) => r.year))].sort((a, b) => b - a);
  return years.map((year) => seasonStandingsFor(career, year));
}
