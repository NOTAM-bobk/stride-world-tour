/* ------------------------------------------------------------------ *
 * Road to Olympics: World Tour — shared domain types
 * ------------------------------------------------------------------ */

export type Season = 'XC' | 'INDOOR' | 'OUTDOOR' | 'BREAK';

export type RankId =
  | 'HS_JV'
  | 'HS_VARSITY'
  | 'COLLEGE'
  | 'CLUB'
  | 'TRIALS'
  | 'WORLDS'
  | 'OLYMPICS';

export type EventId =
  | '200m'
  | '400m'
  | '600m'
  | '800m'
  | '1000m'
  | '1500m'
  | '2000m_SC'
  | '3000m_SC'
  | '5000m'
  | '10000m'
  | 'XC_5K'
  | 'XC_6K'
  | 'XC_8K'
  | 'XC_10K';

export type CameraMode = 'THIRD_PERSON' | 'FIRST_PERSON';
export type Division = 'MALE' | 'FEMALE';
export type Difficulty = 'CASUAL' | 'COMPETITIVE' | 'PURIST';

export type FocusId = 'SPRINT' | 'MIDDLE' | 'STEEPLE' | 'DISTANCE' | 'XC';

export type CelebrationId =
  | 'TAPE_BREAK'
  | 'FIST_PUMP'
  | 'SKY_POINT'
  | 'LOW_BOW'
  | 'AIRPLANE'
  | 'CHEST_THUMP'
  | 'KNEE_SLIDE';

export type HairStyle = 'SHORT' | 'CURLS' | 'BUZZ' | 'PONYTAIL' | 'BRAIDS' | 'LOCS';

export type StatKey =
  | 'topSpeed'
  | 'acceleration'
  | 'stamina'
  | 'form'
  | 'kick'
  | 'jump'
  | 'recovery';

export type GearSlot = 'shoes' | 'jersey' | 'socks' | 'shorts' | 'nutrition';

export type VenueMode = 'INDOOR' | 'OUTDOOR' | 'XC';

export type WeatherKind =
  | 'CLEAR'
  | 'WARM'
  | 'HOT'
  | 'COOL'
  | 'RAIN'
  | 'HEADWIND'
  | 'TAILWIND'
  | 'HUMID'
  | 'OVERCAST'
  | 'STORM';

/** How hard a meet's field is. Harder meets pay more cash and XP. */
export type MeetDifficulty = 'EASY' | 'NORMAL' | 'HARD' | 'VERY_HARD';

/** How a runner reacts after crossing the finish line. */
export type FinishMood = 'CELEBRATE' | 'HANDS_KNEES' | 'COLLAPSE';

export type BotArchetype = 'FRONTRUNNER' | 'SIT_KICK' | 'GRINDER' | 'RABBIT' | 'RIVAL';

export type ActionId =
  | 'intervals'
  | 'tempo'
  | 'hills'
  | 'longRun'
  | 'strides'
  | 'gym'
  | 'altitude'
  | 'rest'
  | 'iceBath'
  | 'therapy'
  | 'pool'
  | 'yoga'
  | 'nutrition'
  | 'classes'
  | 'workShift'
  | 'psych';

export type ActionGroup = 'TRAIN' | 'RECOVER' | 'LIFE';

export interface RunnerStats {
  topSpeed: number;
  acceleration: number;
  stamina: number;
  form: number;
  kick: number;
  jump: number;
  recovery: number;
}

export interface GearLoadout {
  shoesId: string;
  jerseyId: string;
  socksId: string;
  shortsId: string;
  nutritionId: string;
}

export interface GearTiers {
  shoes: number;
  jersey: number;
  socks: number;
  shorts: number;
  nutrition: number;
}

export interface MinorInjury {
  id: string;
  name: string;
  weeksRemaining: number;
  speedPenalty: number;
}

export interface RunnerProfile {
  name: string;
  division: Division;
  skinTone: number;
  hairStyle: HairStyle;
  hairColor: string;
  build: number;
  height: number;
  focus: FocusId;
  countryCode: string;
  school: string;
  colorPrimary: string;
  colorSecondary: string;
  celebration: CelebrationId;
  bibNumber: number;
}

export interface RankProgress {
  rating: number;
  races: number;
  championships: number;
  championshipBest: number | null;
}

export interface MedalCount {
  gold: number;
  silver: number;
  bronze: number;
}

export interface EventMarker {
  time: number;
  year: number;
}

export interface GhostSample {
  t: number;
  s: number;
}

export interface GhostProfile {
  time: number;
  year: number;
  samples: GhostSample[];
  label: string;
}

export interface NewsItem {
  id: string;
  year: number;
  week: number;
  text: string;
  tone: 'info' | 'good' | 'gold' | 'warn';
}

export interface WeeklyFlags {
  raced: boolean;
  usedActions: ActionId[];
  restCount: number;
  classAttended: boolean;
  /** Team-room tasks done this week (squad session, pep talk). */
  teamDone: string[];
  /** Rival rematches run this week (max one). */
  rematches: number;
}

export interface SponsorState {
  id: string;
  acceptedYear: number;
  acceptedWeek: number;
  progress: number;
}

/** Weekly goal kinds. Progress is read from the current career state. */
export type MissionKind = 'TRAIN' | 'RACE' | 'PODIUM' | 'WIN' | 'PR' | 'LIFE' | 'RECOVER' | 'CLASS';

/** One goal of the week, frozen when the week's goals are created. */
export interface FrozenGoal {
  kind: MissionKind;
  target: number;
  xp: number;
  money: number;
}

export interface WeeklyMissionsState {
  weekKey: string; // `${year}-${week}` — the week the goals belong to
  goals: FrozenGoal[]; // the three goals for this week
  claimed: string[]; // mission ids claimed this week
}

/** Consecutive weeks with at least one race. Builds a race XP bonus. */
export interface MomentumState {
  weeks: number;
  best: number;
}

/** BitLife-style life meters: how happy and how famous the athlete is. */
export interface LifeState {
  happiness: number; // 0..100
  fame: number; // 0..100
  owned: string[]; // lifestyle item ids
  usedThisWeek: string[]; // life activity ids done this week
}

export interface LifeActivityDef {
  id: string;
  name: string;
  icon: string;
  blurb: string;
  color: string;
  cost: number;
  energyCost: number; // positive drains energy, negative restores it
  strain: number; // positive adds strain, negative relieves it
  xp: number;
  happiness: number;
  fame: number;
  rankMin?: number;
  /** Special effect: resets strain and refills energy. */
  vacation?: boolean;
}

export type LifestyleCategory = 'TRAINING' | 'RECOVERY' | 'CAREER' | 'LIFESTYLE';

export interface LifestyleDef {
  id: string;
  name: string;
  icon: string;
  category: LifestyleCategory;
  cost: number;
  blurb: string;
  color: string;
  rankMin?: number;
  statGain?: Partial<RunnerStats>;
  /** Extra strain removed every week. */
  weeklyStrain?: number;
  /** Extra XP on races and weekly actions (0.1 = +10%). */
  xpBonus?: number;
  /** Extra prize money on every race (0.1 = +10%). */
  prizeBonus?: number;
  /** Cuts weeks off every new injury (minimum 1 week). */
  injuryRelief?: number;
  fame?: number;
  happiness?: number;
}

export type RivalTone = 'callout' | 'gloat' | 'salt';

export interface RivalLastMeet {
  venueId: string;
  eventId: EventId;
  year: number;
  week: number;
}

export interface RivalState {
  id: string;
  name: string;
  countryCode: string;
  archetype: BotArchetype;
  colorPrimary: string;
  colorSecondary: string;
  wins: number;
  losses: number;
  sinceRank: RankId;
  seed: number;
  /** Rivalry heat 0..100. Rises with every head-to-head. */
  heat: number;
  /** Latest trash-talk line from the rival. */
  talk: string | null;
  talkTone: RivalTone | null;
  /** Where the last head-to-head took place (for a rematch). */
  lastMeet: RivalLastMeet | null;
  /** True once the rivalry payoff has been paid. */
  payoffClaimed: boolean;
  /** Rematches run against this rival. */
  rematches: number;
}

/** A runner who joined the player's team from a race result. */
export interface TeammateState {
  id: string;
  name: string;
  countryCode: string;
  archetype: BotArchetype;
  colorPrimary: string;
  colorSecondary: string;
  sinceRank: RankId;
  sinceYear: number;
  sinceWeek: number;
}

/* ----------------------------- Daily goals ----------------------------- */

export type DailyGoalKind = 'SESSION' | 'TRAIN' | 'RECOVER' | 'LIFE' | 'TEAM';

export interface FrozenDailyGoal {
  kind: DailyGoalKind;
  target: number;
  xp: number;
  money: number;
}

export interface DailyState {
  /** Local calendar day the goals belong to (`YYYY-MM-DD`). */
  dayKey: string;
  goals: FrozenDailyGoal[];
  claimed: string[];
  /** Counters collected today, keyed by goal kind. */
  progress: Record<string, number>;
  streak: number;
  bestStreak: number;
  /** Day key of the last day whose goals were all claimed. */
  lastCompletedDay: string | null;
}

/* ----------------------------- Achievements ----------------------------- */

export interface AchievementUnlock {
  id: string;
  name: string;
  blurb: string;
  icon: string;
  color: string;
  xp: number;
  money: number;
}

export interface AchievementState {
  unlocked: Record<string, { year: number; week: number }>;
}

/* ----------------------------- Tutorial ----------------------------- */

export interface TutorialState {
  /** True after the player finishes or skips the first-week tutorial. */
  done: boolean;
}

export interface RaceRecord {
  id: string;
  year: number;
  week: number;
  meetName: string;
  eventId: EventId;
  venueId: string;
  placement: number;
  fieldSize: number;
  time: number;
  pr: boolean;
  sb: boolean;
  worldRecord: boolean;
  nationalRecord: boolean;
  championship: boolean;
  xp: number;
  money: number;
  rivalBeaten: boolean | null;
  label: string;
}

export interface OlympicFinalPending {
  year: number;
  week: number;
  venueId: string;
  eventId: EventId;
  meetId: string;
  travelPaid: boolean;
}

export interface WeeklyDigest {
  year: number;
  week: number;
  lines: string[];
  promotedTo?: RankId;
  retired?: boolean;
}

export interface CareerState {
  version: number;
  // Save-compatible additions: older saves get defaults on load.
  /** 2 = race times are stored in realistic seconds (fast-clock scale applied). */
  timingVersion?: number;
  life?: LifeState;
  promotedLog?: Partial<Record<RankId, { year: number; week: number }>>;
  missions?: WeeklyMissionsState;
  momentum?: MomentumState;
  daily?: DailyState;
  achievements?: AchievementState;
  tutorial?: TutorialState;
  createdAt: number;
  profile: RunnerProfile;
  year: number;
  week: number;
  age: number;
  season: Season;
  rank: RankId;
  xp: number;
  totalXp: number;
  money: number;
  totalEarned: number;
  energy: number;
  strain: number;
  activeInjury: MinorInjury | null;
  stats: RunnerStats;
  gear: GearLoadout;
  prs: Partial<Record<EventId, number>>;
  seasonBests: Partial<Record<EventId, EventMarker>>;
  ghostPR: Partial<Record<EventId, GhostProfile>>;
  ghostSB: Partial<Record<EventId, GhostProfile>>;
  medals: MedalCount;
  olympicMedals: MedalCount;
  worldMedals: MedalCount;
  nationalTitles: number;
  worldRecords: number;
  /** World records set by this career: event id to the player's time (realistic seconds). */
  worldRecordTimes?: Partial<Record<EventId, number>>;
  nationalRecords: number;
  careerWins: number;
  careerRaces: number;
  careerPodiums: number;
  seasonWins: number;
  seasonRaces: number;
  seasonPodiums: number;
  bestRankIndex: number;
  rankProgress: RankProgress;
  hallOfFameScore: number;
  coachId: string;
  sponsor: SponsorState | null;
  rivals: RivalState[];
  /** Runners the player teamed up with from race results. */
  teammates?: TeammateState[];
  weekly: WeeklyFlags;
  /** Weeks in a row with no training and no racing. Fitness slips after two. */
  idleWeeks?: number;
  weeksSinceClass: number;
  gpa: number;
  news: NewsItem[];
  history: RaceRecord[];
  pendingOlympicFinal: OlympicFinalPending | null;
  yearEndReviewed: number;
  retired: boolean;
  retiredYear: number | null;
  retirementSummary: HallOfFameSummary | null;
}

export interface HallOfFameSummary {
  score: number;
  threshold: number;
  inducted: boolean;
  inductedYear: number;
  breakdown: { label: string; points: number }[];
  medals: MedalCount;
  olympicMedals: MedalCount;
  worldMedals: MedalCount;
  worldRecords: number;
  nationalRecords: number;
  wins: number;
  peakRank: RankId;
  yearsActive: number;
  rivalSeriesWins: number;
  rivalSeriesLosses: number;
}

export interface HofPlaque {
  id: string;
  name: string;
  countryCode: string;
  school: string;
  colorPrimary: string;
  colorSecondary: string;
  score: number;
  inductedYear: number;
  careerYears: number;
  peakRank: RankId;
  medals: MedalCount;
  olympicMedals: MedalCount;
  worldMedals: MedalCount;
  worldRecords: number;
  nationalRecords: number;
  wins: number;
  breakdown: { label: string; points: number }[];
}

/* ----------------------------- Data defs ----------------------------- */

export interface EventDef {
  id: EventId;
  name: string;
  shortName: string;
  distance: number;
  courseMeters: number;
  baseDuration: number;
  /** Real open-division men's world record (seconds). */
  wrSeconds: number;
  /** Real open-division women's world record (seconds). */
  wrSecondsWomen: number;
  nrSeconds: number;
  surfaces: Array<'INDOOR' | 'OUTDOOR' | 'XC'>;
  surfaceLabel: string;
  season?: Season;
  rankMin: number;
  fieldSize: number;
  barriers: number;
  waterJumps: number;
  xcLoopMeters?: number;
  /** Cross-country course key (river / ridge / forest / championship). */
  xcCourse?: string;
  isXc?: boolean;
  isSteeple?: boolean;
  tag: string;
  blurb: string;
  hook: string;
}

export interface RankCriteria {
  races: number;
  rating: number;
  championships: number;
  championshipBest: number | null;
}

export interface RankDef {
  id: RankId;
  index: number;
  name: string;
  short: string;
  blurb: string;
  xpMultiplier: number;
  basePower: number;
  fieldSize: number;
  travelDiscount: number;
  jobPay: number;
  student: boolean;
  championshipName: string;
  championshipVenueId: string;
  championshipEvents: Record<'XC' | 'INDOOR' | 'OUTDOOR', EventId>;
  criteria: RankCriteria | null;
  color: string;
  perks: string[];
}

export interface VenueDef {
  id: string;
  name: string;
  city: string;
  country: string;
  countryCode: string;
  lat: number;
  lng: number;
  elevation: number;
  modes: VenueMode[];
  rankMin: number;
  travelCost: number;
  purse: number;
  xpMultiplier: number;
  blurb: string;
  accent: string;
  capacity: string;
  climate: 'TEMPERATE' | 'WARM' | 'HOT' | 'COOL' | 'HIGH_ALT' | 'TROPICAL' | 'HUMID';
  weather: WeatherKind[];
}

export interface Weather {
  kind: WeatherKind;
  label: string;
  icon: string;
  tempC: number;
  windKph: number;
  wind: 'CALM' | 'HEAD' | 'TAIL' | 'CROSS';
  rain: number;
  heat: number;
  /** Cloud cover 0..1. Grows during the race so clear skies can turn grey. */
  cloud?: number;
}

export interface Meet {
  id: string;
  year: number;
  week: number;
  venueId: string;
  eventId: EventId;
  name: string;
  subtitle: string;
  season: Season;
  mode: VenueMode;
  championship: boolean;
  olympic: boolean;
  stage: 'MAIN' | 'HEAT' | 'FINAL';
  /** Rival rematch: one per week, separate from the energy cost of other races. */
  rematch?: boolean;
  travelCost: number;
  purse: number;
  xpMultiplier: number;
  weather: Weather;
  /** Field strength tier: easier and harder meets sit on the same calendar. */
  difficulty?: MeetDifficulty;
  fieldPower: number;
  rivalInField: boolean;
  rivalId: string | null;
}

export interface GearTierDef {
  id: string;
  name: string;
  cost: number;
  bonus: Partial<RunnerStats>;
  blurb: string;
  swatch: string;
}

export interface GearSlotDef {
  slot: GearSlot;
  label: string;
  icon: string;
  tiers: GearTierDef[];
}

export interface CoachDef {
  id: string;
  name: string;
  role: string;
  cost: number;
  rankMin: number;
  blurb: string;
  xpBonus: number;
  strainFactor: number;
  pacingAid: boolean;
  kickBonus: number;
  recoveryBonus: number;
  color: string;
}

export interface SponsorObjective {
  type: 'TOP3' | 'RACES' | 'WINS' | 'CHAMPIONSHIP';
  count: number;
  label: string;
}

export interface SponsorDef {
  id: string;
  name: string;
  tier: string;
  rankMin: number;
  signingBonus: number;
  reward: number;
  rewardXp: number;
  discount: number;
  objective: SponsorObjective;
  gearReward?: { slot: GearSlot; tiers: number };
  blurb: string;
  color: string;
}

export interface WeeklyActionDef {
  id: ActionId;
  name: string;
  icon: string;
  group: ActionGroup;
  energyCost: number; // negative means it restores energy
  moneyCost: number;
  strain: number;
  xp: number;
  moneyGain: number;
  blurb: string;
  focus: string;
  color: string;
  /** Minimum rank index needed before this option unlocks. */
  minRank?: number;
  /** Permanent attribute gain when the action is done. */
  statGain?: Partial<RunnerStats>;
}

export interface CountryDef {
  code: string;
  name: string;
  lat: number;
  lng: number;
  colors: [string, string];
  region: string;
}

export interface BotSpec {
  id: string;
  name: string;
  countryCode: string;
  archetype: BotArchetype;
  power: number;
  v0: number;
  preferredLat: number;
  colorPrimary: string;
  colorSecondary: string;
  skinTone: number;
  hairColor: string;
  isRival: boolean;
  rivalId?: string;
  noiseSeed: number;
}

export interface GhostSpec {
  kind: 'PR' | 'SB' | 'WR';
  label: string;
  time: number;
  samples: GhostSample[];
  color: string;
}

export type RaceMode = 'TRACK' | 'INDOOR' | 'STEEPLE' | 'XC';

export interface RaceSetup {
  meet: Meet;
  event: EventDef;
  venue: VenueDef;
  weather: Weather;
  mode: RaceMode;
  year: number;
  week: number;
  playerName: string;
  /** Tour division: picks the men's or women's world-record standards. */
  playerDivision: Division;
  playerCountryCode: string;
  playerCountry: string;
  playerFlag: string;
  playerStats: RunnerStats;
  playerGear: GearLoadout;
  playerTiers: GearTiers;
  playerInjury: MinorInjury | null;
  playerAge: number;
  coachKickBonus: number;
  rival: { id: string; name: string; archetype: BotArchetype; countryCode: string; talk?: string | null } | null;
  bots: BotSpec[];
  ghosts: GhostSpec[];
  difficulty: Difficulty;
  seed: number;
  modeLighting: 'DAY' | 'DUSK' | 'TWILIGHT' | 'NIGHT';
  olympicFinal: boolean;
  /** First race of a career: show the in-race controls coach. */
  firstRace?: boolean;
}

export interface RaceResultRow {
  id: string;
  name: string;
  countryCode: string;
  placement: number;
  time: number;
  isPlayer: boolean;
  isRival: boolean;
  colorPrimary: string;
  colorSecondary: string;
}

export interface RaceOutcome {
  results: RaceResultRow[];
  placement: number;
  fieldSize: number;
  time: number;
  splits: number[];
  samples: GhostSample[];
  draftSeconds: number;
  bestLineSeconds: number;
  perfectJumps: number;
  clumsyJumps: number;
  kickUsed: boolean;
  beatRival: boolean | null;
  photoFinish: boolean;
  leadChanges: number;
  topSpeed: number;
}

export interface RaceChanges {
  xp: number;
  money: number;
  energyBefore: number;
  energyAfter: number;
  strainBefore: number;
  strainAfter: number;
  ratingBefore: number;
  ratingAfter: number;
  ratingEarned: number;
  promoted: boolean;
}

export interface RivalStoryUpdate {
  rivalId: string;
  rivalName: string;
  talk: string;
  tone: RivalTone;
  heat: number;
  heatBefore: number;
  chapter: string;
  chapterBlurb: string;
  wins: number;
  losses: number;
  rematch: boolean;
  payoffPaid: boolean;
}

export interface RivalPayoff {
  rivalId: string;
  rivalName: string;
  title: string;
  text: string;
  money: number;
  xp: number;
}

export interface RaceRewardSummary {
  placement: number;
  fieldSize: number;
  time: number;
  pr: boolean;
  sb: boolean;
  worldRecord: boolean;
  nationalRecord: boolean;
  previousPr: number | null;
  xp: number;
  xpBreakdown: { label: string; value: number }[];
  money: number;
  moneyBreakdown: { label: string; value: number }[];
  travelCost: number;
  ratingEarned: number;
  rivalBeaten: boolean | null;
  promotedTo: RankId | null;
  sponsorProgress: number | null;
  sponsorCompleted: string | null;
  gearReward: string | null;
  results: RaceResultRow[];
  splits: number[];
  photoFinish: boolean;
  stage: Meet['stage'];
  olympicFinalQualified: boolean;
  olympicFinalPending: boolean;
  fightLine: string;
  /** Before/after values for the post-race "What changed" panel. */
  changes?: RaceChanges;
  /** Achievements unlocked by this race. */
  achievements?: AchievementUnlock[];
  /** Rival story update for this race, when a rival was in the field. */
  rivalStory?: RivalStoryUpdate | null;
  /** Rivalry payoff paid in this race, if the feud was settled. */
  rivalPayoff?: RivalPayoff | null;
}

export type TeamTaskId = 'teamPractice' | 'pepTalk';

/* ----------------------------- Training report ----------------------------- */

export interface ChangeRow {
  label: string;
  icon: string;
  kind: 'xp' | 'money' | 'energy' | 'strain' | 'rating' | 'stat' | 'gpa';
  before: number;
  after: number;
  delta: number;
  /** Optional note shown under the value (for example a new rank). */
  note?: string;
}

export interface SessionReport {
  id: number;
  kind: 'TRAINING' | 'LIFE' | 'TEAM';
  title: string;
  subtitle: string;
  rows: ChangeRow[];
  notes: string[];
  unlocked: AchievementUnlock[];
}

export interface SettingsState {
  masterVolume: number;
  sfxVolume: number;
  voiceVolume: number;
  cameraMode: CameraMode;
  headBob: boolean;
  screenShake: boolean;
  colorblindLines: boolean;
  subtitlesOnly: boolean;
  announcerEnabled: boolean;
  difficulty: Difficulty;
  ghosts: { pr: boolean; sb: boolean; wr: boolean };
}

/* ----------------------------- Race HUD ----------------------------- */

export type CalloutKind = 'gold' | 'cyan' | 'lime' | 'flame' | 'white';

export interface Callout {
  id: number;
  text: string;
  kind: CalloutKind;
}

export interface HudRunnerDot {
  id: string;
  u: number; // 0..1 minimap X
  v: number; // 0..1 minimap Y
  isPlayer: boolean;
  isRival: boolean;
  color: string;
  finished: boolean;
}

export interface HudSnapshot {
  phase: 'COUNTDOWN' | 'RACING' | 'PHOTO_FINISH' | 'FINISHED';
  countdownLabel: string;
  countdownSub: string;
  elapsed: number;
  position: number;
  fieldSize: number;
  progress: number;
  energy: number;
  kickGauge: number;
  kicking: boolean;
  effort: 'TUCK' | 'CRUISE' | 'SURGE' | 'KICK' | 'BONK';
  lap: number;
  totalLaps: number;
  lastLap: number | null;
  currentLapTime: number;
  drafting: boolean;
  bestLine: boolean;
  redline: boolean;
  speedKph: number;
  paceZone: 'EASY' | 'CRUISE' | 'PUSH' | 'REDLINE';
  nextBarrier: number | null; // meters to next barrier (steeple)
  dots: HudRunnerDot[];
  ghostDots: { id: string; u: number; v: number; color: string }[];
  cameraMode: CameraMode;
  photoFinish: boolean;
  startReactionHint: boolean;
  injuryPenalty: number;
  /** Weather at the current point in the race (clouds and rain evolve). */
  weather: Weather;
}
