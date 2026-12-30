import type { RankId, RankInfo } from '../types'

export const RANK_ORDER: RankId[] = [
  'HS_JV',
  'HS_VARSITY',
  'COLLEGE',
  'CLUB',
  'TRIALS',
  'WORLDS',
  'OLYMPICS',
]

export const RANKS: Record<RankId, RankInfo> = {
  HS_JV: {
    id: 'HS_JV',
    name: 'High School JV',
    shortName: 'HS JV',
    tier: 1,
    blurb: 'Local dual meets and your first racing spikes.',
    color: '#62b6e8',
    baselineOvr: 56,
    paceScale: 1.18,
    promoteAt: 100,
    purseScale: 0.15,
  },
  HS_VARSITY: {
    id: 'HS_VARSITY',
    name: 'High School Varsity',
    shortName: 'Varsity',
    tier: 2,
    blurb: 'District and state meets. The first real rivalries.',
    color: '#f2c14e',
    baselineOvr: 62,
    paceScale: 1.12,
    promoteAt: 100,
    purseScale: 0.3,
  },
  COLLEGE: {
    id: 'COLLEGE',
    name: 'Collegiate',
    shortName: 'College',
    tier: 3,
    blurb: 'NCAA-style championships, travel squads, and a deeper talent pool.',
    color: '#7dd3a8',
    baselineOvr: 69,
    paceScale: 1.07,
    promoteAt: 100,
    purseScale: 0.5,
  },
  CLUB: {
    id: 'CLUB',
    name: 'Club / Semi-Pro',
    shortName: 'Club',
    tier: 4,
    blurb: 'Open circuits, small contracts, and big fields.',
    color: '#ef7d57',
    baselineOvr: 75,
    paceScale: 1.05,
    promoteAt: 110,
    purseScale: 0.75,
  },
  TRIALS: {
    id: 'TRIALS',
    name: 'National Trials',
    shortName: 'Trials',
    tier: 5,
    blurb: 'One race to make the team. The standard is unforgiving.',
    color: '#f59f4f',
    baselineOvr: 81,
    paceScale: 1.02,
    promoteAt: 115,
    purseScale: 1,
  },
  WORLDS: {
    id: 'WORLDS',
    name: 'World Championships',
    shortName: 'Worlds',
    tier: 6,
    blurb: 'Global elite fields under the brightest lights.',
    color: '#f3d36b',
    baselineOvr: 87,
    paceScale: 0.99,
    promoteAt: 130,
    purseScale: 1.6,
  },
  OLYMPICS: {
    id: 'OLYMPICS',
    name: 'Olympic Games',
    shortName: 'Olympics',
    tier: 7,
    blurb: 'The pinnacle. A place in the history books is on the line.',
    color: '#f6e3a1',
    baselineOvr: 93,
    paceScale: 0.97,
    promoteAt: 999,
    purseScale: 2.2,
  },
}

export function rankIndex(rank: RankId): number {
  return RANK_ORDER.indexOf(rank)
}

export function nextRank(rank: RankId): RankId | null {
  const i = rankIndex(rank)
  return i >= 0 && i < RANK_ORDER.length - 1 ? RANK_ORDER[i + 1] : null
}
