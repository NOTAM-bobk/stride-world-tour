import type { Country, SpecialtyId, CelebrationId, WeeklySession, GearSlot, GearInfo, StatKey } from '../types'

export const COUNTRIES: Country[] = [
  { code: 'USA', name: 'United States', flag: '🇺🇸' },
  { code: 'GBR', name: 'Great Britain', flag: '🇬🇧' },
  { code: 'KEN', name: 'Kenya', flag: '🇰🇪' },
  { code: 'AUS', name: 'Australia', flag: '🇦🇺' },
  { code: 'CAN', name: 'Canada', flag: '🇨🇦' },
  { code: 'NOR', name: 'Norway', flag: '🇳🇴' },
  { code: 'ETH', name: 'Ethiopia', flag: '🇪🇹' },
  { code: 'JPN', name: 'Japan', flag: '🇯🇵' },
  { code: 'FRA', name: 'France', flag: '🇫🇷' },
  { code: 'GER', name: 'Germany', flag: '🇩🇪' },
  { code: 'BRA', name: 'Brazil', flag: '🇧🇷' },
  { code: 'JAM', name: 'Jamaica', flag: '🇯🇲' },
]

export const COUNTRY_BY_CODE: Record<string, Country> = Object.fromEntries(
  COUNTRIES.map((c) => [c.code, c]),
)

export const OTHER_COUNTRIES: Record<string, Country> = {
  SUI: { code: 'SUI', name: 'Switzerland', flag: '🇨🇭' },
  SWE: { code: 'SWE', name: 'Sweden', flag: '🇸🇪' },
  ITA: { code: 'ITA', name: 'Italy', flag: '🇮🇹' },
}

export const ALL_COUNTRY_BY_CODE: Record<string, Country> = {
  ...COUNTRY_BY_CODE,
  ...OTHER_COUNTRIES,
}

export const SPECIALTIES: { id: SpecialtyId; name: string; blurb: string; events: string }[] = [
  { id: 'sprint', name: '400 / 800', blurb: 'Fast finishes and fearless front running.', events: '400 m · 800 m' },
  { id: 'mid', name: '800 / 1500', blurb: 'The classic middle-distance kicker.', events: '800 m · 1500 m' },
  { id: 'steeple', name: 'Steeplechase', blurb: 'Barriers, water pits, and rhythm.', events: '3000 m SC' },
  { id: 'long', name: '5K / 10K', blurb: 'Surges, patience, and a deep tank.', events: '5000 m · 10,000 m' },
  { id: 'xc', name: 'Cross Country', blurb: 'Hills, mud, and guts over grass.', events: 'XC 5K · 8K · 10K' },
]

export const CELEBRATIONS: { id: CelebrationId; name: string; blurb: string }[] = [
  { id: 'tape', name: 'Tape break', blurb: 'Arms out, chest through the tape.' },
  { id: 'fist', name: 'Fist pump', blurb: 'A sharp pump to the crowd.' },
  { id: 'sky', name: 'Sky point', blurb: 'One finger to the floodlights.' },
  { id: 'bow', name: 'Low bow', blurb: 'A quiet bow to the stands.' },
]

export const JERSEY_PRESETS: { name: string; primary: string; secondary: string }[] = [
  { name: 'Night Circuit', primary: '#ef6a3a', secondary: '#f6efe2' },
  { name: 'Harbour Blue', primary: '#2776c8', secondary: '#f6efe2' },
  { name: 'Pine Speed', primary: '#1f8a6b', secondary: '#f2c14e' },
  { name: 'Red Line', primary: '#cf3f3f', secondary: '#f6efe2' },
  { name: 'Gold Standard', primary: '#e8b931', secondary: '#122233' },
  { name: 'Royal Violet', primary: '#6c55c8', secondary: '#f6efe2' },
]

export const WEEKLY_SESSIONS: WeeklySession[] = [
  {
    id: 'intervals',
    name: 'Intervals',
    duration: '45 min',
    blurb: '6 × 400 m at goal pace. Sharpens speed and the closing kick.',
    stat: 'topSpeed',
    statGain: 1,
    energy: -16,
    strain: 18,
    xp: 45,
  },
  {
    id: 'tempo',
    name: 'Tempo run',
    duration: '35 min',
    blurb: 'Controlled threshold work. Builds stamina and running form.',
    stat: 'stamina',
    statGain: 1,
    energy: -12,
    strain: 10,
    xp: 40,
  },
  {
    id: 'hills',
    name: 'Hills & strides',
    duration: '40 min',
    blurb: 'Short hill reps and fast strides. Power for the final straight.',
    stat: 'kick',
    statGain: 1,
    energy: -14,
    strain: 14,
    xp: 40,
  },
  {
    id: 'long',
    name: 'Long run',
    duration: '60 min',
    blurb: 'Easy miles. Builds endurance and speeds up recovery.',
    stat: 'recovery',
    statGain: 1,
    energy: -8,
    strain: 6,
    xp: 35,
  },
  {
    id: 'strides',
    name: 'Drills & form',
    duration: '25 min',
    blurb: 'Cadence work and relaxed speed. Keeps the engine smooth.',
    stat: 'form',
    statGain: 1,
    energy: -6,
    strain: 4,
    xp: 30,
  },
  {
    id: 'rest',
    name: 'Rest & rehab',
    duration: 'Full day',
    blurb: 'Recover energy, lower strain, and heal a minor injury faster.',
    energy: 28,
    strain: -24,
    xp: 0,
  },
]

export const STAT_META: Record<StatKey, { label: string; blurb: string }> = {
  topSpeed: { label: 'Top speed', blurb: 'Raises your top-end pace.' },
  acceleration: { label: 'Acceleration', blurb: 'Faster starts and quicker surges.' },
  stamina: { label: 'Stamina', blurb: 'Slows energy drain during hard efforts.' },
  form: { label: 'Form', blurb: 'Improves efficiency and drafting.' },
  kick: { label: 'Kick', blurb: 'Stronger closing burst and faster kick refill.' },
  jump: { label: 'Jump / hurdle', blurb: 'Helps over barriers in steeplechase.' },
  recovery: { label: 'Recovery', blurb: 'Restores more energy each week.' },
}

export const GEAR_ORDER: GearSlot[] = ['shoes', 'jersey', 'socks', 'shorts']

export const GEAR_INFO: Record<GearSlot, GearInfo> = {
  shoes: {
    slot: 'shoes',
    name: 'Shoes',
    tiers: ['Trainers', 'Basic spikes', 'Carbon racers', 'Super-spikes'],
    stat: 'topSpeed',
    blurb: 'Lighter shoes return more speed on the home straight.',
  },
  jersey: {
    slot: 'jersey',
    name: 'Jersey',
    tiers: ['Cotton tee', 'Team singlet', 'Aero mesh', 'Pro elite kit'],
    stat: 'form',
    blurb: 'A better kit keeps you cool and efficient.',
  },
  socks: {
    slot: 'socks',
    name: 'Socks',
    tiers: ['Crew', 'Quarter', 'Compression', 'Carbon-weave'],
    stat: 'kick',
    blurb: 'Support that keeps the lower legs fresh for the kick.',
  },
  shorts: {
    slot: 'shorts',
    name: 'Shorts',
    tiers: ['Gym shorts', '3" split', 'Racing tights', 'Elite half-tights'],
    stat: 'stamina',
    blurb: 'Less drag means less wasted energy.',
  },
}

export const GEAR_COSTS = [0, 300, 850, 1800]
