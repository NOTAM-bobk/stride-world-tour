import { EVENTS } from '../data/events'
import { RANKS, rankIndex } from '../data/ranks'
import { ROSTER_BY_RANK } from '../data/roster'
import { VENUES, VENUE_BY_ID } from '../data/venues'
import type {
  Archetype,
  AthleteState,
  EventInfo,
  RaceResultRow,
  RaceSetup,
  RankId,
  RosterRunner,
  RunnerColors,
  RunnerStats,
  Venue,
} from '../types'
import { clamp } from '../utils/format'
import { effectiveStats } from '../utils/game'
import { TRACK_OVAL, XC_OVAL, laneOffset } from './trackPath'

export interface RaceInputState {
  surge: boolean
  tuck: boolean
  kick: boolean
  steer: number
  jump: boolean
}

export interface SimRunner {
  id: string
  name: string
  team: string
  countryCode: string
  country: string
  isPlayer: boolean
  lane: number
  laneBaseOffset: number
  lateral: number
  colors: RunnerColors
  skinTone: number
  archetype: Archetype
  baseFactor: number
  distance: number
  visualDistance: number
  speed: number
  finishGameTime: number | null
  finishVirtualTime: number | null
  place: number | null
  stamina: number
  kickMeter: number
  kickTimer: number
  kickCooldown: number
  surgeActive: boolean
  tuckActive: boolean
  kicking: boolean
  drafting: boolean
  draftTargetId: string | null
  seed: number
  topSpeedStat?: number
}

export type SimEvent =
  | { type: 'start' }
  | { type: 'bell'; leaderId: string; secondId: string | null }
  | { type: 'leaderChange'; leaderId: string; secondId: string | null }
  | { type: 'kick'; runnerId: string }
  | { type: 'draftStart'; targetId: string }
  | { type: 'finish'; runnerId: string; place: number }
  | { type: 'redline' }
  | { type: 'complete' }

export type SimPhase = 'ready' | 'running' | 'finishing' | 'finished'

const TIER_BEST: Record<RankId, number> = {
  HS_JV: 0.972,
  HS_VARSITY: 0.99,
  COLLEGE: 1.008,
  CLUB: 1.026,
  TRIALS: 1.044,
  WORLDS: 1.06,
  OLYMPICS: 1.076,
}

const STRENGTH_OFFSETS = [0.014, 0.009, 0.004, -0.002, -0.008]
const AI_LANES = [0, 1, 3, 4, 5]
const PLAYER_LANE = 2

const EMPTY_INPUT: RaceInputState = {
  surge: false,
  tuck: false,
  kick: false,
  steer: 0,
  jump: false,
}

function specialtyBonus(athlete: AthleteState, eventId: string): number {
  switch (athlete.specialty) {
    case 'sprint':
      return eventId === '400m' || eventId === '800m' ? 0.009 : 0
    case 'mid':
      return eventId === '800m' || eventId === '1500m' ? 0.009 : 0
    case 'steeple':
      return eventId === '3000m_SC' ? 0.014 : 0
    case 'long':
      return eventId === '5000m' || eventId === '10000m' ? 0.009 : 0
    case 'xc':
      return eventId.startsWith('XC') ? 0.012 : 0
  }
}

function playerBaseFactor(stats: RunnerStats, athlete: AthleteState, eventId: string): number {
  const values = Object.values(stats)
  const ovr = values.reduce((sum, v) => sum + v, 0) / values.length
  let factor = 0.985 + (ovr - 56) * 0.0036
  if (athlete.injury) factor *= 1 - athlete.injury.speedPenalty
  factor += specialtyBonus(athlete, eventId)
  return factor
}

function archetypeCurve(archetype: Archetype, p: number): number {
  switch (archetype) {
    case 'frontrunner':
      if (p < 0.32) return 1.02
      if (p < 0.66) return 1.006
      if (p < 0.86) return 0.994
      return 0.988
    case 'grinder':
      if (p < 0.25) return 0.997
      if (p < 0.82) return 1.002
      return 0.997
    case 'sitAndKick':
      if (p < 0.7) return 0.984
      if (p < 0.84) return 0.995
      if (p < 0.96) return 1.036
      return 1.045
    case 'closer':
      if (p < 0.58) return 0.979
      if (p < 0.78) return 0.994
      if (p < 0.92) return 1.028
      return 1.046
    case 'surger':
      if (p < 0.4) return 0.988
      if (p < 0.55) return 1.032
      if (p < 0.78) return 0.993
      if (p < 0.92) return 1.004
      return 1.025
  }
}

export class RaceSim {
  readonly setup: RaceSetup
  readonly event: EventInfo
  readonly venueId: string
  readonly venue: Venue
  readonly rankInfo: (typeof RANKS)[RankId]
  readonly runners: SimRunner[]
  readonly player: SimRunner
  readonly baseSpeed: number
  readonly virtualScale: number
  readonly countdownSeconds = 3

  phase: SimPhase = 'ready'
  elapsed = 0
  private events: SimEvent[] = []
  private lastLeaderId: string | null = null
  private bellAnnounced = false
  private redlineAnnounced = false
  private playerFinishedAt: number | null = null
  private finalized = false
  private draftTargetPrev: string | null = null
  private leaderChangeCooldown = 0
  private draftCalloutCooldown = 0
  private playerStats: RunnerStats
  private ais: SimRunner[]

  constructor(athlete: AthleteState, setup: RaceSetup) {
    this.setup = setup
    this.event = EVENTS[setup.eventId]
    this.venueId = setup.venueId
    this.venue = VENUE_BY_ID[setup.venueId] ?? VENUES[0]
    this.rankInfo = RANKS[setup.rank]
    this.baseSpeed = this.event.distance / this.event.baseDuration
    this.virtualScale = this.event.clockScale * this.rankInfo.paceScale
    this.playerStats = effectiveStats(athlete.stats, athlete.gear)

    const oval = this.event.surface === 'grass' ? XC_OVAL : TRACK_OVAL
    const roster = ROSTER_BY_RANK[setup.rank] ?? []
    const field = roster.slice(0, 5)
    const tier = rankIndex(setup.rank) + 1
    const baseForField = TIER_BEST[setup.rank] - 0.014

    const playerLaneBase = laneOffset(PLAYER_LANE, oval)
    const player: SimRunner = {
      id: 'player',
      name: athlete.name,
      team: athlete.team,
      countryCode: athlete.countryCode,
      country: athlete.countryCode,
      isPlayer: true,
      lane: PLAYER_LANE,
      laneBaseOffset: playerLaneBase,
      lateral: playerLaneBase,
      colors: athlete.colors,
      skinTone: 0,
      archetype: 'closer',
      baseFactor: playerBaseFactor(this.playerStats, athlete, setup.eventId),
      distance: 0,
      visualDistance: 0,
      speed: 0,
      finishGameTime: null,
      finishVirtualTime: null,
      place: null,
      stamina: 100,
      kickMeter: 18,
      kickTimer: 0,
      kickCooldown: 0,
      surgeActive: false,
      tuckActive: false,
      kicking: false,
      drafting: false,
      draftTargetId: null,
      seed: 0.7,
      topSpeedStat: this.playerStats.topSpeed,
    }

    const ais: SimRunner[] = field.map((runner, index) => {
      const lane = AI_LANES[index] ?? index
      const laneBase = laneOffset(lane, oval)
      const seed = index * 1.73 + runner.name.length * 0.19 + tier * 0.37
      return {
        id: `ai-${runner.id}`,
        name: runner.name,
        team: runner.team,
        countryCode: runner.countryCode,
        country: runner.country,
        isPlayer: false,
        lane,
        laneBaseOffset: laneBase,
        lateral: laneBase,
        colors: runner.colors,
        skinTone: runner.skinTone,
        archetype: runner.archetype,
        baseFactor: baseForField + (STRENGTH_OFFSETS[index] ?? -0.01) + (this.event.surface === 'grass' ? 0.002 : 0),
        distance: 0,
        visualDistance: 0,
        speed: 0,
        finishGameTime: null,
        finishVirtualTime: null,
        place: null,
        stamina: 100,
        kickMeter: 50,
        kickTimer: 0,
        kickCooldown: 0,
        surgeActive: false,
        tuckActive: false,
        kicking: false,
        drafting: false,
        draftTargetId: null,
        seed,
      }
    })

    this.player = player
    this.ais = ais
    this.runners = [player, ...ais]
  }

  get runnersByDistance(): SimRunner[] {
    return [...this.runners].sort((a, b) => this.compareStanding(a, b))
  }

  private compareStanding(a: SimRunner, b: SimRunner): number {
    if (a.finishGameTime !== null && b.finishGameTime !== null) return a.finishGameTime - b.finishGameTime
    if (a.finishGameTime !== null) return -1
    if (b.finishGameTime !== null) return 1
    return b.distance - a.distance
  }

  get leader(): SimRunner {
    return this.runnersByDistance[0]
  }

  get virtualElapsed(): number {
    return this.elapsed * this.virtualScale
  }

  begin(): void {
    if (this.phase !== 'ready') return
    this.phase = 'running'
    this.elapsed = 0
    this.events.push({ type: 'start' })
  }

  consumeEvents(): SimEvent[] {
    const out = this.events
    this.events = []
    return out
  }

  update(dtRaw: number, inputRaw: Partial<RaceInputState> = EMPTY_INPUT): void {
    if (this.phase !== 'running' && this.phase !== 'finishing') return
    const dt = clamp(dtRaw, 0, 0.06)
    if (dt <= 0) return
    const input: RaceInputState = { ...EMPTY_INPUT, ...inputRaw }
    const prevElapsed = this.elapsed
    this.elapsed += dt
    this.leaderChangeCooldown = Math.max(0, this.leaderChangeCooldown - dt)
    this.draftCalloutCooldown = Math.max(0, this.draftCalloutCooldown - dt)

    const distance = this.event.distance

    // --- Player ---
    const p = this.player
    if (p.finishGameTime === null) {
      p.kickCooldown = Math.max(0, p.kickCooldown - dt)
      const wantKick = input.kick && p.kickCooldown <= 0 && p.kickTimer <= 0 && p.kickMeter >= 25
      if (wantKick) {
        p.kickMeter = Math.max(0, p.kickMeter - 25)
        p.kickTimer = 4.2
        p.kickCooldown = 0.4
        this.events.push({ type: 'kick', runnerId: p.id })
      }
      p.kickTimer = Math.max(0, p.kickTimer - dt)
      p.kicking = p.kickTimer > 0
      p.surgeActive = input.surge
      p.tuckActive = input.tuck && !input.surge
      p.topSpeedStat = this.playerStats.topSpeed

      // Steer: -1 is inward, +1 is outward, with a little smoothing so it feels like a lane drift.
      const maxShift = this.event.surface === 'grass' ? 1.5 : 1.4
      const targetLateral = clamp(p.laneBaseOffset + input.steer * maxShift, -4.5, 4.5)
      p.lateral += (targetLateral - p.lateral) * Math.min(1, dt * 6)

      // Drafting: find the nearest runner ahead within the slipstream cone.
      let draftTarget: SimRunner | null = null
      const lateralWindow = this.event.surface === 'grass' ? 2.7 : 2.2
      for (const ai of this.ais) {
        if (ai.finishGameTime !== null) continue
        const gap = ai.distance - p.distance
        if (gap > 0.5 && gap < 7.5 && Math.abs(ai.lateral - p.lateral) < lateralWindow) {
          if (!draftTarget || Math.abs(gap - 2.5) < Math.abs(draftTarget.distance - p.distance - 2.5)) {
            draftTarget = ai
          }
        }
      }
      p.drafting = draftTarget !== null && !p.kicking
      p.draftTargetId = draftTarget?.id ?? null

      const draftFactor = 1.018 + clamp((this.playerStats.form - 50) * 0.0002, 0, 0.01)
      const surgeFactor = 1.06 + clamp((this.playerStats.acceleration - 50) * 0.0005, 0, 0.025)
      const kickFactor = 1.095 + clamp((this.playerStats.kick - 50) * 0.0012, 0, 0.06)
      const drainMult = clamp(1.15 - this.playerStats.stamina * 0.006, 0.55, 0.95)

      let factor = p.baseFactor
      if (p.stamina <= 0) factor *= 0.925
      else if (p.stamina < 12) factor *= 0.975
      if (p.surgeActive) factor *= surgeFactor
      if (p.tuckActive) factor *= 0.955
      if (p.drafting) factor *= draftFactor
      if (p.kicking) factor *= kickFactor
      if (this.event.surface === 'grass') factor *= 1.0 - clamp((this.playerStats.stamina - 55) * -0.0006, 0, 0.02)
      // Surface-level pacing: a tiny cadence rhythm so the race feels alive without random unfairness.
      factor *= 1 + 0.0018 * Math.sin(this.elapsed * 0.9 + p.seed)

      let drain = 1.05 * drainMult
      if (p.surgeActive) drain += 2.55 * drainMult
      if (p.tuckActive) drain = -0.6
      if (p.drafting) drain *= 0.64
      if (p.kicking) drain *= 0.35
      p.stamina = clamp(p.stamina - drain * dt, 0, 100)

      let refill = 1.05 + clamp((this.playerStats.kick - 50) * 0.012, 0, 0.4) + clamp((this.playerStats.form - 50) * 0.005, 0, 0.2)
      refill = Math.min(1.8, refill)
      if (p.drafting) refill += 0.22
      if (p.tuckActive) refill += 0.16
      p.kickMeter = clamp(p.kickMeter + refill * dt, 0, 100)

      if (p.stamina <= 0 && !this.redlineAnnounced) {
        this.redlineAnnounced = true
        this.events.push({ type: 'redline' })
      }

      const prevDistance = p.distance
      const prevDraft = this.draftTargetPrev
      p.speed = this.baseSpeed * factor
      p.distance = Math.min(distance, p.distance + p.speed * dt)
      p.visualDistance = p.distance
      if (p.distance >= distance && p.finishGameTime === null) {
        const over = p.distance - distance
        const crossElapsed = this.elapsed - (p.speed > 0 ? over / p.speed : 0)
        this.recordFinish(p, crossElapsed)
      }
      // Draft start callout, throttled.
      if (p.drafting && p.draftTargetId !== prevDraft && p.draftTargetId && this.draftCalloutCooldown <= 0) {
        this.events.push({ type: 'draftStart', targetId: p.draftTargetId })
        this.draftCalloutCooldown = 9
      }
      this.draftTargetPrev = p.drafting ? p.draftTargetId : null
      if (p.distance === prevDistance) p.visualDistance = prevDistance
    } else {
      // Jog down after the line.
      p.kicking = false
      p.surgeActive = false
      p.tuckActive = false
      p.drafting = false
      p.speed = 6.2
      p.visualDistance = Math.min(distance + 22, p.visualDistance + p.speed * dt)
    }

    // --- AI field ---
    for (const ai of this.ais) {
      if (ai.finishGameTime !== null) {
        ai.speed = 6.4
        ai.visualDistance = Math.min(distance + 24, ai.visualDistance + ai.speed * dt)
        ai.kicking = false
        continue
      }
      const pct = clamp(ai.distance / distance, 0, 1)
      const curve = archetypeCurve(ai.archetype, pct)
      const rhythm = 1 + 0.0026 * Math.sin(this.elapsed * 0.8 + ai.seed)
      const factor = ai.baseFactor * curve * rhythm
      ai.speed = this.baseSpeed * factor
      ai.kicking = (ai.archetype === 'sitAndKick' || ai.archetype === 'closer') && pct > 0.82
      ai.lateral = ai.laneBaseOffset + Math.sin(this.elapsed * 0.5 + ai.seed) * 0.14
      const newDistance = ai.distance + ai.speed * dt
      if (newDistance >= distance) {
        const over = newDistance - distance
        const crossElapsed = this.elapsed - (ai.speed > 0 ? over / ai.speed : 0)
        ai.distance = distance
        ai.visualDistance = distance
        this.recordFinish(ai, crossElapsed)
        // Keep the runner moving through the line.
        ai.visualDistance = distance
        ai.speed = 6.4
      } else {
        ai.distance = newDistance
        ai.visualDistance = newDistance
      }
    }

    // Catch a finished runner's visual jog moving in the same frame.
    for (const runner of this.runners) {
      if (runner.finishGameTime !== null && runner.visualDistance <= distance) {
        runner.visualDistance = Math.min(distance + 24, runner.visualDistance + 6.4 * dt)
      }
    }

    // Bell lap when the leader starts the final lap.
    const maxDistance = Math.max(...this.runners.map((r) => r.distance))
    if (!this.bellAnnounced && maxDistance >= distance - this.event.lapDistance && distance > this.event.lapDistance) {
      this.bellAnnounced = true
      const order = this.runnersByDistance
      this.events.push({ type: 'bell', leaderId: order[0].id, secondId: order[1]?.id ?? null })
    }

    // Leader change callouts, kept sparse.
    const standings = this.runnersByDistance
    const currentLeaderId = standings[0].id
    if (currentLeaderId !== this.lastLeaderId) {
      if (this.lastLeaderId !== null && this.leaderChangeCooldown <= 0 && !standings[0].isPlayer) {
        this.events.push({ type: 'leaderChange', leaderId: currentLeaderId, secondId: standings[1]?.id ?? null })
        this.leaderChangeCooldown = 11
      }
      this.lastLeaderId = currentLeaderId
    }

    // Finish the broadcast shortly after the player crosses the line.
    if (this.phase === 'running' && p.finishGameTime !== null) {
      this.phase = 'finishing'
      this.playerFinishedAt = prevElapsed + dt
    }
    if (this.phase === 'finishing' && this.playerFinishedAt !== null) {
      if (this.elapsed - this.playerFinishedAt >= 2.7) {
        this.finalize()
      }
    }
  }

  private recordFinish(runner: SimRunner, crossElapsed: number): void {
    if (runner.finishGameTime !== null) return
    runner.finishGameTime = crossElapsed
    runner.finishVirtualTime = crossElapsed * this.virtualScale
    const place = this.runners.filter(
      (other) =>
        other.finishGameTime !== null &&
        (other === runner || other.finishGameTime < crossElapsed - 1e-6),
    ).length
    runner.place = Math.max(1, place)
    this.events.push({ type: 'finish', runnerId: runner.id, place: runner.place })
  }

  private finalize(): void {
    if (this.finalized) return
    this.finalized = true
    const distance = this.event.distance
    // Anyone still on the course gets an estimated time and the next available placing.
    const unfinished = this.runners
      .filter((r) => r.finishGameTime === null)
      .sort((a, b) => b.distance - a.distance)
    let nextPlace = this.runners.filter((r) => r.finishGameTime !== null).length + 1
    for (const runner of unfinished) {
      const remaining = Math.max(0, distance - runner.distance)
      const estSpeed = this.baseSpeed * Math.max(0.9, runner.isPlayer ? runner.baseFactor : runner.baseFactor * 0.985)
      const estElapsed = this.elapsed + remaining / estSpeed
      runner.finishGameTime = estElapsed
      runner.finishVirtualTime = estElapsed * this.virtualScale
      runner.place = nextPlace
      nextPlace += 1
    }
    // Re-sort tied/estimated places by finish time for a clean order.
    const ordered = [...this.runners].sort((a, b) => (a.finishGameTime ?? 0) - (b.finishGameTime ?? 0))
    ordered.forEach((runner, index) => {
      runner.place = index + 1
    })
    this.phase = 'finished'
    this.events.push({ type: 'complete' })
  }

  get isLive(): boolean {
    return this.phase === 'running' || this.phase === 'finishing'
  }

  getLeaderboard(): { id: string; name: string; team: string; isPlayer: boolean; place: number; gap: number; distance: number }[] {
    const order = this.runnersByDistance
    const leaderDist = order[0].distance
    return order.map((runner, index) => ({
      id: runner.id,
      name: runner.name,
      team: runner.team,
      isPlayer: runner.isPlayer,
      place: runner.place ?? index + 1,
      gap: runner.finishGameTime !== null ? 0 : Math.max(0, leaderDist - runner.distance),
      distance: runner.distance,
    }))
  }

  buildResultRows(): RaceResultRow[] {
    const ordered = [...this.runners].sort((a, b) => (a.place ?? 99) - (b.place ?? 99))
    const winningTime = ordered[0]?.finishVirtualTime ?? 0
    return ordered.map((runner) => ({
      id: runner.id,
      name: runner.name,
      team: runner.team,
      countryCode: runner.countryCode,
      isPlayer: runner.isPlayer,
      place: runner.place ?? ordered.indexOf(runner) + 1,
      time: runner.finishVirtualTime ?? winningTime,
      gap: Math.max(0, (runner.finishVirtualTime ?? winningTime) - winningTime),
      lane: runner.lane + 1,
      colors: runner.colors,
    }))
  }

  /** Force the race to finish if the player exits early (used only by tests/restarts). */
  forceFinalize(): void {
    if (this.phase === 'finished') return
    this.finalize()
  }
}

export function createRaceSim(athlete: AthleteState, setup: RaceSetup): RaceSim {
  return new RaceSim(athlete, setup)
}

export function buildQuickRaceSetup(
  athlete: AthleteState,
  eventId: RaceSetup['eventId'],
  venueId: string,
): RaceSetup {
  const venue = VENUE_BY_ID[venueId]
  const event = EVENTS[eventId]
  return {
    mode: 'quick',
    eventId,
    venueId,
    rank: athlete.rank,
    meetName: `${venue ? venue.city : 'Home'} Quick Race · ${event.shortName}`,
  }
}

export type SimRosterLookup = RosterRunner[]
