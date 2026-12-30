import type { CareerState, FrozenGoal, MissionKind, WeeklyMissionsState } from '../types';
import { RANKS } from './ranks';
import { ACTION_MAP } from './coaches';
import { seasonForWeek } from '../simulation/calendarEngine';
import { hashInt, mulberry32, roundTo } from '../utils/hash';
import { ordinal } from '../utils/format';

/**
 * Weekly goals and momentum streaks.
 *
 * Every week offers three small goals. They reset on the next week and pay
 * XP and cash when claimed. The three goals, their targets and their rewards
 * are frozen in `career.missions` when the week starts, so a mid-week
 * promotion never changes or reprices them. Racing in consecutive weeks
 * builds a momentum streak that adds race XP and pays a bonus at set
 * milestones.
 */

export interface WeeklyMission {
  id: string;
  kind: MissionKind;
  name: string;
  blurb: string;
  icon: string;
  color: string;
  xp: number;
  money: number;
  progress: number;
  target: number;
  detail: string;
  done: boolean;
  claimed: boolean;
}

interface MissionMeta {
  name: string;
  blurb: string;
  icon: string;
  color: string;
  baseXp: number;
  xpPerRank: number;
  baseMoney: number;
  moneyPerRank: number;
}

const META: Record<MissionKind, MissionMeta> = {
  TRAIN: {
    name: 'Training Block',
    blurb: 'Log training sessions this week. Hard work stacks.',
    icon: 'bolt',
    color: '#46D4F5',
    baseXp: 24,
    xpPerRank: 8,
    baseMoney: 20,
    moneyPerRank: 12,
  },
  RACE: {
    name: 'Race Day',
    blurb: 'Line up and run any meet this week.',
    icon: 'flag',
    color: '#E8552F',
    baseXp: 18,
    xpPerRank: 6,
    baseMoney: 15,
    moneyPerRank: 10,
  },
  PODIUM: {
    name: 'Podium Push',
    blurb: 'Finish in the top 3 at any meet this week.',
    icon: 'medal',
    color: '#FFC53D',
    baseXp: 40,
    xpPerRank: 12,
    baseMoney: 35,
    moneyPerRank: 20,
  },
  WIN: {
    name: 'Take the Win',
    blurb: 'Win a meet this week. First to the tape.',
    icon: 'trophy',
    color: '#FFD86B',
    baseXp: 65,
    xpPerRank: 18,
    baseMoney: 55,
    moneyPerRank: 30,
  },
  PR: {
    name: 'New Mark',
    blurb: 'Set a personal record in any event this week.',
    icon: 'trend',
    color: '#C6F135',
    baseXp: 45,
    xpPerRank: 12,
    baseMoney: 30,
    moneyPerRank: 18,
  },
  LIFE: {
    name: 'Life Balance',
    blurb: 'Do one life activity this week. Rest the mind.',
    icon: 'heart',
    color: '#E23D6D',
    baseXp: 16,
    xpPerRank: 4,
    baseMoney: 10,
    moneyPerRank: 8,
  },
  RECOVER: {
    name: 'Recovery Day',
    blurb: 'Do one recovery action this week.',
    icon: 'leaf',
    color: '#3FB57C',
    baseXp: 14,
    xpPerRank: 4,
    baseMoney: 10,
    moneyPerRank: 6,
  },
  CLASS: {
    name: 'Stay Eligible',
    blurb: 'Attend a class this week. Keep the grades up.',
    icon: 'book',
    color: '#7B5BE8',
    baseXp: 14,
    xpPerRank: 4,
    baseMoney: 10,
    moneyPerRank: 5,
  },
};

const WEIGHTS: Record<MissionKind, number> = {
  TRAIN: 3,
  LIFE: 3,
  RECOVER: 2,
  CLASS: 1,
  RACE: 2,
  PODIUM: 2,
  PR: 2,
  WIN: 1,
};

function weekRaces(career: CareerState) {
  return career.history.filter((r) => r.year === career.year && r.week === career.week);
}

function bestPlacement(career: CareerState): number | null {
  const races = weekRaces(career);
  if (races.length === 0) return null;
  return Math.min(...races.map((r) => r.placement));
}

function trainTarget(career: CareerState): number {
  return RANKS[career.rank].index >= 2 ? 3 : 2;
}

function evaluate(kind: MissionKind, career: CareerState): { progress: number; detail: string } {
  switch (kind) {
    case 'TRAIN': {
      const n = career.weekly.usedActions.filter((id) => ACTION_MAP[id]?.group === 'TRAIN').length;
      return { progress: n, detail: `${n} session${n === 1 ? '' : 's'}` };
    }
    case 'RACE': {
      const races = weekRaces(career);
      return { progress: races.length > 0 ? 1 : 0, detail: races.length > 0 ? 'Meet run' : 'No meet yet' };
    }
    case 'PODIUM': {
      const best = bestPlacement(career);
      const done = best !== null && best <= 3;
      return { progress: done ? 1 : 0, detail: best === null ? 'No meet yet' : `Best: ${ordinal(best)}` };
    }
    case 'WIN': {
      const best = bestPlacement(career);
      const done = best === 1;
      return { progress: done ? 1 : 0, detail: best === null ? 'No meet yet' : `Best: ${ordinal(best)}` };
    }
    case 'PR': {
      const done = weekRaces(career).some((r) => r.pr);
      return { progress: done ? 1 : 0, detail: done ? 'New PR set' : 'No PR yet' };
    }
    case 'LIFE': {
      const n = career.life?.usedThisWeek.length ?? 0;
      const done = n > 0;
      return { progress: done ? 1 : 0, detail: done ? 'Activity done' : '0/1 activities' };
    }
    case 'RECOVER': {
      const n = career.weekly.usedActions.filter((id) => ACTION_MAP[id]?.group === 'RECOVER').length;
      const done = n > 0;
      return { progress: done ? 1 : 0, detail: done ? 'Recovery done' : '0/1 recovery' };
    }
    case 'CLASS': {
      const done = career.weekly.classAttended;
      return { progress: done ? 1 : 0, detail: done ? 'Class attended' : 'No class yet' };
    }
  }
}

function eligibleKinds(career: CareerState): MissionKind[] {
  const rank = RANKS[career.rank];
  const onBreak = seasonForWeek(career.week) === 'BREAK';
  const pool: MissionKind[] = ['TRAIN', 'LIFE', 'RECOVER'];
  if (rank.student) pool.push('CLASS');
  if (!onBreak) pool.push('RACE', 'PODIUM', 'WIN', 'PR');
  return pool;
}

/** Pick the three goals and fix their targets and rewards for this rank. */
function computeGoals(career: CareerState): FrozenGoal[] {
  const pool = eligibleKinds(career);
  const rng = mulberry32(hashInt('weekly-missions', career.year, career.week));
  const picks: MissionKind[] = [];
  while (picks.length < 3 && pool.length > 0) {
    const total = pool.reduce((sum, k) => sum + WEIGHTS[k], 0);
    let roll = rng() * total;
    let idx = 0;
    for (let i = 0; i < pool.length; i++) {
      roll -= WEIGHTS[pool[i]];
      idx = i;
      if (roll <= 0) break;
    }
    picks.push(pool.splice(idx, 1)[0]);
  }
  const rankIndex = RANKS[career.rank].index;
  return picks.map((kind) => {
    const meta = META[kind];
    return {
      kind,
      target: kind === 'TRAIN' ? trainTarget(career) : 1,
      xp: meta.baseXp + meta.xpPerRank * rankIndex,
      money: roundTo(meta.baseMoney + meta.moneyPerRank * rankIndex, 5),
    };
  });
}

/** Build a fresh frozen goal set for the career's current week. */
export function freshWeeklyMissions(career: CareerState): WeeklyMissionsState {
  return { weekKey: `${career.year}-${career.week}`, goals: computeGoals(career), claimed: [] };
}

function hasFrozenGoals(state: WeeklyMissionsState | undefined, weekKey: string): state is WeeklyMissionsState {
  return (
    !!state &&
    state.weekKey === weekKey &&
    Array.isArray(state.goals) &&
    state.goals.length === 3 &&
    Array.isArray(state.claimed)
  );
}

/** Keep this week's frozen goals. Create them if the save does not have them yet. */
export function ensureWeeklyMissions(career: CareerState): WeeklyMissionsState {
  const weekKey = `${career.year}-${career.week}`;
  if (hasFrozenGoals(career.missions, weekKey)) return career.missions;
  career.missions = freshWeeklyMissions(career);
  return career.missions;
}

function buildMission(goal: FrozenGoal, career: CareerState, claimed: string[]): WeeklyMission {
  const meta = META[goal.kind];
  const ev = evaluate(goal.kind, career);
  const id = goal.kind.toLowerCase();
  const target = Math.max(1, goal.target);
  const progress = Math.min(ev.progress, target);
  return {
    id,
    kind: goal.kind,
    name: meta.name,
    blurb: goal.kind === 'TRAIN' ? `Complete ${target} training sessions this week. Hard work stacks.` : meta.blurb,
    icon: meta.icon,
    color: meta.color,
    xp: goal.xp,
    money: goal.money,
    progress,
    target,
    detail: goal.kind === 'TRAIN' ? `${progress}/${target} sessions` : ev.detail,
    done: progress >= target,
    claimed: claimed.includes(id),
  };
}

/** The three frozen goals for the athlete's current week, with live progress. */
export function weeklyMissionsFor(career: CareerState): WeeklyMission[] {
  const weekKey = `${career.year}-${career.week}`;
  const goals = hasFrozenGoals(career.missions, weekKey) ? career.missions.goals : computeGoals(career);
  const claimed = career.missions && career.missions.weekKey === weekKey && Array.isArray(career.missions.claimed)
    ? career.missions.claimed
    : [];
  return goals.map((goal) => buildMission(goal, career, claimed));
}

/* ----------------------------- Momentum streak ----------------------------- */

/** Streak weeks that pay cash. Breaks have no meets, so 30 weeks is the ceiling. */
export const MOMENTUM_MILESTONES: { weeks: number; baseMoney: number }[] = [
  { weeks: 3, baseMoney: 75 },
  { weeks: 5, baseMoney: 150 },
  { weeks: 8, baseMoney: 300 },
  { weeks: 12, baseMoney: 550 },
  { weeks: 16, baseMoney: 900 },
  { weeks: 20, baseMoney: 1400 },
  { weeks: 30, baseMoney: 2400 },
];

/** Race XP bonus from the streak: +2% per week, capped at +20%. */
export function momentumPercent(weeks: number): number {
  return Math.min(20, Math.max(0, weeks) * 2);
}

/** Cash bonus paid when the streak reaches exactly `weeks`. */
export function momentumMilestoneMoney(weeks: number, rankIndex: number): number {
  const m = MOMENTUM_MILESTONES.find((x) => x.weeks === weeks);
  if (!m) return 0;
  return roundTo(m.baseMoney * (1 + rankIndex * 0.35), 5);
}

export function nextMomentumMilestone(weeks: number): { weeks: number; baseMoney: number } | null {
  return MOMENTUM_MILESTONES.find((m) => m.weeks > weeks) ?? null;
}
