import { BOT_KIT_COLORS, firstNamesFor, LAST_NAMES } from '../data/names';
import { athleteArchetype, athleteCountryCode, pickOpponents, pickRivalAthlete } from '../data/athletes';
import { COUNTRIES } from '../data/countries';
import { currentWorldRecordFor } from '../data/events';
import { DIFFICULTY_META, eventBaseSpeed, speedFactor, toGameTime } from './racePhysics';
import { fieldSizeForMeet } from './calendarEngine';
import type {
  BotArchetype,
  BotSpec,
  Difficulty,
  Division,
  EventDef,
  EventId,
  GhostSpec,
  Meet,
  RankId,
  RivalState,
} from '../types';
import { hashInt, mulberry32 } from '../utils/hash';
import { formatTime } from '../utils/format';
import { initialRivalTalk } from '../data/rivalry';

export const ARCHETYPE_META: Record<BotArchetype, { label: string; blurb: string }> = {
  FRONTRUNNER: { label: 'Frontrunner', blurb: 'Goes hard from the gun and dares the field to follow.' },
  SIT_KICK: { label: 'Sit-and-Kick', blurb: 'Conserves early, then explodes over the last lap.' },
  GRINDER: { label: 'Even-Split Grinder', blurb: 'Metronome splits. Never slows, never panics.' },
  RABBIT: { label: 'Rabbit / Pacer', blurb: 'Sets a blazing early tempo and hangs on for dear life.' },
  RIVAL: { label: 'Named Rival', blurb: 'Your personal nemesis. Remembers every matchup.' },
};

const HAIR_COLORS = ['#1C1917', '#3B2314', '#6B4423', '#A16207', '#D6A25E', '#111827', '#7C2D12'];

function personFromRng(rng: () => number, used: Set<string>, division: Division): { name: string; countryCode: string } {
  const firstNames = firstNamesFor(division);
  for (let attempt = 0; attempt < 30; attempt++) {
    const first = firstNames[Math.floor(rng() * firstNames.length)];
    const last = LAST_NAMES[Math.floor(rng() * LAST_NAMES.length)];
    const name = `${first} ${last}`;
    if (!used.has(name)) {
      used.add(name);
      const country = COUNTRIES[Math.floor(rng() * COUNTRIES.length)];
      return { name, countryCode: country.code };
    }
  }
  const fallback = `Runner ${used.size + 1}`;
  used.add(fallback);
  return { name: fallback, countryCode: 'USA' };
}

export function createRival(
  existingNames: string[],
  seed: number,
  sinceRank: RankId,
  division: Division = 'MALE',
): RivalState {
  const rng = mulberry32(seed);
  const used = new Set(existingNames);
  // Real athletes from the current level, with the player's gender, become named rivals.
  const real = pickRivalAthlete(sinceRank, division, existingNames, rng);
  let person: { name: string; countryCode: string };
  let archetype: BotArchetype;
  if (real) {
    used.add(real.name);
    person = { name: real.name, countryCode: athleteCountryCode(real.country) };
    archetype = athleteArchetype(real);
  } else {
    person = personFromRng(rng, used, division);
    const archetypes: BotArchetype[] = ['FRONTRUNNER', 'SIT_KICK', 'GRINDER'];
    archetype = archetypes[Math.floor(rng() * archetypes.length)];
  }
  const kit = BOT_KIT_COLORS[Math.floor(rng() * BOT_KIT_COLORS.length)];
  const id = `rival-${Math.floor(rng() * 1e9).toString(36)}-${sinceRank.toLowerCase()}`;
  return {
    id,
    name: person.name,
    countryCode: person.countryCode,
    archetype,
    colorPrimary: kit[0],
    colorSecondary: kit[1],
    wins: 0,
    losses: 0,
    sinceRank,
    seed,
    heat: 0,
    talk: initialRivalTalk({ id, seed }),
    talkTone: 'callout',
    lastMeet: null,
    payoffClaimed: false,
    rematches: 0,
  };
}

/**
 * World-record reference ghost: a slightly negative-split curve to the WR time.
 * `time` and the label are realistic seconds; the samples use the simulated
 * (fast) race clock so the ghost moves in step with the live race.
 */
export function buildWorldRecordGhost(
  event: EventDef,
  division: Division = 'MALE',
  recordTimes?: Partial<Record<EventId, number>>,
): GhostSpec {
  const wr = currentWorldRecordFor(event, division, recordTimes);
  const gameWr = toGameTime(event, wr, division);
  const samples: { t: number; s: number }[] = [];
  const step = 0.5;
  for (let t = 0; t < gameWr; t += step) {
    const u = t / gameWr;
    samples.push({ t, s: event.courseMeters * Math.pow(u, 1.04) });
  }
  samples.push({ t: gameWr, s: event.courseMeters });
  return {
    kind: 'WR',
    label: `WR ${formatTime(wr)}`,
    time: wr,
    samples,
    color: '#FFC53D',
  };
}

export function interpolateGhost(samples: { t: number; s: number }[], t: number): number {
  if (!samples.length) return 0;
  if (t <= samples[0].t) return samples[0].s;
  const last = samples[samples.length - 1];
  if (t >= last.t) return last.s;
  // Linear scan is fine: samples are short and sorted.
  let lo = 0;
  let hi = samples.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].t <= t) lo = mid;
    else hi = mid;
  }
  const a = samples[lo];
  const b = samples[hi];
  const span = b.t - a.t || 1;
  return a.s + ((b.s - a.s) * (t - a.t)) / span;
}

export interface CreateBotsArgs {
  event: EventDef;
  meet: Meet;
  fieldSize: number;
  rivals: RivalState[];
  difficulty: Difficulty;
  seed: number;
  excludeNames: string[];
  /** Competitive rank: decides which real-athlete pool the opponents come from. */
  rank: RankId;
  /** Player's country: the field mixes in runners from other nations. */
  homeCountryCode?: string;
  /** Tour division: the field matches the player's gender. */
  division: Division;
}

export interface CreateBotsResult {
  bots: BotSpec[];
  rivalBot: BotSpec | null;
}

const TRACK_LAT_MIN = 0.7;
const TRACK_LAT_MAX = 9.0;

export function createBots(args: CreateBotsArgs): CreateBotsResult {
  const { event, meet, fieldSize, rivals, difficulty, seed, rank } = args;
  const rng = mulberry32(seed ^ hashInt('bot-field', meet.id));
  const used = new Set(args.excludeNames);
  const diff = DIFFICULTY_META[difficulty];
  const vBase = eventBaseSpeed(event);
  const isXc = Boolean(event.isXc);
  const bots: BotSpec[] = [];
  let rivalBot: BotSpec | null = null;

  const rival = meet.rivalInField ? rivals.find((r) => r.id === meet.rivalId) ?? null : null;
  if (rival) {
    const power = meet.fieldPower + 6.5 + diff.botPower;
    rivalBot = {
      id: rival.id,
      name: rival.name,
      countryCode: rival.countryCode,
      archetype: 'RIVAL',
      power,
      v0: vBase * speedFactor(power),
      preferredLat: isXc ? 0.4 : 1.5,
      colorPrimary: rival.colorPrimary,
      colorSecondary: rival.colorSecondary,
      skinTone: Math.floor(rng() * 6),
      hairColor: HAIR_COLORS[Math.floor(rng() * HAIR_COLORS.length)],
      isRival: true,
      rivalId: rival.id,
      noiseSeed: Math.floor(rng() * 1e9),
    };
    bots.push(rivalBot);
    used.add(rival.name);
  }

  const archetypeCycle: BotArchetype[] = ['GRINDER', 'SIT_KICK', 'FRONTRUNNER', 'GRINDER', 'RABBIT', 'SIT_KICK', 'FRONTRUNNER', 'GRINDER', 'SIT_KICK', 'RABBIT', 'GRINDER'];
  const bias: Record<BotArchetype, number> = {
    FRONTRUNNER: 0.5,
    SIT_KICK: 1.5,
    GRINDER: 0,
    RABBIT: -1.5,
    RIVAL: 6.5,
  };
  const count = Math.max(0, fieldSize - 1);
  // Real athletes for this rank and event: the field is made of runners fans know.
  const realPool = pickOpponents(
    rank,
    event.id,
    `${meet.id}:${seed}`,
    count,
    args.homeCountryCode ?? 'USA',
    args.division,
  ).filter((a) => !used.has(a.name));
  let cycleIndex = Math.floor(rng() * archetypeCycle.length);
  for (let i = bots.length; i < count; i++) {
    const real = realPool.shift();
    let archetype: BotArchetype;
    if (real) {
      archetype = athleteArchetype(real);
    } else {
      archetype = archetypeCycle[cycleIndex % archetypeCycle.length];
      cycleIndex += 1 + (i % 2);
    }
    const person = real
      ? { name: real.name, countryCode: athleteCountryCode(real.country) }
      : personFromRng(rng, used, args.division);
    used.add(person.name);
    const spread = rng() * 11 - 5; // [-5, +6)
    const power = meet.fieldPower + diff.botPower + bias[archetype] + spread;
    const kit = BOT_KIT_COLORS[Math.floor(rng() * BOT_KIT_COLORS.length)];
    const laneSeed = (i * 1.37 + rng() * 0.9) % 1;
    const preferredLat = isXc
      ? -2.2 + rng() * 4.4
      : TRACK_LAT_MIN + 0.4 + laneSeed * (TRACK_LAT_MAX - TRACK_LAT_MIN - 1.0);
    bots.push({
      id: `bot-${i}-${Math.floor(rng() * 1e6).toString(36)}`,
      name: person.name,
      countryCode: person.countryCode,
      archetype,
      power,
      v0: vBase * speedFactor(power),
      preferredLat,
      colorPrimary: kit[0],
      colorSecondary: kit[1],
      skinTone: Math.floor(rng() * 6),
      hairColor: HAIR_COLORS[Math.floor(rng() * HAIR_COLORS.length)],
      isRival: false,
      noiseSeed: Math.floor(rng() * 1e9),
    });
  }

  return { bots, rivalBot };
}

export { fieldSizeForMeet };
