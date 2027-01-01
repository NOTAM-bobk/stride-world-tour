import type { BotArchetype, CareerState, EventId, RaceResultRow, RankId, RivalState, TeammateState } from '../types';
import { hashInt } from '../utils/hash';
import { initialRivalTalk } from '../data/rivalry';

/** What the popup knows about an opponent when the player links with them. */
export interface RunnerLinkInput {
  result: RaceResultRow;
  archetype: BotArchetype;
  sinceRank: RankId;
  year: number;
  week: number;
  venueId: string;
  eventId: EventId;
  /** True when the player finished ahead of this runner in the race. */
  playerBeat: boolean;
}

export interface RunnerLinkResult {
  career: CareerState;
  error: string | null;
  message: string | null;
}

function slugName(name: string): string {
  const slug = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'runner';
}

/** Rivals and teammates keep one of the four racing styles, never RIVAL. */
function racingArchetype(archetype: BotArchetype): Exclude<BotArchetype, 'RIVAL'> {
  return archetype === 'RIVAL' ? 'GRINDER' : archetype;
}

function sameName(person: { name: string }, name: string): boolean {
  return person.name.trim().toLowerCase() === name.trim().toLowerCase();
}

/** Turn an opponent from the results list into a named rival. */
export function makeRivalFromRunner(career: CareerState, input: RunnerLinkInput): RunnerLinkResult {
  const { result } = input;
  const rivals = career.rivals ?? [];
  if (rivals.some((r) => sameName(r, result.name))) {
    return { career, error: `${result.name} is already your rival.`, message: null };
  }
  const seed = hashInt('player-rival', result.name, result.countryCode);
  const id = `rival-${slugName(result.name)}-${(seed % 46656).toString(36)}`;
  const rival: RivalState = {
    id,
    name: result.name,
    countryCode: result.countryCode,
    archetype: racingArchetype(input.archetype),
    colorPrimary: result.colorPrimary,
    colorSecondary: result.colorSecondary,
    wins: input.playerBeat ? 1 : 0,
    losses: input.playerBeat ? 0 : 1,
    sinceRank: input.sinceRank,
    seed,
    heat: 10,
    talk: initialRivalTalk({ id, seed }),
    talkTone: 'callout',
    lastMeet: { venueId: input.venueId, eventId: input.eventId, year: input.year, week: input.week },
    payoffClaimed: false,
    rematches: 0,
  };
  const next: CareerState = {
    ...career,
    rivals: [...rivals, rival],
    teammates: (career.teammates ?? []).filter((t) => !sameName(t, result.name)),
  };
  return { career: next, error: null, message: `${result.name} is now your rival. Rematch them from Team > Rivals.` };
}

/** Add an opponent from the results list to your team as a teammate. */
export function teamUpWithRunner(career: CareerState, input: RunnerLinkInput): RunnerLinkResult {
  const { result } = input;
  const teammates = career.teammates ?? [];
  if (teammates.some((t) => sameName(t, result.name))) {
    return { career, error: `${result.name} is already on your team.`, message: null };
  }
  const seed = hashInt('player-teammate', result.name, result.countryCode);
  const id = `mate-${slugName(result.name)}-${(seed % 46656).toString(36)}`;
  const teammate: TeammateState = {
    id,
    name: result.name,
    countryCode: result.countryCode,
    archetype: racingArchetype(input.archetype),
    colorPrimary: result.colorPrimary,
    colorSecondary: result.colorSecondary,
    sinceRank: input.sinceRank,
    sinceYear: input.year,
    sinceWeek: input.week,
  };
  const next: CareerState = {
    ...career,
    rivals: (career.rivals ?? []).filter((r) => !sameName(r, result.name)),
    teammates: [...teammates, teammate],
  };
  return { career: next, error: null, message: `${result.name} is now your teammate.` };
}
