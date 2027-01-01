import { COACH_MAP } from '../data/coaches';
import { EVENTS } from '../data/events';
import { VENUE_MAP, resolveVenue } from '../data/venues';
import { countryName } from '../data/countries';
import type { CareerState, Meet, RaceMode, RaceSetup, SettingsState } from '../types';
import { hashInt } from '../utils/hash';
import { fieldSizeForMeet } from './calendarEngine';
import { effectiveStats, getGearTiersSnapshot } from './raceSetupHelpers';
import { createBots, buildWorldRecordGhost } from './aiBots';
import { createGhostSpecs } from './ghostFactory';

export function raceModeFor(eventId: Meet['eventId'], mode: Meet['mode']): RaceMode {
  const ev = EVENTS[eventId];
  if (mode === 'XC') return 'XC';
  if (ev.isSteeple && mode === 'OUTDOOR') return 'STEEPLE';
  if (mode === 'INDOOR') return 'INDOOR';
  return 'TRACK';
}

export function lightingFor(venueId: string, mode: RaceMode): RaceSetup['modeLighting'] {
  if (mode === 'XC') return 'DAY';
  if (mode === 'INDOOR') return 'NIGHT';
  if (venueId === 'tokyo') return 'TWILIGHT';
  if (venueId === 'rome' || venueId === 'sydney') return 'DUSK';
  if (venueId === 'paris' || venueId === 'london' || venueId === 'zurich') return 'NIGHT';
  return 'DAY';
}

export function buildRaceSetup(career: CareerState, meet: Meet, settings: SettingsState): RaceSetup {
  const event = EVENTS[meet.eventId];
  const venue = resolveVenue(VENUE_MAP[meet.venueId], career.profile.countryCode);
  const mode = raceModeFor(meet.eventId, meet.mode);
  const fieldSize = fieldSizeForMeet(meet, event);
  const seed = hashInt('race', career.year, career.week, meet.id, career.createdAt % 100000);
  const coach = COACH_MAP[career.coachId] ?? COACH_MAP.volunteer;
  const effStats = effectiveStats(career.stats, career.gear);
  const rivalState = meet.rivalId ? career.rivals.find((r) => r.id === meet.rivalId) ?? null : null;

  const { bots } = createBots({
    event,
    meet,
    fieldSize,
    rivals: career.rivals,
    difficulty: settings.difficulty,
    seed,
    excludeNames: [career.profile.name],
    rank: career.rank,
    homeCountryCode: career.profile.countryCode,
    division: career.profile.division,
  });

  const ghosts = createGhostSpecs(career, event);
  if (!ghosts.some((g) => g.kind === 'WR')) {
    ghosts.push(buildWorldRecordGhost(event, career.profile.division, career.worldRecordTimes));
  }

  return {
    meet,
    event,
    venue,
    weather: meet.weather,
    mode,
    year: career.year,
    week: career.week,
    playerName: career.profile.name,
    playerDivision: career.profile.division,
    playerCountryCode: career.profile.countryCode,
    playerCountry: countryName(career.profile.countryCode),
    playerFlag: '',
    playerStats: effStats,
    playerGear: career.gear,
    playerTiers: getGearTiersSnapshot(career.gear),
    playerInjury: career.activeInjury,
    playerAge: career.age,
    coachKickBonus: coach.kickBonus,
    rival: rivalState
      ? { id: rivalState.id, name: rivalState.name, archetype: rivalState.archetype, countryCode: rivalState.countryCode, talk: rivalState.talk ?? null }
      : null,
    bots,
    ghosts,
    difficulty: settings.difficulty,
    seed,
    modeLighting: lightingFor(meet.venueId, mode),
    olympicFinal: meet.stage === 'FINAL' && meet.olympic,
    firstRace: (career.careerRaces ?? 0) === 0,
  };
}

export function meetVenue(meet: Meet, homeCountryCode: string) {
  return resolveVenue(VENUE_MAP[meet.venueId], homeCountryCode);
}
