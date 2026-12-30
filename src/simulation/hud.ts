import type { RaceSim } from './raceEngine'

export interface LeaderboardRow {
  id: string
  name: string
  team: string
  isPlayer: boolean
  place: number
  gap: number
  distance: number
}

export interface RaceHudData {
  phase: RaceSim['phase']
  clock: number
  progress: number
  lap: number
  totalLaps: number
  position: number
  fieldSize: number
  stamina: number
  kickMeter: number
  kicking: boolean
  kickReady: boolean
  drafting: boolean
  draftTargetName: string | null
  surge: boolean
  tuck: boolean
  leaderboard: LeaderboardRow[]
  playerFinished: boolean
}

export function buildRaceHud(sim: RaceSim): RaceHudData {
  const player = sim.player
  const order = sim.getLeaderboard()
  const placeIndex = order.findIndex((row) => row.isPlayer)
  const playerPosition = player.place ?? (placeIndex >= 0 ? placeIndex + 1 : 1)
  const draftTarget = player.draftTargetId
    ? sim.runners.find((r) => r.id === player.draftTargetId) ?? null
    : null
  const totalLaps = sim.event.distance / sim.event.lapDistance
  const currentLap = Math.min(Math.ceil(totalLaps), Math.floor(player.distance / sim.event.lapDistance) + 1)
  return {
    phase: sim.phase,
    clock: sim.virtualElapsed,
    progress: Math.min(1, player.distance / sim.event.distance),
    lap: currentLap,
    totalLaps,
    position: playerPosition,
    fieldSize: sim.runners.length,
    stamina: player.stamina,
    kickMeter: player.kickMeter,
    kicking: player.kickTimer > 0,
    kickReady: player.kickMeter >= 25 && player.kickCooldown <= 0,
    drafting: player.drafting,
    draftTargetName: draftTarget?.name ?? null,
    surge: player.surgeActive,
    tuck: player.tuckActive,
    leaderboard: order,
    playerFinished: player.finishGameTime !== null,
  }
}

export const EMPTY_RACE_HUD: RaceHudData = {
  phase: 'ready',
  clock: 0,
  progress: 0,
  lap: 1,
  totalLaps: 1,
  position: 3,
  fieldSize: 6,
  stamina: 100,
  kickMeter: 18,
  kicking: false,
  kickReady: false,
  drafting: false,
  draftTargetName: null,
  surge: false,
  tuck: false,
  leaderboard: [],
  playerFinished: false,
}
