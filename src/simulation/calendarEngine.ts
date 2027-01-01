import { EVENTS, EVENT_ORDER, currentWorldRecordFor } from '../data/events';
import { RANKS, RANK_ORDER } from '../data/ranks';
import { VENUES, VENUE_MAP } from '../data/venues';
import { SPONSOR_MAP } from '../data/sponsors';
import type {
  CareerState,
  Division,
  EventDef,
  EventId,
  Meet,
  MeetDifficulty,
  OlympicFinalPending,
  RankDef,
  RankId,
  RivalState,
  Season,
  VenueDef,
  VenueMode,
  Weather,
  WeatherKind,
} from '../types';
import { hashInt, mulberry32, roundTo } from '../utils/hash';
import { formatTime } from '../utils/format';
import { CLOUDINESS } from './racePhysics';

/* ----------------------------- Calendar ----------------------------- */

export function seasonForWeek(week: number): Season {
  const w = ((Math.round(week) - 1) % 52 + 52) % 52 + 1;
  if (w <= 14) return 'XC';
  if (w <= 18) return 'BREAK';
  if (w <= 32) return 'INDOOR';
  if (w <= 48) return 'OUTDOOR';
  return 'BREAK';
}

export const SEASON_META: Record<Season, { label: string; phase: string; color: string; icon: string }> = {
  XC: { label: 'Cross Country', phase: 'Fall Cross Country', color: '#4FBF83', icon: 'mountain' },
  BREAK: { label: 'Off-Season', phase: 'Transition & Recovery', color: '#94A3B8', icon: 'moon' },
  INDOOR: { label: 'Indoor Track', phase: 'Winter Indoor Track', color: '#45D6C4', icon: 'arena' },
  OUTDOOR: { label: 'Outdoor Track', phase: 'Spring & Summer Track', color: '#E8552F', icon: 'sun' },
};

export function phaseLabelForWeek(week: number): string {
  if (week >= 49) return 'Year-End Break & Awards';
  if (week >= 15 && week <= 18) return 'Winter Bridge';
  return SEASON_META[seasonForWeek(week)].phase;
}

export function seasonRangeLabel(week: number): string {
  if (week <= 14) return 'Weeks 1–14';
  if (week <= 18) return 'Weeks 15–18';
  if (week <= 32) return 'Weeks 19–32';
  if (week <= 48) return 'Weeks 33–48';
  return 'Weeks 49–52';
}

export function modeForSeason(season: Season): VenueMode | null {
  if (season === 'XC') return 'XC';
  if (season === 'INDOOR') return 'INDOOR';
  if (season === 'OUTDOOR') return 'OUTDOOR';
  return null;
}

export function isChampionshipWeek(week: number): boolean {
  return week === 14 || week === 32 || week === 48;
}

export function isOlympicYear(year: number): boolean {
  return year > 0 && year % 4 === 0;
}

export function nextOlympicYear(year: number): number {
  return Math.floor(year / 4) * 4 + 4;
}

export function olympicCountdownWeeks(career: Pick<CareerState, 'year' | 'week'>): number {
  const target = nextOlympicYear(career.year);
  const weeks = (target - career.year) * 52 + 48 - career.week;
  return Math.max(0, weeks);
}

export function rankByIndex(index: number): RankDef {
  return RANKS[RANK_ORDER[Math.max(0, Math.min(RANK_ORDER.length - 1, index))]];
}

/* ------------------------------ Weather ------------------------------ */

interface WeatherDef {
  label: string;
  icon: string;
  tempAdj: number;
  wind: Weather['wind'];
  windKph: [number, number];
  rain: number;
  heat: number;
}

const WEATHER_DEFS: Record<WeatherKind, WeatherDef> = {
  CLEAR: { label: 'Clear skies', icon: 'sun', tempAdj: 0, wind: 'CALM', windKph: [3, 9], rain: 0, heat: 0 },
  WARM: { label: 'Warm & still', icon: 'sun', tempAdj: 3, wind: 'CALM', windKph: [2, 6], rain: 0, heat: 0.2 },
  HOT: { label: 'Hot & sunny', icon: 'thermo', tempAdj: 8, wind: 'CALM', windKph: [2, 8], rain: 0, heat: 0.85 },
  COOL: { label: 'Cool breeze', icon: 'cloud', tempAdj: -5, wind: 'CALM', windKph: [4, 12], rain: 0, heat: 0 },
  RAIN: { label: 'Light rain', icon: 'rain', tempAdj: -3, wind: 'CROSS', windKph: [8, 16], rain: 0.8, heat: 0 },
  HEADWIND: { label: 'Headwind down the home straight', icon: 'wind', tempAdj: -1, wind: 'HEAD', windKph: [16, 30], rain: 0, heat: 0 },
  TAILWIND: { label: 'Tailwind down the home straight', icon: 'wind', tempAdj: 1, wind: 'TAIL', windKph: [14, 26], rain: 0, heat: 0 },
  HUMID: { label: 'Hot & humid', icon: 'humid', tempAdj: 6, wind: 'CALM', windKph: [3, 9], rain: 0, heat: 0.5 },
  OVERCAST: { label: 'Overcast skies', icon: 'cloud', tempAdj: -2, wind: 'CALM', windKph: [5, 14], rain: 0, heat: 0 },
  STORM: { label: 'Wind & rainstorm', icon: 'rain', tempAdj: -4, wind: 'HEAD', windKph: [22, 40], rain: 1, heat: 0 },
};

/**
 * Seasonal weather weights. Each venue offers its own climate list; the
 * season decides which of those skies are common (autumn cross country is
 * cool, grey and wet; spring/summer track is warm with building storms).
 */
const SEASON_WEATHER_WEIGHT: Record<Exclude<Season, 'BREAK'>, Partial<Record<WeatherKind, number>>> = {
  XC: { CLEAR: 1.0, WARM: 0.5, HOT: 0.05, COOL: 3.2, RAIN: 2.4, OVERCAST: 3.4, HEADWIND: 1.4, TAILWIND: 0.6, HUMID: 0.3, STORM: 0.8 },
  INDOOR: { CLEAR: 1, WARM: 1, HOT: 1, COOL: 1, HUMID: 1, RAIN: 1 },
  OUTDOOR: { CLEAR: 2.4, WARM: 2.8, HOT: 1.6, COOL: 0.3, RAIN: 0.8, OVERCAST: 0.6, HEADWIND: 0.6, TAILWIND: 0.8, HUMID: 1.5, STORM: 0.5 },
};

function pickSeasonalKind(venue: VenueDef, season: Season, rng: () => number): WeatherKind {
  const seasonKey = (season === 'BREAK' ? 'XC' : season) as Exclude<Season, 'BREAK'>;
  const weights = SEASON_WEATHER_WEIGHT[seasonKey];
  const pool = new Set<WeatherKind>(venue.weather);
  // Outdoor meets can always turn overcast; rainy venues can also storm.
  if (venue.weather.length > 0) pool.add('OVERCAST');
  if (venue.weather.includes('RAIN')) pool.add('STORM');
  const entries = [...pool].map((kind) => ({ kind, weight: weights[kind] ?? 0.15 }));
  const total = entries.reduce((sum, e) => sum + e.weight, 0);
  let roll = rng() * (total || 1);
  for (const e of entries) {
    roll -= e.weight;
    if (roll <= 0) return e.kind;
  }
  return entries[entries.length - 1]?.kind ?? venue.weather[0];
}

const CLIMATE_BASE: Record<VenueDef['climate'], number> = {
  TEMPERATE: 15,
  WARM: 20,
  HOT: 27,
  COOL: 10,
  HIGH_ALT: 19,
  TROPICAL: 24,
  HUMID: 24,
};

export const INDOOR_WEATHER: Weather = {
  kind: 'CLEAR',
  label: 'Climate controlled arena',
  icon: 'arena',
  tempC: 21,
  windKph: 0,
  wind: 'CALM',
  rain: 0,
  heat: 0,
  cloud: 0,
};

export function generateWeather(venue: VenueDef, mode: VenueMode, year: number, week: number): Weather {
  if (mode === 'INDOOR') return { ...INDOOR_WEATHER };
  const rng = mulberry32(hashInt('weather', venue.id, year, week));
  const season = seasonForWeek(week);
  const kind = pickSeasonalKind(venue, season, rng);
  const def = WEATHER_DEFS[kind];
  const seasonShift: Record<Season, number> = { XC: -2, INDOOR: -10, OUTDOOR: 4, BREAK: -6 };
  const southern = venue.lat < 0 ? -1 : 1;
  const base = CLIMATE_BASE[venue.climate] + seasonShift[season] * southern;
  const jitter = Math.round((rng() - 0.5) * 5);
  const tempC = Math.round(base + def.tempAdj + jitter);
  const windKph = Math.round(def.windKph[0] + rng() * (def.windKph[1] - def.windKph[0]));
  return {
    kind,
    label: def.label,
    icon: def.icon,
    tempC,
    windKph,
    wind: def.wind,
    rain: def.rain,
    heat: def.heat,
    cloud: CLOUDINESS[kind] ?? 0,
  };
}

/* --------------------------- Meet difficulty --------------------------- */

export const MEET_DIFFICULTY_ORDER: MeetDifficulty[] = ['EASY', 'NORMAL', 'HARD', 'VERY_HARD'];

export const MEET_DIFFICULTY_META: Record<
  MeetDifficulty,
  { label: string; short: string; blurb: string; powerDelta: number; rewardMul: number; color: string; tone: string }
> = {
  EASY: {
    label: 'Easy',
    short: 'EASY',
    blurb: 'A softer field. Good for a confidence win or a fast time.',
    powerDelta: -5.5,
    rewardMul: 0.85,
    color: '#C6F135',
    tone: 'bg-lime/15 text-lime',
  },
  NORMAL: {
    label: 'Normal',
    short: 'NORMAL',
    blurb: 'A balanced field that matches your level.',
    powerDelta: 0,
    rewardMul: 1,
    color: '#45D6C4',
    tone: 'bg-cyan/15 text-cyan',
  },
  HARD: {
    label: 'Hard',
    short: 'HARD',
    blurb: 'A strong field. You need fitness and smart pacing.',
    powerDelta: 4,
    rewardMul: 1.2,
    color: '#FFC53D',
    tone: 'bg-gold/20 text-gold',
  },
  VERY_HARD: {
    label: 'Very Hard',
    short: 'VERY HARD',
    blurb: 'An elite field. Big rewards for a brave race.',
    powerDelta: 8,
    rewardMul: 1.45,
    color: '#E8552F',
    tone: 'bg-flame/20 text-flame-400',
  },
};

/** Deterministic difficulty for a meet: same calendar week always gives the same tier. */
export function difficultyForMeet(args: {
  year: number;
  week: number;
  venueId: string;
  eventId: EventId;
  stage: Meet['stage'];
  championship: boolean;
}): MeetDifficulty {
  if (args.championship) return args.stage === 'HEAT' ? 'HARD' : 'VERY_HARD';
  const roll = hashInt('meet-difficulty', args.year, args.week, args.venueId, args.eventId, args.stage) % 100;
  if (args.venueId === 'local') {
    if (roll < 42) return 'EASY';
    if (roll < 90) return 'NORMAL';
    if (roll < 98) return 'HARD';
    return 'VERY_HARD';
  }
  if (roll < 24) return 'EASY';
  if (roll < 62) return 'NORMAL';
  if (roll < 88) return 'HARD';
  return 'VERY_HARD';
}

export function meetDifficulty(meet: Meet): MeetDifficulty {
  return meet.difficulty ?? 'NORMAL';
}

/* ----------------------------- Meet engine ----------------------------- */

export function travelCostFor(venue: VenueDef, rank: RankDef, sponsorId: string | null): number {
  if (rank.index === 0 || venue.travelCost <= 0) return 0;
  const sponsor = sponsorId ? SPONSOR_MAP[sponsorId] : null;
  const raw = venue.travelCost * rank.travelDiscount * (sponsor?.discount ?? 1);
  return roundTo(raw, 5);
}

export function fieldSizeForMeet(meet: Meet, event: EventDef): number {
  if (meet.stage === 'FINAL') return Math.min(8, Math.max(6, event.fieldSize));
  if (meet.stage === 'HEAT') return 12;
  if (meet.championship) return Math.min(12, event.fieldSize + 2);
  return event.fieldSize;
}

export function championshipNameFor(rankId: RankId, season: Season, year: number): string {
  const rank = RANKS[rankId];
  if (rankId === 'OLYMPICS') {
    if (season === 'OUTDOOR' && isOlympicYear(year)) return 'Olympic Games';
    if (season === 'XC') return 'World Cross Country';
    return 'World Tour Finals';
  }
  if (season === 'XC' && rankId === 'WORLDS') return 'World Cross Country';
  return rank.championshipName;
}

export function championshipEventFor(rankId: RankId, season: Exclude<Season, 'BREAK'>): EventId {
  return RANKS[rankId].championshipEvents[season];
}

function rivalsEligibleFor(career: CareerState, rank: RankDef): RivalState[] {
  return career.rivals.filter((r) => RANKS[r.sinceRank].index <= rank.index);
}

function rivalFor(career: CareerState, rank: RankDef, salt: string, chancePct = 100): RivalState | null {
  const eligible = rivalsEligibleFor(career, rank);
  if (!eligible.length) return null;
  const h = hashInt('rival-in-field', career.year, career.week, salt, rank.id);
  if (h % 100 >= chancePct) return null;
  return eligible[h % eligible.length];
}

interface MakeMeetArgs {
  year: number;
  week: number;
  venue: VenueDef;
  eventId: EventId;
  name: string;
  subtitle: string;
  season: Season;
  mode: VenueMode;
  rank: RankDef;
  championship: boolean;
  olympic: boolean;
  stage: Meet['stage'];
  sponsorId: string | null;
  fieldPower: number;
  rivalId: string | null;
  travelOverride?: number;
  rematch?: boolean;
}

function makeMeet(a: MakeMeetArgs): Meet {
  const weather = generateWeather(a.venue, a.mode, a.year, a.week);
  const difficulty = difficultyForMeet({
    year: a.year,
    week: a.week,
    venueId: a.venue.id,
    eventId: a.eventId,
    stage: a.stage,
    championship: a.championship,
  });
  const diffMeta = MEET_DIFFICULTY_META[difficulty];
  let purse = a.venue.purse * (a.championship ? 2 : 1) * diffMeta.rewardMul;
  let xp = a.venue.xpMultiplier * (a.championship ? 1.5 : 1) * diffMeta.rewardMul;
  if (a.stage === 'HEAT') {
    purse *= 0.35;
    xp *= 0.75;
  } else if (a.stage === 'FINAL') {
    purse *= 2.5;
    xp *= 1.25;
  }
  const travel = a.travelOverride ?? travelCostFor(a.venue, a.rank, a.sponsorId);
  return {
    id: `${a.year}-${a.week}-${a.venue.id}-${a.eventId}${a.stage === 'MAIN' ? '' : `-${a.stage}`}`,
    year: a.year,
    week: a.week,
    venueId: a.venue.id,
    eventId: a.eventId,
    name: a.name,
    subtitle: a.subtitle,
    season: a.season,
    mode: a.mode,
    championship: a.championship,
    olympic: a.olympic,
    stage: a.stage,
    travelCost: travel,
    purse: Math.round(purse),
    xpMultiplier: Math.round(xp * 100) / 100,
    weather,
    difficulty,
    fieldPower: a.fieldPower + diffMeta.powerDelta,
    rivalInField: a.rivalId !== null,
    rivalId: a.rivalId,
    ...(a.rematch ? { rematch: true } : {}),
  };
}

/**
 * Builds the meets available in the career's current week.
 * - Regular weeks: every unlocked venue that supports the season's surface,
 *   each hosting up to two rotating events.
 * - Championship weeks (14, 32, 48): a single high-stakes championship at the
 *   rank's flagship venue. Olympic year outdoor finals start with a heat.
 */
export function generateWeekMeets(career: CareerState): Meet[] {
  const { year, week } = career;
  const season = seasonForWeek(week);
  const mode = modeForSeason(season);
  if (!mode) return [];
  const rank = RANKS[career.rank];
  const sponsorId = career.sponsor?.id ?? null;

  if (isChampionshipWeek(week)) {
    const seasonKey = season as Exclude<Season, 'BREAK'>;
    const venue = VENUE_MAP[rank.championshipVenueId];
    const eventId = championshipEventFor(career.rank, seasonKey);
    const olympic = career.rank === 'OLYMPICS' && season === 'OUTDOOR' && isOlympicYear(year);
    const rival = rivalFor(career, rank, `championship-${seasonKey}`);
    if (olympic) {
      return [
        makeMeet({
          year,
          week,
          venue,
          eventId,
          name: 'Olympic Games',
          subtitle: 'Round 1 heat — top 6 advance to the medal final',
          season,
          mode,
          rank,
          championship: true,
          olympic: true,
          stage: 'HEAT',
          sponsorId,
          fieldPower: rank.basePower + 2,
          rivalId: rival?.id ?? null,
        }),
      ];
    }
    const name = championshipNameFor(career.rank, season, year);
    const subtitleBySeason: Record<Exclude<Season, 'BREAK'>, string> = {
      XC: `Championship cross country — ${venue.city}`,
      INDOOR: `Championship indoor final — ${venue.city}`,
      OUTDOOR: `Championship final — ${venue.city}`,
    };
    return [
      makeMeet({
        year,
        week,
        venue,
        eventId,
        name,
        subtitle: subtitleBySeason[seasonKey],
        season,
        mode,
        rank,
        championship: true,
        olympic: false,
        stage: 'MAIN',
        sponsorId,
        fieldPower: rank.basePower + 3 + Math.floor((venue.xpMultiplier - 1) * 4),
        rivalId: rival?.id ?? null,
      }),
    ];
  }

  const meets: Meet[] = [];
  for (const venue of VENUES) {
    if (venue.rankMin > rank.index) continue;
    if (!venue.modes.includes(mode)) continue;
    // Rotate destinations week to week (the hometown meet always runs).
    if (venue.id !== 'local' && hashInt('venue-week', year, week, venue.id) % 100 >= 55) continue;
    const events = EVENT_ORDER.filter(
      (id) => EVENTS[id].surfaces.includes(mode) && EVENTS[id].rankMin <= rank.index,
    );
    if (!events.length) continue;
    const h = hashInt('week-meets', year, week, venue.id, career.rank);
    const count = events.length >= 2 && ((h >>> 11) % 100) < 62 ? 2 : 1;
    const used = new Set<EventId>();
    const step = 1 + ((h >>> 5) % Math.max(1, events.length - 1));
    for (let k = 0; k < count; k++) {
      let idx = (h + k * step) % events.length;
      let eventId = events[idx];
      if (used.has(eventId)) {
        idx = (idx + 1) % events.length;
        eventId = events[idx];
      }
      used.add(eventId);
      const ev = EVENTS[eventId];
      const rival = rivalFor(career, rank, `${venue.id}-${eventId}`, 58);
      meets.push(
        makeMeet({
          year,
          week,
          venue,
          eventId,
          name: `${venue.name} ${ev.shortName}`,
          subtitle: `${ev.tag} meet — ${venue.city}`,
          season,
          mode,
          rank,
          championship: false,
          olympic: false,
          stage: 'MAIN',
          sponsorId,
          fieldPower: rank.basePower + Math.round((venue.xpMultiplier - 1) * 6),
          rivalId: rival?.id ?? null,
        }),
      );
    }
  }
  // Keep the weekly slate readable on the globe, list and mobile dock.
  // The hometown meet always stays; other stops rotate by a week-seeded hash.
  const MAX_WEEKLY_MEETS = 9;
  if (meets.length > MAX_WEEKLY_MEETS) {
    const keep = new Set<string>();
    for (const m of meets) if (m.venueId === 'local') keep.add(m.id);
    const scored = meets
      .filter((m) => !keep.has(m.id))
      .map((m) => ({ m, score: hashInt('meet-cap', year, week, career.rank, m.id) }))
      .sort((a, b) => a.score - b.score || a.m.id.localeCompare(b.m.id));
    for (const { m } of scored) {
      if (keep.size >= MAX_WEEKLY_MEETS) break;
      keep.add(m.id);
    }
    return meets.filter((m) => keep.has(m.id));
  }
  return meets;
}

export function buildOlympicFinalMeet(career: CareerState, pending: OlympicFinalPending): Meet {
  const venue = VENUE_MAP[pending.venueId] ?? VENUE_MAP.tokyo;
  const rank = RANKS[career.rank];
  const rival = rivalFor(career, rank, 'olympic-final');
  return makeMeet({
    year: pending.year,
    week: pending.week,
    venue,
    eventId: pending.eventId,
    name: 'Olympic Games',
    subtitle: 'Medal final — the whole world is watching',
    season: 'OUTDOOR',
    mode: 'OUTDOOR',
    rank,
    championship: true,
    olympic: true,
    stage: 'FINAL',
    sponsorId: career.sponsor?.id ?? null,
    fieldPower: rank.basePower + 5,
    rivalId: rival?.id ?? null,
    travelOverride: 0,
  });
}

export function pendingFinalMeetId(year: number, week: number, venueId: string, eventId: EventId): string {
  return `${year}-${week}-${venueId}-${eventId}-FINAL`;
}

/**
 * Build a rival rematch for the current week. It uses the same venue and
 * event as the last meeting when they still fit the season, and travel is
 * covered by the rivalry. Rematches are open even after you already raced
 * this week (one per week). Returns null during the break or if the rival
 * is unknown.
 */
export function buildRematchMeet(
  career: CareerState,
  rivalId: string,
  source?: { venueId?: string; eventId?: EventId },
): Meet | null {
  const rival = career.rivals.find((r) => r.id === rivalId);
  if (!rival) return null;
  const season = seasonForWeek(career.week);
  if (season === 'BREAK') return null;
  const mode = modeForSeason(season);
  if (!mode) return null;
  const rank = RANKS[career.rank];
  let venue = VENUE_MAP[source?.venueId ?? rival.lastMeet?.venueId ?? 'local'] ?? VENUE_MAP.local;
  if (venue.rankMin > rank.index) venue = VENUE_MAP.local;
  const preferred = source?.eventId ?? rival.lastMeet?.eventId;
  let eventId: EventId | null = null;
  if (preferred && EVENTS[preferred].surfaces.includes(mode) && EVENTS[preferred].rankMin <= rank.index) {
    eventId = preferred;
  }
  if (!eventId) {
    const champ = championshipEventFor(career.rank, season as Exclude<Season, 'BREAK'>);
    if (EVENTS[champ].rankMin <= rank.index) eventId = champ;
  }
  if (!eventId) {
    eventId = EVENT_ORDER.find((id) => EVENTS[id].surfaces.includes(mode) && EVENTS[id].rankMin <= rank.index) ?? null;
  }
  if (!eventId) return null;
  const ev = EVENTS[eventId];
  const base = makeMeet({
    year: career.year,
    week: career.week,
    venue,
    eventId,
    name: `${rival.name} Rematch`,
    subtitle: `Rivalry rematch — ${ev.shortName} · ${venue.city}`,
    season,
    mode,
    rank,
    championship: false,
    olympic: false,
    stage: 'MAIN',
    sponsorId: career.sponsor?.id ?? null,
    fieldPower: rank.basePower + 2,
    rivalId: rival.id,
    travelOverride: 0,
    rematch: true,
  });
  // Unique id so a rematch never collides with the earlier meet in the week.
  return { ...base, id: `${base.id}-REMATCH-${rival.id}` };
}

export interface EntryCheck {
  ok: boolean;
  reason: string | null;
}

export function studentEligible(career: CareerState): boolean {
  return !RANKS[career.rank].student || career.weeksSinceClass < 4;
}

export function canEnterMeet(career: CareerState, meet: Meet): EntryCheck {
  if (career.retired) return { ok: false, reason: 'This career is complete' };
  const rank = RANKS[career.rank];
  const venue = VENUE_MAP[meet.venueId];
  const isFinal = meet.stage === 'FINAL';
  if (isFinal) {
    if (!career.pendingOlympicFinal || career.pendingOlympicFinal.meetId !== meet.id) {
      return { ok: false, reason: 'Win your heat to unlock the final' };
    }
  } else if (meet.rematch) {
    if ((career.weekly.rematches ?? 0) >= 1) {
      return { ok: false, reason: 'One rival rematch per week — advance the week for another' };
    }
  }
  // Meets stay open all week: another race costs energy like the first one,
  // so the energy check below is what limits how often you can line up.
  if (rank.index < venue.rankMin) {
    return { ok: false, reason: `Requires ${rankByIndex(venue.rankMin).name}` };
  }
  if (!studentEligible(career)) {
    return { ok: false, reason: 'Academic warning — attend a class to restore eligibility' };
  }
  if (!isFinal && career.energy < 12) {
    return { ok: false, reason: 'Too tired to race — rest first' };
  }
  if (meet.travelCost > 0 && meet.travelCost > career.money) {
    return { ok: false, reason: `Need $${Math.ceil(meet.travelCost - career.money)} more for travel` };
  }
  return { ok: true, reason: null };
}

/** Human-readable label for the next championship, for the hub countdown. */
export function nextChampionshipInfo(career: Pick<CareerState, 'week' | 'rank' | 'year'>): { week: number; label: string; weeksAway: number } {
  const weeks = [14, 32, 48];
  const next = weeks.find((w) => w >= career.week);
  if (next !== undefined) {
    const season = next === 14 ? 'XC' : next === 32 ? 'INDOOR' : 'OUTDOOR';
    return { week: next, label: championshipNameFor(career.rank, season, career.year), weeksAway: next - career.week };
  }
  return {
    week: 14,
    label: championshipNameFor(career.rank, 'XC', career.year + 1),
    weeksAway: 52 - career.week + 14,
  };
}

export interface ScheduleWeek {
  year: number;
  week: number;
  /** 0 = current week, 1 = next week, ... */
  offset: number;
  season: Season;
  phase: string;
  isCurrent: boolean;
  isChampionship: boolean;
  isOlympic: boolean;
  isBreak: boolean;
  meets: Meet[];
}

/**
 * Preview of the upcoming weeks (current week first) with every scheduled
 * meet, weather and difficulty. Uses the same deterministic generator as
 * the live calendar, so the preview matches what will run each week.
 */
export function buildSeasonSchedule(career: CareerState, weeksAhead = 18): ScheduleWeek[] {
  const out: ScheduleWeek[] = [];
  const span = Math.max(1, Math.min(52, Math.round(weeksAhead)));
  for (let offset = 0; offset < span; offset++) {
    const abs = (career.year - 1) * 52 + (career.week - 1) + offset;
    const year = Math.floor(abs / 52) + 1;
    const week = (abs % 52) + 1;
    const season = seasonForWeek(week);
    let meets: Meet[];
    if (offset === 0) {
      meets = generateWeekMeets(career);
      if (career.pendingOlympicFinal) {
        const finalMeet = buildOlympicFinalMeet(career, career.pendingOlympicFinal);
        if (!meets.some((m) => m.id === finalMeet.id)) meets = [finalMeet, ...meets];
      }
    } else {
      meets = generateWeekMeets({ ...career, year, week });
    }
    out.push({
      year,
      week,
      offset,
      season,
      phase: phaseLabelForWeek(week),
      isCurrent: offset === 0,
      isChampionship: isChampionshipWeek(week),
      isOlympic: isChampionshipWeek(week) && career.rank === 'OLYMPICS' && season === 'OUTDOOR' && isOlympicYear(year),
      isBreak: season === 'BREAK',
      meets,
    });
  }
  return out;
}

/** Label and countdown for the next season/phase change (e.g. "Winter Indoor Track in 3 weeks"). */
export function nextSeasonChangeInfo(career: Pick<CareerState, 'year' | 'week'>): {
  label: string;
  weeksAway: number;
  week: number;
  year: number;
} {
  const current = phaseLabelForWeek(career.week);
  for (let offset = 1; offset <= 52; offset++) {
    const abs = (career.year - 1) * 52 + (career.week - 1) + offset;
    const year = Math.floor(abs / 52) + 1;
    const week = (abs % 52) + 1;
    const label = phaseLabelForWeek(week);
    if (label !== current) return { label, weeksAway: offset, week, year };
  }
  return { label: current, weeksAway: 0, week: career.week, year: career.year };
}

export interface DefaultMeetPick {
  meet: Meet | null;
  ok: boolean;
  reason: string | null;
}

/**
 * The race that the one-click Race buttons start: the first meet you can
 * enter this week (or the pending Olympic final). If none is open, returns
 * the first meet plus the reason why it is blocked.
 */
export function defaultMeetFor(career: CareerState): DefaultMeetPick {
  const meets: Meet[] = [];
  if (career.pendingOlympicFinal) {
    meets.push(buildOlympicFinalMeet(career, career.pendingOlympicFinal));
  }
  for (const m of generateWeekMeets(career)) {
    if (!meets.some((x) => x.id === m.id)) meets.push(m);
  }
  for (const m of meets) {
    const check = canEnterMeet(career, m);
    if (check.ok) return { meet: m, ok: true, reason: null };
  }
  const first = meets[0] ?? null;
  if (!first) return { meet: null, ok: false, reason: 'No meets this week — advance the week or check the calendar.' };
  return { meet: first, ok: false, reason: canEnterMeet(career, first).reason ?? 'No meet is open right now.' };
}

/** A friendly reference for the current world record of an event. */
export function formatWorldRecord(
  event: EventDef,
  division: Division = 'MALE',
  recordTimes?: Partial<Record<EventId, number>>,
): string {
  return formatTime(currentWorldRecordFor(event, division, recordTimes));
}
