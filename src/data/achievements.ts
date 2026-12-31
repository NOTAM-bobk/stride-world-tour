import type { AchievementUnlock, CareerState } from '../types';
import { getGearTiers } from './gear';
import { STAT_KEYS } from '../simulation/racePhysics';

export interface AchievementDef {
  id: string;
  name: string;
  blurb: string;
  icon: string;
  color: string;
  xp: number;
  money: number;
  /** Current progress and target for the checklist. */
  progress: (c: CareerState) => [number, number];
}

const prCount = (c: CareerState) => Object.keys(c.prs ?? {}).length;
const statMin = (c: CareerState) => Math.min(...STAT_KEYS.map((k) => c.stats[k]));
const totalGearTiers = (c: CareerState) => {
  const tiers = getGearTiers(c.gear);
  return (['shoes', 'jersey', 'socks', 'shorts', 'nutrition'] as const).reduce((s, k) => s + (tiers[k] ?? 0), 0);
};

/**
 * Career achievements. Each one unlocks once, pays an XP and cash reward, and
 * makes the Tour Wire. Progress is read straight from the live career state.
 */
export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'firstStart',
    name: 'First Start',
    blurb: 'Line up and finish your first race.',
    icon: 'flag',
    color: '#E8552F',
    xp: 25,
    money: 15,
    progress: (c) => [Math.min(1, c.careerRaces), 1],
  },
  {
    id: 'firstWin',
    name: 'First Win',
    blurb: 'Be first to the tape in any meet.',
    icon: 'trophy',
    color: '#FFC53D',
    xp: 50,
    money: 30,
    progress: (c) => [Math.min(1, c.careerWins), 1],
  },
  {
    id: 'podiumHabit',
    name: 'Podium Habit',
    blurb: 'Finish in the top three five times.',
    icon: 'medal',
    color: '#FF7E52',
    xp: 80,
    money: 60,
    progress: (c) => [Math.min(5, c.careerPodiums), 5],
  },
  {
    id: 'recordBreaker',
    name: 'Record Breaker',
    blurb: 'Set personal records in three different events.',
    icon: 'trend',
    color: '#C6F135',
    xp: 60,
    money: 40,
    progress: (c) => [Math.min(3, prCount(c)), 3],
  },
  {
    id: 'freshKit',
    name: 'Fresh Kit',
    blurb: 'Upgrade any piece of gear above the starter tier.',
    icon: 'shoe',
    color: '#45D6C4',
    xp: 45,
    money: 20,
    progress: (c) => [Math.min(1, totalGearTiers(c)), 1],
  },
  {
    id: 'honorRoll',
    name: 'Honor Roll',
    blurb: 'Raise your GPA to 3.50 or higher.',
    icon: 'book',
    color: '#E8B06A',
    xp: 50,
    money: 30,
    progress: (c) => [Math.min(3.5, Math.round((c.gpa ?? 0) * 100) / 100), 3.5],
  },
  {
    id: 'rivalBreaker',
    name: 'Rival Breaker',
    blurb: 'Win a rematch and settle a rivalry.',
    icon: 'target',
    color: '#F25F6B',
    xp: 90,
    money: 70,
    progress: (c) => [Math.min(1, (c.rivals ?? []).filter((r) => r.payoffClaimed).length), 1],
  },
  {
    id: 'dailyGrind',
    name: 'Daily Grind',
    blurb: 'Complete all daily goals three days in a row.',
    icon: 'zap',
    color: '#FFC53D',
    xp: 60,
    money: 40,
    progress: (c) => [Math.min(3, c.daily?.bestStreak ?? 0), 3],
  },
  {
    id: 'streakForce',
    name: 'Four-Week Force',
    blurb: 'Race four weeks in a row for a momentum streak of 4.',
    icon: 'wind',
    color: '#45D6C4',
    xp: 70,
    money: 50,
    progress: (c) => [Math.min(4, c.momentum?.best ?? 0), 4],
  },
  {
    id: 'allRounder',
    name: 'All-Rounder',
    blurb: 'Raise every attribute to 22 or higher.',
    icon: 'dumbbell',
    color: '#4FBF83',
    xp: 80,
    money: 60,
    progress: (c) => [Math.min(22, statMin(c)), 22],
  },
  {
    id: 'prizeFighter',
    name: 'Prize Fighter',
    blurb: 'Earn $1,000 in total career income.',
    icon: 'briefcase',
    color: '#FFC53D',
    xp: 70,
    money: 0,
    progress: (c) => [Math.min(1000, Math.round(c.totalEarned)), 1000],
  },
  {
    id: 'recordBooks',
    name: 'Record Books',
    blurb: 'Set a national or world record.',
    icon: 'star',
    color: '#FFD86B',
    xp: 90,
    money: 80,
    progress: (c) => [Math.min(1, (c.worldRecords ?? 0) + (c.nationalRecords ?? 0)), 1],
  },
  {
    id: 'champion',
    name: 'Champion',
    blurb: 'Win a championship final.',
    icon: 'trophy',
    color: '#FFC53D',
    xp: 120,
    money: 120,
    progress: (c) => [Math.min(1, (c.history ?? []).filter((r) => r.championship && r.placement === 1).length), 1],
  },
  {
    id: 'veteran',
    name: 'Tour Veteran',
    blurb: 'Run 25 career races.',
    icon: 'flag',
    color: '#9AA7B8',
    xp: 100,
    money: 75,
    progress: (c) => [Math.min(25, c.careerRaces), 25],
  },
  {
    id: 'hallBound',
    name: 'Hall Bound',
    blurb: 'Reach 160 Hall of Fame points.',
    icon: 'sparkle',
    color: '#FFD86B',
    xp: 150,
    money: 0,
    progress: (c) => [Math.min(160, c.hallOfFameScore ?? 0), 160],
  },
];

export function isAchieved(def: AchievementDef, c: CareerState): boolean {
  const [value, target] = def.progress(c);
  return value >= target;
}

export function toUnlock(def: AchievementDef): AchievementUnlock {
  return { id: def.id, name: def.name, blurb: def.blurb, icon: def.icon, color: def.color, xp: def.xp, money: def.money };
}

/**
 * Mark newly earned achievements on the career and return them with their
 * rewards. Does not pay the rewards: the caller adds them to its own totals
 * so race and training breakdowns stay accurate.
 */
export function grantNewAchievements(c: CareerState): { def: AchievementDef; xp: number; money: number }[] {
  if (!c.achievements || typeof c.achievements !== 'object') c.achievements = { unlocked: {} };
  if (!c.achievements.unlocked || typeof c.achievements.unlocked !== 'object') c.achievements.unlocked = {};
  const out: { def: AchievementDef; xp: number; money: number }[] = [];
  for (const def of ACHIEVEMENTS) {
    if (c.achievements.unlocked[def.id]) continue;
    if (!isAchieved(def, c)) continue;
    c.achievements.unlocked[def.id] = { year: c.year, week: c.week };
    out.push({ def, xp: def.xp, money: def.money });
  }
  return out;
}

export function achievementCount(c: CareerState): number {
  const unlocked = c.achievements?.unlocked ?? {};
  return ACHIEVEMENTS.filter((a) => unlocked[a.id]).length;
}
