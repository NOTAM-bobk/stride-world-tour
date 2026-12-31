import type { CareerState, DailyGoalKind, DailyState, FrozenDailyGoal } from '../types';
import { RANKS } from './ranks';
import { hashInt, roundTo } from '../utils/hash';
import { formatMoney } from '../utils/format';
import { grantNewAchievements, toUnlock } from './achievements';
import type { AchievementUnlock } from '../types';

/**
 * Daily goals and streaks. Goals roll over at local midnight, not when the
 * career week advances. Completing and claiming both goals in a day keeps
 * the streak alive and pays a bonus at 3, 7, 14 and 30 days.
 */

export interface DailyGoalMeta {
  name: string;
  blurb: string;
  icon: string;
  color: string;
}

export const DAILY_GOAL_META: Record<DailyGoalKind, DailyGoalMeta> = {
  SESSION: { name: 'Session Done', blurb: 'Complete a training, recovery or team session, life activity or race today.', icon: 'bolt', color: '#45D6C4' },
  TRAIN: { name: 'Training Day', blurb: 'Complete training sessions today.', icon: 'dumbbell', color: '#E8552F' },
  RECOVER: { name: 'Recovery Day', blurb: 'Do one recovery action today.', icon: 'leaf', color: '#4FBF83' },
  LIFE: { name: 'Life Balance', blurb: 'Do one life activity today.', icon: 'heart', color: '#F25F6B' },
  TEAM: { name: 'Team Player', blurb: 'Do one team-room task today.', icon: 'users', color: '#FFC53D' },
};

export const DAILY_MILESTONES: { days: number; money: number; xp: number }[] = [
  { days: 3, money: 60, xp: 30 },
  { days: 7, money: 150, xp: 80 },
  { days: 14, money: 350, xp: 150 },
  { days: 30, money: 800, xp: 300 },
];

/** Local calendar day key, `YYYY-MM-DD`. */
export function dayKeyOf(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Move a day key by a number of local days (handles month and year edges). */
export function shiftDayKey(key: string, delta: number): string {
  const [y, m, d] = key.split('-').map((n) => Number(n));
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return key;
  return dayKeyOf(new Date(y, m - 1, d + delta));
}

export function dailyGoalId(kind: DailyGoalKind): string {
  return kind.toLowerCase();
}

const CORE_KINDS: DailyGoalKind[] = ['SESSION', 'LIFE', 'RECOVER'];
const BONUS_KINDS: DailyGoalKind[] = ['TRAIN', 'TEAM', 'LIFE', 'SESSION', 'TRAIN'];

/** Pick the two goals for a day. Deterministic for the career and day. */
export function freshDailyGoals(career: Pick<CareerState, 'createdAt' | 'rank'>, dayKey: string): FrozenDailyGoal[] {
  const rankIndex = RANKS[career.rank]?.index ?? 0;
  const h = hashInt('daily-goals', dayKey, career.createdAt % 100000, career.rank);
  const core = CORE_KINDS[h % CORE_KINDS.length];
  let bonus = BONUS_KINDS[(h >>> 5) % BONUS_KINDS.length];
  if (bonus === core) bonus = core === 'SESSION' ? 'TRAIN' : 'SESSION';
  const mk = (kind: DailyGoalKind, isBonus: boolean): FrozenDailyGoal => {
    const target = kind === 'TRAIN' && rankIndex >= 2 ? 2 : 1;
    return {
      kind,
      target,
      xp: 12 + rankIndex * 4 + (isBonus ? 4 : 0) + (target - 1) * 6,
      money: roundTo(10 + rankIndex * 6 + (isBonus ? 4 : 0), 5),
    };
  };
  return [mk(core, false), mk(bonus, true)];
}

export function validDaily(state: DailyState | undefined | null): state is DailyState {
  if (!state || typeof state !== 'object') return false;
  if (typeof state.dayKey !== 'string' || !state.dayKey) return false;
  if (!Array.isArray(state.goals) || state.goals.length !== 2) return false;
  if (!state.goals.every((g) => g && typeof g.kind === 'string' && typeof g.target === 'number' && typeof g.xp === 'number' && typeof g.money === 'number')) return false;
  if (!Array.isArray(state.claimed)) return false;
  if (!state.progress || typeof state.progress !== 'object') return false;
  return true;
}

/**
 * Roll the daily block over to the given day. Keeps the streak when yesterday
 * was completed, and resets it when a day was missed. Mutates the career.
 */
export function ensureDailyState(c: CareerState, todayKey: string = dayKeyOf()): DailyState {
  const prev = c.daily;
  if (!validDaily(prev)) {
    c.daily = {
      dayKey: todayKey,
      goals: freshDailyGoals(c, todayKey),
      claimed: [],
      progress: {},
      streak: 0,
      bestStreak: 0,
      lastCompletedDay: null,
    };
    return c.daily;
  }
  if (prev.dayKey !== todayKey) {
    const yesterday = shiftDayKey(todayKey, -1);
    const last = prev.lastCompletedDay ?? null;
    const streak = last === yesterday ? prev.streak ?? 0 : 0;
    const bestStreak = Math.max(prev.bestStreak ?? 0, streak);
    c.daily = {
      dayKey: todayKey,
      goals: freshDailyGoals(c, todayKey),
      claimed: [],
      progress: {},
      streak,
      bestStreak,
      lastCompletedDay: last,
    };
  } else {
    if (!Array.isArray(prev.claimed)) prev.claimed = [];
    if (!prev.progress) prev.progress = {};
    prev.streak = typeof prev.streak === 'number' ? prev.streak : 0;
    prev.bestStreak = Math.max(typeof prev.bestStreak === 'number' ? prev.bestStreak : 0, prev.streak);
    prev.lastCompletedDay = prev.lastCompletedDay ?? null;
  }
  return c.daily as DailyState;
}

/** Add progress to one of today's counters. Mutates the career. */
export function bumpDaily(c: CareerState, kind: DailyGoalKind, amount = 1, todayKey: string = dayKeyOf()): DailyState {
  const state = ensureDailyState(c, todayKey);
  state.progress[kind] = (state.progress[kind] ?? 0) + amount;
  return state;
}

export interface DailyGoalView {
  id: string;
  kind: DailyGoalKind;
  name: string;
  blurb: string;
  icon: string;
  color: string;
  target: number;
  progress: number;
  xp: number;
  money: number;
  done: boolean;
  claimed: boolean;
}

/** Today's goals with live progress for the UI. */
export function dailyGoalsView(career: CareerState, todayKey: string = dayKeyOf()): DailyGoalView[] {
  const state = career.daily;
  if (!validDaily(state) || state.dayKey !== todayKey) {
    const goals = freshDailyGoals(career, todayKey);
    return goals.map((g) => decorateGoal(g, 0, false));
  }
  return state.goals.map((g) => {
    const id = dailyGoalId(g.kind);
    const progress = Math.min(g.target, state.progress[g.kind] ?? 0);
    return decorateGoal(g, progress, state.claimed.includes(id));
  });
}

function decorateGoal(g: FrozenDailyGoal, progress: number, claimed: boolean): DailyGoalView {
  const meta = DAILY_GOAL_META[g.kind];
  return {
    id: dailyGoalId(g.kind),
    kind: g.kind,
    name: meta.name,
    blurb: meta.blurb,
    icon: meta.icon,
    color: meta.color,
    target: g.target,
    progress,
    xp: g.xp,
    money: g.money,
    done: progress >= g.target,
    claimed,
  };
}

/** Active daily streak information for the UI. */
export function dailyStreakInfo(career: CareerState, todayKey: string = dayKeyOf()): { streak: number; best: number; todayDone: boolean; next: { days: number; money: number; xp: number } | null } {
  const state = career.daily;
  const valid = validDaily(state) && state.dayKey === todayKey;
  const streak = valid && state.lastCompletedDay !== shiftDayKey(todayKey, -1) && state.lastCompletedDay !== todayKey ? 0 : (state?.streak ?? 0);
  const todayDone = valid && state.lastCompletedDay === todayKey;
  return {
    streak,
    best: Math.max(career.daily?.bestStreak ?? 0, streak),
    todayDone,
    next: DAILY_MILESTONES.find((m) => m.days > streak) ?? null,
  };
}

export interface DailyClaimResult {
  career: CareerState;
  error: string | null;
  messages: string[];
  unlocked: AchievementUnlock[];
  xp: number;
  money: number;
  streak: number;
  milestone: { days: number; money: number; xp: number } | null;
}

/** Claim one completed daily goal. The second claim of the day extends the streak. */
export function claimDailyGoal(career: CareerState, goalId: string, now: Date = new Date()): DailyClaimResult {
  const fail = (error: string): DailyClaimResult => ({ career, error, messages: [], unlocked: [], xp: 0, money: 0, streak: career.daily?.streak ?? 0, milestone: null });
  if (career.retired) return fail('This career is complete');
  const c: CareerState = JSON.parse(JSON.stringify(career)) as CareerState;
  const todayKey = dayKeyOf(now);
  const state = ensureDailyState(c, todayKey);
  const goal = state.goals.find((g) => dailyGoalId(g.kind) === goalId);
  if (!goal) return fail('That daily goal is not active today');
  if (state.claimed.includes(goalId)) return fail('Reward already claimed');
  const progress = state.progress[goal.kind] ?? 0;
  if (progress < goal.target) return fail('Finish the goal first');

  state.claimed = [...state.claimed, goalId];
  c.xp += goal.xp;
  c.totalXp += goal.xp;
  c.money += goal.money;
  c.totalEarned += goal.money;
  let gainedXp = goal.xp;
  let gainedMoney = goal.money;
  const messages = [`Daily goal: ${DAILY_GOAL_META[goal.kind].name} · +${goal.xp} XP · +${formatMoney(goal.money)}`];

  let milestone: { days: number; money: number; xp: number } | null = null;
  if (state.goals.every((g) => state.claimed.includes(dailyGoalId(g.kind))) && state.lastCompletedDay !== todayKey) {
    const yesterday = shiftDayKey(todayKey, -1);
    const streak = state.lastCompletedDay === yesterday ? (state.streak ?? 0) + 1 : 1;
    state.streak = streak;
    state.bestStreak = Math.max(state.bestStreak ?? 0, streak);
    state.lastCompletedDay = todayKey;
    milestone = DAILY_MILESTONES.find((m) => m.days === streak) ?? null;
    if (milestone) {
      c.xp += milestone.xp;
      c.totalXp += milestone.xp;
      c.money += milestone.money;
      c.totalEarned += milestone.money;
      gainedXp += milestone.xp;
      gainedMoney += milestone.money;
      messages.push(`Daily streak ${milestone.days} days! Bonus +${milestone.xp} XP · +${formatMoney(milestone.money)}`);
    } else {
      messages.push(`All daily goals done — ${streak}-day streak!`);
    }
  }

  // Achievements may unlock from the new daily streak.
  const newAch = grantNewAchievements(c);
  const unlocked = newAch.map((a) => toUnlock(a.def));
  for (const a of newAch) {
    c.xp += a.xp;
    c.totalXp += a.xp;
    c.money += a.money;
    c.totalEarned += a.money;
    gainedXp += a.xp;
    gainedMoney += a.money;
    messages.push(`Achievement unlocked: ${a.def.name} · +${a.xp} XP${a.money > 0 ? ` · +${formatMoney(a.money)}` : ''}`);
    c.news.unshift({ id: `news-ach-${a.def.id}-${c.year}-${c.week}`, year: c.year, week: c.week, text: `Achievement unlocked: ${a.def.name} — ${a.def.blurb}`, tone: 'gold' });
  }
  c.news = c.news.slice(0, 30);

  return { career: c, error: null, messages, unlocked, xp: gainedXp, money: gainedMoney, streak: state.streak, milestone };
}
