import { ARCHETYPE_LABEL } from './roster'
import { RANKS } from './ranks'
import type { EventInfo, RankId, Venue } from '../types'

export interface BoothRunner {
  name: string
  team: string
  countryCode: string
  archetype: keyof typeof ARCHETYPE_LABEL
}

export function kickoffLine(venue: Venue, event: EventInfo, playerName: string, rank: RankId): string {
  return `Welcome to ${venue.name} in ${venue.city} for the ${event.name}! ${playerName} lines up in the ${RANKS[rank].name} field.`
}

export function lineupLine(field: BoothRunner[], event: EventInfo): string {
  const [a, b, c] = field
  if (!a) return `The ${event.shortName} field is ready to go.`
  const parts = [`Watch ${a.name} of ${a.team}`]
  if (b) parts.push(`${b.name} from ${b.team}`)
  if (c) parts.push(`and ${c.name}, the ${c.countryCode} standout`)
  return `${parts.join(', ')}.`
}

export function startLine(venue: Venue, playerName: string): string {
  return `And they're off at ${venue.city}! ${playerName} gets away cleanly, and the field is already sorting itself out.`
}

export function leaderLine(leader: BoothRunner, lap: number, event: EventInfo): string {
  if (leader.archetype === 'frontrunner') {
    return `${leader.name} of ${leader.team} is pushing the pace early — the frontrunner is making this honest!`
  }
  if (leader.archetype === 'grinder') {
    return `${leader.name} has taken over at the front. The ${leader.team} runner is grinding out even splits!`
  }
  return `${leader.name} from ${leader.team} leads the way through ${event.shortName} lap ${Math.max(1, lap)}.`
}

export function chaserLine(runner: BoothRunner, position: number, playerName: string): string {
  if (runner.archetype === 'sitAndKick') {
    return `${runner.name} is sitting in ${position === 2 ? 'second' : 'the pack'}, saving the legs for one big kick. ${playerName} has to watch that move.`
  }
  if (runner.archetype === 'closer') {
    return `Keep an eye on ${runner.name}. The ${runner.team} closer is lurking in ${position === 2 ? 'second' : 'the chasing group'}.`
  }
  if (runner.archetype === 'surger') {
    return `${runner.name} is winding up for a surge. The ${runner.countryCode} runner likes to break fields on the back straight.`
  }
  return `${runner.name} from ${runner.team} is holding position in ${position}${position === 2 ? 'nd' : position === 3 ? 'rd' : 'th'}, right in the mix.`
}

export function draftLine(target: BoothRunner): string {
  return `Smart running from the rail — tucked right behind ${target.name} and saving energy.`
}

export function rivalLine(runner: BoothRunner, playerName: string): string {
  return `${runner.name} is right on ${playerName}'s shoulder. The ${runner.team} runner is not letting this one go.`
}

export function bellLine(leader: BoothRunner, second: BoothRunner | undefined, event: EventInfo): string {
  const chase = second ? ` with ${second.name} of ${second.team} giving chase` : ''
  return `There's the bell! ${leader.name} leads the ${event.shortName}${chase}. One lap to go!`
}

export function kickLine(playerName: string, rival: BoothRunner | undefined): string {
  if (rival) {
    return `HERE COMES ${playerName.toUpperCase()}! ${rival.name} has to respond as the crowd erupts!`
  }
  return `HERE COMES ${playerName.toUpperCase()}! The kick is on and this crowd loves it!`
}

export function lastLapLine(leader: BoothRunner, playerName: string): string {
  return `${leader.name} is hanging on at the front, but ${playerName} is closing fast. Listen to this crowd!`
}

export function finishLine(
  playerName: string,
  playerPlace: number,
  winner: BoothRunner | null,
  second: BoothRunner | null,
  venue: Venue,
  event: EventInfo,
): string {
  const runnerUp = second ? ` ${second.name} of ${second.team} takes second.` : ''
  if (playerPlace === 1 && winner?.name === playerName) {
    return `ACROSS THE LINE! ${playerName} wins the ${event.shortName} at ${venue.city}!${runnerUp}`
  }
  const champ = winner ? `${winner.name} of ${winner.team} takes the win.` : 'We have a winner!'
  return `ACROSS THE LINE! ${champ}${runnerUp} ${playerName} finishes ${playerPlace}${playerPlace === 2 ? 'nd' : playerPlace === 3 ? 'rd' : 'th'}.`
}

export function prLine(playerName: string, event: EventInfo): string {
  return `A brand-new personal best for ${playerName} in the ${event.shortName}!`
}

export function rankLine(rank: RankId): string {
  const line = RANKS[rank]
  return `The standard is rising: this is the ${line.name} division, where every place matters.`
}
