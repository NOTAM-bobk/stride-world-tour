import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { GEAR_COSTS, GEAR_INFO, GEAR_ORDER, STAT_META, WEEKLY_SESSIONS } from '../data/countries'
import { EVENTS } from '../data/events'
import { RANKS, nextRank, rankIndex } from '../data/ranks'
import { VENUE_BY_ID } from '../data/venues'
import type {
  Athlete,
  AthleteState,
  GearSlot,
  MinorInjury,
  RaceOutcome,
  RaceResultRow,
  RaceSetup,
  RankId,
  StatKey,
  WeeklySessionId,
} from '../types'
import { clamp, formatMoney, formatTime, ordinal, seasonName, seasonForWeek } from '../utils/format'
import { effectiveStats, getOfficialMeet, startingStats, statUpgradeCost } from '../utils/game'

const INJURY_POOL: Omit<MinorInjury, 'weeksRemaining'>[] = [
  { name: 'Tight calves', speedPenalty: 0.045 },
  { name: 'Mild shin splints', speedPenalty: 0.05 },
  { name: 'Tweaked hamstring', speedPenalty: 0.055 },
  { name: "Runner's knee", speedPenalty: 0.05 },
]

const PLACE_XP = [900, 760, 660, 560, 480, 420]
const PLACE_CASH = [0.3, 0.18, 0.11, 0.06, 0.035, 0.02]
const PLACE_POINTS = [48, 34, 26, 16, 10, 6]

function daysAgoLabel(athlete: AthleteState, mode: 'official' | 'quick'): string {
  if (mode === 'quick') return 'Friendly · Practice'
  return `Year ${athlete.year} · Week ${athlete.week} · ${seasonName(seasonForWeek(athlete.week))}`
}

function roundTo5(value: number): number {
  return Math.round(value / 5) * 5
}

function pickInjury(athlete: AthleteState): MinorInjury {
  const index = athlete.results.length % INJURY_POOL.length
  const base = INJURY_POOL[index] ?? INJURY_POOL[0]
  return { ...base, weeksRemaining: athlete.rank === 'HS_JV' ? 1 : 2 }
}

interface SessionResult {
  ok: boolean
  message: string
}

interface GameStore {
  athlete: AthleteState | null
  createAthlete: (input: Athlete) => void
  resetCareer: () => void
  upgradeStat: (key: StatKey) => boolean
  upgradeGear: (slot: GearSlot) => boolean
  runWeeklySession: (id: WeeklySessionId) => SessionResult
  completeRace: (setup: RaceSetup, place: number, rows: RaceResultRow[]) => RaceOutcome | null
}

export const useGameStore = create<GameStore>()(
  persist(
    (set, get) => ({
      athlete: null,

      createAthlete: (input) => {
        const stats = startingStats(input.specialty)
        const athlete: AthleteState = {
          name: input.name.trim() || 'Jordan Vale',
          division: input.division,
          countryCode: input.countryCode,
          team: input.team.trim() || 'Riverside High',
          colors: input.colors,
          specialty: input.specialty,
          celebration: input.celebration,
          stats,
          gear: { shoes: 1, jersey: 1, socks: 1, shorts: 1 },
          xp: 360,
          money: 450,
          energy: 100,
          strain: 12,
          injury: null,
          rank: 'HS_JV',
          rankPoints: 0,
          year: 1,
          week: 1,
          age: 16,
          prs: {},
          medals: { gold: 0, silver: 0, bronze: 0 },
          career: {
            races: 0,
            wins: 0,
            podiums: 0,
            officialRaces: 0,
            quickRaces: 0,
            bestPlace: null,
          },
          hallOfFameScore: 0,
          weeklySession: null,
          results: [],
          news: [
            'Welcome to the World Tour. Your first meet is on the calendar.',
            'Every field is built from real runners listed on Athletic.net.',
          ],
          createdAt: Date.now(),
        }
        set({ athlete })
      },

      resetCareer: () => set({ athlete: null }),

      upgradeStat: (key) => {
        const athlete = get().athlete
        if (!athlete) return false
        const current = athlete.stats[key]
        if (current >= 99) return false
        const cost = statUpgradeCost(current)
        if (athlete.xp < cost) return false
        set({
          athlete: {
            ...athlete,
            xp: athlete.xp - cost,
            stats: { ...athlete.stats, [key]: Math.min(99, current + 2) },
          },
        })
        return true
      },

      upgradeGear: (slot) => {
        const athlete = get().athlete
        if (!athlete) return false
        const current = athlete.gear[slot]
        if (current >= 4) return false
        const nextLevel = current + 1
        const cost = GEAR_COSTS[nextLevel - 1] ?? 0
        if (athlete.money < cost) return false
        set({
          athlete: {
            ...athlete,
            money: athlete.money - cost,
            gear: { ...athlete.gear, [slot]: nextLevel },
          },
        })
        return true
      },

      runWeeklySession: (id) => {
        const athlete = get().athlete
        if (!athlete) return { ok: false, message: 'Create an athlete first.' }
        if (athlete.weeklySession) return { ok: false, message: 'This week’s session is already done.' }
        const session = WEEKLY_SESSIONS.find((s) => s.id === id)
        if (!session) return { ok: false, message: 'Session not found.' }

        let energy = clamp(athlete.energy + session.energy, 0, 100)
        let strain = clamp(athlete.strain + session.strain, 0, 100)
        let injury = athlete.injury
        let stats = athlete.stats
        let injuryTriggered = false
        let extra = ''

        if (session.id === 'rest') {
          if (injury) {
            const remaining = injury.weeksRemaining - 1
            if (remaining <= 0) {
              injury = null
              energy = 100
              extra = ' Injury cleared.'
            } else {
              injury = { ...injury, weeksRemaining: remaining }
              extra = ` Injury: ${remaining} week${remaining === 1 ? '' : 's'} left.`
            }
          }
        } else if (session.stat && session.statGain) {
          const key = session.stat
          stats = { ...stats, [key]: Math.min(99, stats[key] + session.statGain) }
          extra = ` ${STAT_META[key].label} +${session.statGain}.`
        }

        if (strain >= 92 && !injuryTriggered) {
          injury = pickInjury(athlete)
          strain = 58
          injuryTriggered = true
          extra += ` Minor setback: ${injury.name}.`
        }

        const xp = athlete.xp + session.xp
        const news = [
          `${session.name} logged for Week ${athlete.week}.${extra}`,
          ...athlete.news,
        ].slice(0, 6)

        set({
          athlete: {
            ...athlete,
            energy,
            strain,
            injury,
            stats,
            xp,
            weeklySession: id,
            news,
          },
        })
        return {
          ok: true,
          message: `${session.name} complete.${session.xp ? ` +${session.xp} XP.` : ''}${extra}`,
        }
      },

      completeRace: (setup, place, rows) => {
        const athlete = get().athlete
        if (!athlete) return null
        const event = EVENTS[setup.eventId]
        const venue = VENUE_BY_ID[setup.venueId]
        const rank = RANKS[setup.rank]
        if (!event || !venue || !rank) return null

        const safePlace = clamp(place, 1, rows.length || 6)
        const fieldSize = rows.length || 6
        const playerRow = rows.find((r) => r.isPlayer)
        const time = playerRow?.time ?? 0
        const prBefore = athlete.prs[setup.eventId]
        const isPR = prBefore === undefined || time < prBefore
        const tier = rankIndex(setup.rank) + 1
        const isOfficial = setup.mode === 'official'
        const xpBase = (PLACE_XP[safePlace - 1] ?? 380) + tier * 70
        const xpEarned = Math.round(
          (xpBase * venue.xpMultiplier + (isPR ? 120 : 0)) * (isOfficial ? 1 : 0.36),
        )
        const cashEarned = isOfficial
          ? Math.max(25, roundTo5(venue.purse * (PLACE_CASH[safePlace - 1] ?? 0.02) + tier * 10))
          : 0
        const travelCost = isOfficial
          ? 0
          : Math.min(athlete.money, Math.max(0, setup.travelCost ?? 0))
        const rankPointsEarned = isOfficial ? (PLACE_POINTS[safePlace - 1] ?? 4) : 0

        let newRankPoints = athlete.rankPoints + rankPointsEarned
        let promotedTo: RankId | null = null
        let rankAfter = athlete.rank
        if (isOfficial) {
          const up = nextRank(athlete.rank)
          if (up && newRankPoints >= rank.promoteAt) {
            promotedTo = up
            newRankPoints = Math.max(0, newRankPoints - rank.promoteAt)
            rankAfter = up
          }
        }

        let energy = clamp(athlete.energy - (isOfficial ? 18 : 8), 0, 100)
        let strain = clamp(athlete.strain + (isOfficial ? 9 : 4), 0, 100)
        let injury = athlete.injury
        let injuryTriggered = false
        let nextWeek = athlete.week
        let nextYear = athlete.year
        let nextAge = athlete.age
        let weeklySession = athlete.weeklySession

        if (isOfficial) {
          nextWeek = athlete.week + 1
          if (nextWeek > 52) {
            nextWeek = 1
            nextYear = athlete.year + 1
            nextAge = athlete.age + 1
          }
          weeklySession = null
          energy = clamp(energy + 14 + Math.floor(athlete.stats.recovery / 12), 0, 100)
          if (injury) {
            const remaining = injury.weeksRemaining - 1
            injury = remaining <= 0 ? null : { ...injury, weeksRemaining: remaining }
          }
          if (strain >= 88) {
            injury = pickInjury(athlete)
            strain = 56
            injuryTriggered = true
          }
        }

        const medals = { ...athlete.medals }
        if (isOfficial) {
          if (safePlace === 1) medals.gold += 1
          else if (safePlace === 2) medals.silver += 1
          else if (safePlace === 3) medals.bronze += 1
        }

        const prs = isPR
          ? { ...athlete.prs, [setup.eventId]: Number(time.toFixed(2)) }
          : athlete.prs

        const hofGain =
          (isOfficial ? (safePlace === 1 ? 3 + tier : safePlace === 2 ? 2 : safePlace === 3 ? 1 : 0) : 0) +
          (isPR ? 1 : 0) +
          (promotedTo ? 5 : 0) +
          (isOfficial && tier >= 6 && safePlace <= 3 ? 3 : 0)

        const resultId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
        const result = {
          id: resultId,
          mode: setup.mode,
          meetName: setup.meetName,
          venueId: setup.venueId,
          venueName: venue.name,
          eventId: setup.eventId,
          eventName: event.shortName,
          place: safePlace,
          fieldSize,
          time,
          pr: isPR,
          xp: xpEarned,
          cash: cashEarned,
          rankPoints: rankPointsEarned,
          weekLabel: daysAgoLabel(athlete, setup.mode),
          rows,
        }

        const newsItems: string[] = []
        const placeWord = ordinal(safePlace)
        if (isOfficial) {
          newsItems.push(
            `${athlete.name} finishes ${placeWord} at ${setup.meetName} in ${formatTime(time, 2)}.`,
          )
        } else {
          newsItems.push(
            `Quick race: ${athlete.name} runs ${formatTime(time, 2)} in the ${event.shortName} at ${venue.city}.`,
          )
        }
        if (isPR) {
          newsItems.push(
            `New ${event.shortName} personal best: ${formatTime(time, 2)}${prBefore !== undefined ? ` (was ${formatTime(prBefore, 2)})` : ''}.`,
          )
        }
        if (promotedTo) {
          newsItems.push(`Promotion: ${athlete.name} moves up to ${RANKS[promotedTo].name}.`)
        }
        if (injuryTriggered && injury) {
          newsItems.push(`The medical tent flags ${injury.name.toLowerCase()}. Rest and rehab before the next hard effort.`)
        }

        const nextAthlete: AthleteState = {
          ...athlete,
          xp: athlete.xp + xpEarned,
          money: athlete.money - travelCost + cashEarned,
          energy,
          strain,
          injury,
          rank: rankAfter,
          rankPoints: newRankPoints,
          week: nextWeek,
          year: nextYear,
          age: nextAge,
          prs,
          medals,
          hallOfFameScore: athlete.hallOfFameScore + hofGain,
          weeklySession,
          results: [result, ...athlete.results].slice(0, 16),
          career: {
            races: athlete.career.races + 1,
            wins: athlete.career.wins + (safePlace === 1 ? 1 : 0),
            podiums: athlete.career.podiums + (safePlace <= 3 ? 1 : 0),
            officialRaces: athlete.career.officialRaces + (isOfficial ? 1 : 0),
            quickRaces: athlete.career.quickRaces + (isOfficial ? 0 : 1),
            bestPlace:
              athlete.career.bestPlace === null
                ? safePlace
                : Math.min(athlete.career.bestPlace, safePlace),
          },
          news: [...newsItems, ...athlete.news].slice(0, 6),
        }

        set({ athlete: nextAthlete })

        return {
          setup,
          place: safePlace,
          fieldSize,
          time,
          rows,
          pr: isPR,
          prBefore,
          xpEarned,
          cashEarned,
          travelCost,
          rankPointsEarned,
          promotedTo,
          newRankPoints,
          injuryTriggered,
        }
      },
    }),
    {
      name: 'stride-world-tour-save-v1',
      partialize: (state) => ({ athlete: state.athlete }),
      version: 1,
    },
  ),
)

export function athleteOverall(athlete: AthleteState): number {
  const eff = effectiveStats(athlete.stats, athlete.gear)
  const vals = Object.values(eff)
  return Math.round(vals.reduce((sum, v) => sum + v, 0) / vals.length)
}

export function gearUpgradeBlurb(slot: GearSlot, currentLevel: number): string {
  const info = GEAR_INFO[slot]
  if (currentLevel >= 4) return `${info.tiers[3]} · maxed`
  const next = currentLevel + 1
  return `Upgrade to ${info.tiers[next - 1]} · ${STAT_META[info.stat].label} +2 · ${formatMoney(GEAR_COSTS[next - 1])}`
}

export function gearOrder(): GearSlot[] {
  return GEAR_ORDER
}

export function nextRankFor(rank: RankId): RankId | null {
  return nextRank(rank)
}

export function nextOfficialMeet(athlete: AthleteState) {
  return getOfficialMeet(athlete.rank, athlete.week, athlete.year)
}
