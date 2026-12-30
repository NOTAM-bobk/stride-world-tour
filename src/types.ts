export type Season = 'XC' | 'INDOOR' | 'OUTDOOR' | 'BREAK'

export type RankId =
  | 'HS_JV'
  | 'HS_VARSITY'
  | 'COLLEGE'
  | 'CLUB'
  | 'TRIALS'
  | 'WORLDS'
  | 'OLYMPICS'

export type EventId =
  | '400m'
  | '800m'
  | '1500m'
  | '3000m_SC'
  | '5000m'
  | '10000m'
  | 'XC_5K'
  | 'XC_8K'
  | 'XC_10K'

export type Surface = 'track' | 'grass'

export type StatKey =
  | 'topSpeed'
  | 'acceleration'
  | 'stamina'
  | 'form'
  | 'kick'
  | 'jump'
  | 'recovery'

export type RunnerStats = Record<StatKey, number>

export type GearSlot = 'shoes' | 'jersey' | 'socks' | 'shorts'

export type GearLoadout = Record<GearSlot, number>

export type SpecialtyId = 'sprint' | 'mid' | 'steeple' | 'long' | 'xc'

export type CelebrationId = 'tape' | 'fist' | 'sky' | 'bow'

export type Archetype = 'frontrunner' | 'sitAndKick' | 'grinder' | 'surger' | 'closer'

export type WeeklySessionId = 'intervals' | 'tempo' | 'hills' | 'long' | 'strides' | 'rest'

export type RaceMode = 'official' | 'quick'

export type TabId = 'hub' | 'tour' | 'athlete'

export interface Country {
  code: string
  name: string
  flag: string
}

export interface RunnerColors {
  primary: string
  secondary: string
}

export interface Athlete {
  name: string
  division: 'women' | 'men'
  countryCode: string
  team: string
  colors: RunnerColors
  specialty: SpecialtyId
  celebration: CelebrationId
}

export interface RosterRunner {
  id: string
  name: string
  team: string
  countryCode: string
  country: string
  archetype: Archetype
  colors: RunnerColors
  skinTone: number
  sourceUrl: string
  listNote: string
}

export interface RankInfo {
  id: RankId
  name: string
  shortName: string
  tier: number
  blurb: string
  color: string
  baselineOvr: number
  paceScale: number
  promoteAt: number
  purseScale: number
}

export interface EventInfo {
  id: EventId
  name: string
  shortName: string
  distance: number
  lapDistance: number
  surface: Surface
  baseDuration: number
  clockScale: number
  steeple: boolean
  blurb: string
  focus: StatKey[]
}

export interface Venue {
  id: string
  name: string
  city: string
  country: string
  countryCode: string
  flag: string
  lat: number
  lon: number
  surface: Surface
  elevationFt: number
  weather: string
  tempF: number
  purse: number
  xpMultiplier: number
  requiredRank: RankId
  travelCost: number
  blurb: string
  accent: string
  events: EventId[]
}

export interface GearInfo {
  slot: GearSlot
  name: string
  tiers: string[]
  stat: StatKey
  blurb: string
}

export interface MinorInjury {
  name: string
  weeksRemaining: number
  speedPenalty: number
}

export interface WeeklySession {
  id: WeeklySessionId
  name: string
  duration: string
  blurb: string
  stat?: StatKey
  statGain?: number
  energy: number
  strain: number
  xp: number
  cash?: number
}

export interface CareerResult {
  id: string
  mode: RaceMode
  meetName: string
  venueId: string
  venueName: string
  eventId: EventId
  eventName: string
  place: number
  fieldSize: number
  time: number
  pr: boolean
  xp: number
  cash: number
  rankPoints: number
  weekLabel: string
  rows: RaceResultRow[]
}

export interface RaceResultRow {
  id: string
  name: string
  team: string
  countryCode: string
  isPlayer: boolean
  place: number
  time: number
  gap: number
  lane: number
  colors: RunnerColors
}

export interface AthleteState {
  name: string
  division: 'women' | 'men'
  countryCode: string
  team: string
  colors: RunnerColors
  specialty: SpecialtyId
  celebration: CelebrationId
  stats: RunnerStats
  gear: GearLoadout
  xp: number
  money: number
  energy: number
  strain: number
  injury: MinorInjury | null
  rank: RankId
  rankPoints: number
  year: number
  week: number
  age: number
  prs: Partial<Record<EventId, number>>
  medals: { gold: number; silver: number; bronze: number }
  career: {
    races: number
    wins: number
    podiums: number
    officialRaces: number
    quickRaces: number
    bestPlace: number | null
  }
  hallOfFameScore: number
  weeklySession: WeeklySessionId | null
  results: CareerResult[]
  news: string[]
  createdAt: number
}

export interface RaceSetup {
  mode: RaceMode
  eventId: EventId
  venueId: string
  meetName: string
  rank: RankId
  travelCost?: number
}

export interface RaceReward {
  xp: number
  cash: number
  rankPoints: number
  pr: boolean
  prBefore?: number
  promotedTo: RankId | null
}

export interface RaceOutcome {
  setup: RaceSetup
  place: number
  fieldSize: number
  time: number
  rows: RaceResultRow[]
  pr: boolean
  prBefore?: number
  xpEarned: number
  cashEarned: number
  travelCost: number
  rankPointsEarned: number
  promotedTo: RankId | null
  newRankPoints: number
  injuryTriggered: boolean
}

export interface OfficialMeet {
  eventId: EventId
  venueId: string
  meetName: string
  season: Season
  week: number
  year: number
  label: string
}
