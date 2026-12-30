import type { Archetype, EventId, RankId, RosterRunner } from '../types'

/**
 * Real athlete names and teams from Athletic.net performance lists.
 * Every runner keeps a source URL so the in-game field can be traced back to the list.
 */
const SRC = {
  hsBoys1600: 'https://www.athletic.net/TrackAndField/rankings/list/168416/m/1600m',
  hsBoys3200: 'https://www.athletic.net/TrackAndField/rankings/list/168416/m/3200m',
  hsGirls3200: 'https://www.athletic.net/TrackAndField/rankings/list/168416/f/3200m',
  collegeMen5k: 'https://www.athletic.net/TrackAndField/rankings/list/168179/m/5000m',
  collegeWomen5k: 'https://www.athletic.net/TrackAndField/rankings/list/168179/f/5000m',
  club3200: 'https://www.athletic.net/TrackAndField/rankings/list/168179/m/3200m',
  trials1500: 'https://www.athletic.net/TrackAndField/rankings/list/156928/m/1500m',
  worldMen1500: 'https://www.athletic.net/TrackAndField/rankings/list/155936/m/1500m',
  worldWomen1500: 'https://www.athletic.net/TrackAndField/rankings/list/155936/f/1500m',
  olympics1500: 'https://www.athletic.net/TrackAndField/rankings/list/147301/m/1500m',
} as const

type Seed = [
  id: string,
  name: string,
  team: string,
  countryCode: string,
  country: string,
  archetype: Archetype,
  primary: string,
  secondary: string,
  skinTone: number,
  sourceUrl: string,
  listNote: string,
]

const seeds: Seed[] = [
  // HS JV — underclass standouts from the 2026 high school 3200 m lists
  ['leah-starkey', 'Leah Starkey', 'Ocean-NJ', 'USA', 'United States', 'closer', '#f2c14e', '#15283b', 0, SRC.hsGirls3200, '2026 HS girls 3200 m list · grade 10'],
  ['marcelo-mantecon', 'Marcelo Mantecon', 'Belen Jesuit Prep', 'USA', 'United States', 'frontrunner', '#2c7bc0', '#f6efe2', 1, SRC.hsBoys3200, '2026 HS boys 3200 m list · grade 11'],
  ['oliver-horton', 'Oliver Horton', 'Coronado', 'USA', 'United States', 'grinder', '#d94a3d', '#f6efe2', 0, SRC.hsBoys3200, '2026 HS boys 3200 m list · grade 11'],
  ['mia-sirois', 'Mia Sirois', 'Barrington', 'USA', 'United States', 'sitAndKick', '#1f8a6b', '#f6efe2', 0, SRC.hsGirls3200, '2026 HS girls 3200 m list · grade 11'],
  ['brooks-barbee', 'Brooks Barbee', 'Christ School', 'USA', 'United States', 'surger', '#e7ad28', '#15283b', 1, SRC.hsBoys3200, '2026 HS boys 3200 m list'],

  // HS Varsity — top of the 2026 high school 1600 m and 3200 m lists
  ['jackson-spencer', 'Jackson Spencer', 'Herriman', 'USA', 'United States', 'frontrunner', '#ef6a3a', '#f6efe2', 0, SRC.hsBoys1600, '2026 HS boys 1600 m & 3200 m lists · No. 1'],
  ['carter-smith', 'Carter Smith', 'Mifflin County', 'USA', 'United States', 'sitAndKick', '#2c5db0', '#f6efe2', 0, SRC.hsBoys1600, '2026 HS boys 1600 m list · No. 2'],
  ['brian-burns', 'Brian Burns', 'Bentonville', 'USA', 'United States', 'grinder', '#c73c3c', '#f6efe2', 0, SRC.hsBoys1600, '2026 HS boys 1600 m list · No. 3'],
  ['averi-lowen', 'Averi Lowen', 'Bowdon', 'USA', 'United States', 'closer', '#f2c14e', '#15283b', 0, SRC.hsGirls3200, '2026 HS girls 3200 m list · No. 1'],
  ['dylan-rowell', 'Dylan Rowell', 'Anacortes', 'USA', 'United States', 'surger', '#228a72', '#f6efe2', 0, SRC.hsBoys1600, '2026 HS boys 1600 m list · No. 4'],

  // College — 2026 NCAA outdoor 5000 m lists
  ['habtom-samuel', 'Habtom Samuel', 'New Mexico', 'USA', 'United States', 'surger', '#c73c3c', '#f6efe2', 2, SRC.collegeMen5k, '2026 NCAA men’s 5000 m list · No. 1'],
  ['jane-hedengren', 'Jane Hedengren', 'BYU', 'USA', 'United States', 'closer', '#2c5db0', '#f6efe2', 0, SRC.collegeWomen5k, '2026 NCAA women’s 5000 m list · No. 1'],
  ['simeon-birnbaum', 'Simeon Birnbaum', 'Oregon', 'USA', 'United States', 'sitAndKick', '#1f7a52', '#f2c14e', 0, SRC.collegeMen5k, '2026 NCAA men’s 5000 m list'],
  ['pamela-kosgei', 'Pamela Kosgei', 'New Mexico', 'USA', 'United States', 'frontrunner', '#d94a3d', '#f6efe2', 2, SRC.collegeWomen5k, '2026 NCAA women’s 5000 m list · No. 2'],
  ['myles-hogan', 'Myles Hogan', 'Princeton', 'USA', 'United States', 'grinder', '#e57a2e', '#15283b', 0, SRC.collegeMen5k, '2026 NCAA men’s 5000 m list · No. 10'],

  // Club — club runners from the 2026 college-level 3200 m list
  ['charlie-vickery', 'Charlie Vickery', '49er Running Club', 'USA', 'United States', 'grinder', '#1f8a6b', '#f6efe2', 0, SRC.club3200, '2026 club 3200 m list · No. 1'],
  ['stephen-nunn', 'Stephen Nunn', '49er Running Club', 'USA', 'United States', 'sitAndKick', '#2c7bc0', '#f6efe2', 0, SRC.club3200, '2026 club 3200 m list · No. 2'],
  ['michael-fiumara', 'Michael Fiumara', '49er Running Club', 'USA', 'United States', 'frontrunner', '#cf3f3f', '#f6efe2', 0, SRC.club3200, '2026 club 3200 m list · No. 3'],
  ['xiaowang-wang', 'Xiaowang Wang', 'Running Club at UCI', 'USA', 'United States', 'closer', '#e8b931', '#15283b', 1, SRC.club3200, '2026 club 3200 m list · No. 4'],
  ['andrew-brancaccio', 'Andrew Brancaccio', '49er Running Club', 'USA', 'United States', 'surger', '#6a58bd', '#f6efe2', 0, SRC.club3200, '2026 club 3200 m list · No. 5'],

  // National Trials — 2025 USATF National Senior Outdoor Championships 1500 m
  ['jonah-koech', 'Jonah Koech', 'Under Armour', 'USA', 'United States', 'frontrunner', '#ef6a3a', '#f6efe2', 2, SRC.trials1500, '2025 USATF Outdoor Championships 1500 m · No. 1'],
  ['ethan-strand', 'Ethan Strand', 'Nike Swoosh TC', 'USA', 'United States', 'closer', '#2c5db0', '#f6efe2', 0, SRC.trials1500, '2025 USATF Outdoor Championships 1500 m · No. 2'],
  ['cole-hocker', 'Cole Hocker', 'Nike Swoosh TC', 'USA', 'United States', 'sitAndKick', '#d94a3d', '#f6efe2', 0, SRC.trials1500, '2025 USATF Outdoor Championships 1500 m · No. 3'],
  ['yared-nuguse', 'Yared Nuguse', 'On Running', 'USA', 'United States', 'surger', '#1f7a52', '#f6efe2', 1, SRC.trials1500, '2025 USATF Outdoor Championships 1500 m · No. 4'],
  ['hobbs-kessler', 'Hobbs Kessler', 'United States', 'USA', 'United States', 'grinder', '#e8b931', '#15283b', 0, 'https://www.athletic.net/TrackAndField/rankings/list/167953/m/1500m', '2026 US club 1500 m list · No. 2'],

  // World Championships — 2025 World 1500 m performance lists
  ['faith-kipyegon', 'Faith Kipyegon', 'Kenya', 'KEN', 'Kenya', 'closer', '#c73c3c', '#1b7a4c', 3, SRC.worldWomen1500, '2025 World women’s 1500 m list · No. 1'],
  ['gudaf-tsegay', 'Gudaf Tsegay', 'Ethiopia', 'ETH', 'Ethiopia', 'surger', '#1f8a6b', '#f2c14e', 3, SRC.worldWomen1500, '2025 World women’s 1500 m list · No. 2'],
  ['jessica-hull', 'Jessica Hull', 'Australia', 'AUS', 'Australia', 'sitAndKick', '#e8b931', '#1b4c86', 0, SRC.worldWomen1500, '2025 World women’s 1500 m list · No. 4'],
  ['azeddine-habz', 'Azeddine Habz', 'France', 'FRA', 'France', 'frontrunner', '#2c5db0', '#f6efe2', 2, SRC.worldMen1500, '2025 World men’s 1500 m list · No. 1'],
  ['george-mills', 'George Mills', 'Great Britain', 'GBR', 'Great Britain', 'grinder', '#d94a3d', '#f6efe2', 0, SRC.worldMen1500, '2025 World men’s 1500 m list · No. 3'],

  // Olympics — 2024 Paris Olympic 1500 m finalists from Athletic.net
  ['jakob-ingebrigtsen', 'Jakob Ingebrigtsen', 'Norway', 'NOR', 'Norway', 'frontrunner', '#c73c3c', '#15283b', 0, SRC.olympics1500, '2024 Paris Olympics 1500 m list · No. 1'],
  ['cole-hocker-olympics', 'Cole Hocker', 'United States', 'USA', 'United States', 'closer', '#2c5db0', '#f6efe2', 0, SRC.olympics1500, '2024 Paris Olympics 1500 m · No. 2'],
  ['josh-kerr', 'Josh Kerr', 'Great Britain', 'GBR', 'Great Britain', 'sitAndKick', '#1f4f9c', '#f6efe2', 0, SRC.olympics1500, '2024 Paris Olympics 1500 m · No. 3'],
  ['yared-nuguse-olympics', 'Yared Nuguse', 'United States', 'USA', 'United States', 'grinder', '#1f7a52', '#f6efe2', 1, SRC.olympics1500, '2024 Paris Olympics 1500 m · No. 4'],
  ['timothy-cheruiyot', 'Timothy Cheruiyot', 'Kenya', 'KEN', 'Kenya', 'surger', '#d94a3d', '#1b7a4c', 3, SRC.olympics1500, '2024 World 1500 m list · No. 5'],
]

export const ALL_ROSTER: RosterRunner[] = seeds.map(
  ([id, name, team, countryCode, country, archetype, primary, secondary, skinTone, sourceUrl, listNote]) => ({
    id,
    name,
    team,
    countryCode,
    country,
    archetype,
    colors: { primary, secondary },
    skinTone,
    sourceUrl,
    listNote,
  }),
)

const RANK_ROSTER_IDS: Record<RankId, string[]> = {
  HS_JV: ['leah-starkey', 'marcelo-mantecon', 'oliver-horton', 'mia-sirois', 'brooks-barbee'],
  HS_VARSITY: ['jackson-spencer', 'carter-smith', 'brian-burns', 'averi-lowen', 'dylan-rowell'],
  COLLEGE: ['habtom-samuel', 'jane-hedengren', 'simeon-birnbaum', 'pamela-kosgei', 'myles-hogan'],
  CLUB: ['charlie-vickery', 'stephen-nunn', 'michael-fiumara', 'xiaowang-wang', 'andrew-brancaccio'],
  TRIALS: ['jonah-koech', 'ethan-strand', 'cole-hocker', 'yared-nuguse', 'hobbs-kessler'],
  WORLDS: ['faith-kipyegon', 'gudaf-tsegay', 'jessica-hull', 'azeddine-habz', 'george-mills'],
  OLYMPICS: ['jakob-ingebrigtsen', 'cole-hocker-olympics', 'josh-kerr', 'yared-nuguse-olympics', 'timothy-cheruiyot'],
}

export const ROSTER_BY_RANK = Object.fromEntries(
  (Object.keys(RANK_ROSTER_IDS) as RankId[]).map((rank) => [
    rank,
    RANK_ROSTER_IDS[rank].map((id) => ALL_ROSTER.find((runner) => runner.id === id)!),
  ]),
) as Record<RankId, RosterRunner[]>

export const ARCHETYPE_LABEL: Record<Archetype, string> = {
  frontrunner: 'Frontrunner',
  sitAndKick: 'Sit-and-kick',
  grinder: 'Even-split grinder',
  surger: 'Surge specialist',
  closer: 'Closing kicker',
}

export const ROSTER_SOURCES = [
  { label: 'High School 2026 lists', url: SRC.hsBoys1600 },
  { label: 'NCAA 2026 5000 m lists', url: SRC.collegeMen5k },
  { label: '2025 USATF 1500 m', url: SRC.trials1500 },
  { label: '2025 World 1500 m', url: SRC.worldMen1500 },
  { label: '2024 Paris Olympic 1500 m', url: SRC.olympics1500 },
]

export function getEventRoster(rank: RankId, eventId: EventId): RosterRunner[] {
  // The real athlete pool stays the same across events; order rotates slightly for shorter events.
  const base = ROSTER_BY_RANK[rank] ?? []
  if (eventId === '400m' || eventId === '800m') {
    return [...base.slice(1), base[0]]
  }
  return base
}

export function findRosterRunner(id: string): RosterRunner | undefined {
  return ALL_ROSTER.find((r) => r.id === id)
}
