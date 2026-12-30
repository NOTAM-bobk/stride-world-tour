import { EVENTS } from '../data/events'
import { RANKS, nextRank, rankIndex } from '../data/ranks'
import { VENUE_BY_ID } from '../data/venues'
import type {
  AthleteState,
  EventId,
  GearSlot,
  OfficialMeet,
  RankId,
  RunnerStats,
  Season,
  StatKey,
} from '../types'
import { seasonForWeek, seasonName } from './format'

const INDOOR_EVENTS: EventId[] = ['800m', '1500m', '400m', '1500m']
const OUTDOOR_EVENTS: EventId[] = [
  '800m',
  '1500m',
  '3000m_SC',
  '5000m',
  '10000m',
  '1500m',
  '800m',
  '5000m',
]

const VENUE_POOLS_BY_TIER: Record<number, string[]> = {
  1: ['local-field'],
  2: ['eugene', 'local-field'],
  3: ['eugene', 'oslo', 'sydney'],
  4: ['london', 'stockholm', 'rome', 'oslo'],
  5: ['london', 'stockholm', 'rome', 'oslo', 'eugene'],
  6: ['paris', 'zurich', 'tokyo', 'london'],
  7: ['paris', 'tokyo', 'london', 'zurich'],
}

export function pickOfficialEvent(rankTier: number, week: number): EventId {
  const season = seasonForWeek(week)
  if (season === 'XC') {
    if (rankTier <= 2) return 'XC_5K'
    if (rankTier === 3) return 'XC_8K'
    return 'XC_10K'
  }
  if (season === 'BREAK') {
    return week <= 18 ? '1500m' : '5000m'
  }
  if (season === 'INDOOR') {
    return INDOOR_EVENTS[(week - 19) % INDOOR_EVENTS.length]
  }
  // Championship weeks put the whole season on one final.
  if (week >= 45 && rankTier >= 5) return '1500m'
  return OUTDOOR_EVENTS[(week - 33) % OUTDOOR_EVENTS.length]
}

function pickVenueId(rankTier: number, eventId: EventId, week: number): string {
  const event = EVENTS[eventId]
  if (event.surface === 'grass') {
    if (rankTier === 1) return 'local-field'
    if (rankTier === 2) return 'boston'
    return week % 2 === 0 ? 'nairobi' : 'boston'
  }
  const pool = VENUE_POOLS_BY_TIER[rankTier] ?? VENUE_POOLS_BY_TIER[1]
  if (rankTier === 2 && (week === 1 || week === 15)) return 'local-field'
  const offset = Math.floor((week - 1) / 3)
  return pool[offset % pool.length]
}

function officialMeetName(rank: RankId, season: Season, eventId: EventId, venueId: string, week: number): string {
  const event = EVENTS[eventId]
  const venue = VENUE_BY_ID[venueId]
  if (week >= 45 && season === 'OUTDOOR') {
    if (rank === 'OLYMPICS') return 'Olympic Games Final'
    if (rank === 'WORLDS') return 'World Championships Final'
    if (rank === 'TRIALS') return 'National Trials Final'
    if (rank === 'COLLEGE') return 'NCAA Championships'
    if (rank === 'HS_VARSITY') return 'State Championships'
  }
  if (event.surface === 'grass' && venueId === 'local-field') return 'Riverside Home Cross Country Meet'
  if (event.surface === 'grass' && venueId === 'nairobi') return 'Nairobi Highlands Cross Country'
  if (event.surface === 'grass' && venueId === 'boston') return 'Boston Franklin Park Classic'
  const suffix =
    season === 'INDOOR'
      ? 'Indoor Invitational'
      : event.surface === 'grass'
        ? 'Cross Country Classic'
        : season === 'BREAK'
          ? 'Twilight Time Trial'
          : 'Track Classic'
  return `${venue ? venue.city : 'Home'} ${suffix}`
}

export function getOfficialMeet(rank: RankId, week: number, year: number): OfficialMeet {
  const tier = rankIndex(rank) + 1
  const season = seasonForWeek(week)
  const eventId = pickOfficialEvent(tier, week)
  const venueId = pickVenueId(tier, eventId, week)
  const meetName = officialMeetName(rank, season, eventId, venueId, week)
  return {
    eventId,
    venueId,
    meetName,
    season,
    week,
    year,
    label: `Week ${week} · ${seasonName(season)}`,
  }
}

export function startingStats(specialty: AthleteState['specialty']): RunnerStats {
  const stats: RunnerStats = {
    topSpeed: 52,
    acceleration: 52,
    stamina: 52,
    form: 52,
    kick: 52,
    jump: 52,
    recovery: 52,
  }
  const boosts: Record<AthleteState['specialty'], Partial<Record<StatKey, number>>> = {
    sprint: { topSpeed: 12, acceleration: 14, kick: 10, stamina: 4, form: 3, jump: 2, recovery: 2 },
    mid: { topSpeed: 8, acceleration: 7, stamina: 9, form: 8, kick: 12, jump: 3, recovery: 5 },
    steeple: { topSpeed: 5, acceleration: 5, stamina: 10, form: 8, kick: 5, jump: 19, recovery: 6 },
    long: { topSpeed: 4, acceleration: 3, stamina: 15, form: 12, kick: 8, jump: 2, recovery: 9 },
    xc: { topSpeed: 4, acceleration: 3, stamina: 15, form: 12, kick: 6, jump: 6, recovery: 12 },
  }
  for (const [key, gain] of Object.entries(boosts[specialty]) as [StatKey, number][]) {
    stats[key] += gain
  }
  return stats
}

const GEAR_STAT_MAP: Record<GearSlot, StatKey> = {
  shoes: 'topSpeed',
  jersey: 'form',
  socks: 'kick',
  shorts: 'stamina',
}

export function effectiveStats(stats: RunnerStats, gear: AthleteState['gear']): RunnerStats {
  const out = { ...stats }
  for (const slot of Object.keys(GEAR_STAT_MAP) as GearSlot[]) {
    const key = GEAR_STAT_MAP[slot]
    out[key] = Math.min(99, out[key] + (gear[slot] - 1) * 2)
  }
  return out
}

export function overallRating(stats: RunnerStats, gear: AthleteState['gear']): number {
  const eff = effectiveStats(stats, gear)
  const values = Object.values(eff)
  return Math.round(values.reduce((sum, v) => sum + v, 0) / values.length)
}

export function statUpgradeCost(current: number): number {
  return Math.max(45, Math.round(((current - 36) * 4.5) / 5) * 5)
}

export function promotionProgress(rank: RankId, rankPoints: number): number {
  const info = RANKS[rank]
  if (!nextRank(rank)) return 1
  return Math.min(1, rankPoints / info.promoteAt)
}
