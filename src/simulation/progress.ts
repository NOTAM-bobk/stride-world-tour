import { EVENTS, currentWorldRecordFor } from '../data/events';
import { RANKS, RANK_ORDER } from '../data/ranks';
import { COACH_MAP } from '../data/coaches';
import { SPONSOR_MAP } from '../data/sponsors';
import { ACTION_MAP } from '../data/coaches';
import { EMPTY_GEAR, GEAR_SLOT_MAP, gearBonus, getGearTiers } from '../data/gear';
import { EVENT_ORDER } from '../data/events';
import { DEFAULT_LIFE, LIFE_ACTIVITY_MAP, LIFESTYLE_MAP, normalizeLife } from '../data/life';
import {
  ensureWeeklyMissions,
  freshWeeklyMissions,
  momentumMilestoneMoney,
  momentumPercent,
  weeklyMissionsFor,
} from '../data/missions';
import { grantNewAchievements, toUnlock } from '../data/achievements';
import { bumpDaily, dayKeyOf, ensureDailyState } from '../data/daily';
import {
  rivalChapter,
  rivalPayoffLine,
  rivalPayoffMoney,
  rivalPayoffXp,
  rivalTalkFor,
} from '../data/rivalry';
import { TEAM_TASK_MAP } from '../data/team';
import type {
  AchievementUnlock,
  ActionId,
  CareerState,
  EventId,
  HallOfFameSummary,
  GearSlot,
  HofPlaque,
  LifeState,
  Meet,
  MinorInjury,
  NewsItem,
  RaceChanges,
  RaceOutcome,
  RaceRewardSummary,
  RaceSetup,
  RankId,
  RivalPayoff,
  RivalStoryUpdate,
  RunnerProfile,
  RunnerStats,
  StatKey,
  TeamTaskId,
  WeeklyDigest,
} from '../types';
import { clamp, roundTo } from '../utils/hash';
import { formatTime, placementLabel } from '../utils/format';
import {
  STAT_META,
  isFocusEvent,
  medalForPlacement,
  placementPurseShare,
  placementXp,
  ratingPointsFor,
  runnerPower,
  toGameTime,
} from './racePhysics';
import {
  checkStrainInjury,
  maxEnergyFor,
  passiveStrainRecovery,
  strainGainFor,
} from './injuryEngine';
import { createRival } from './aiBots';
import {
  isChampionshipWeek,
  isOlympicYear,
  nextOlympicYear,
  pendingFinalMeetId,
  seasonForWeek,
  SEASON_META,
  studentEligible,
} from './calendarEngine';

export const HOF_THRESHOLD = 160;
export const MAX_STAT = 99;
export const PROMOTION_BONUS: Partial<Record<RankId, number>> = {
  HS_VARSITY: 0,
  COLLEGE: 250,
  CLUB: 200,
  TRIALS: 300,
  WORLDS: 500,
  OLYMPICS: 0,
};

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function news(year: number, week: number, text: string, tone: NewsItem['tone'] = 'info'): NewsItem {
  return { id: uid('news'), year, week, text, tone };
}

/* ----------------------------- Stats & gear ----------------------------- */

export const EMPTY_STATS: RunnerStats = {
  topSpeed: 16,
  acceleration: 16,
  stamina: 16,
  form: 16,
  kick: 16,
  jump: 16,
  recovery: 16,
};

export function startingStats(focus: RunnerProfile['focus']): RunnerStats {
  const s: RunnerStats = { ...EMPTY_STATS };
  const bonus: Record<RunnerProfile['focus'], Partial<RunnerStats>> = {
    SPRINT: { topSpeed: 7, acceleration: 6, kick: 4 },
    MIDDLE: { stamina: 5, topSpeed: 4, kick: 4, form: 3 },
    STEEPLE: { jump: 8, stamina: 5, form: 4, acceleration: 2 },
    DISTANCE: { stamina: 8, form: 6, kick: 2 },
    XC: { stamina: 8, jump: 4, form: 4, recovery: 3 },
  };
  (Object.keys(bonus[focus]) as StatKey[]).forEach((k) => {
    s[k] += bonus[focus][k] ?? 0;
  });
  return s;
}

export function effectiveStats(stats: RunnerStats, gear: CareerState['gear']): RunnerStats {
  const bonus = gearBonus(gear);
  const out = { ...stats };
  (Object.keys(bonus) as StatKey[]).forEach((k) => {
    out[k] += bonus[k] ?? 0;
  });
  return out;
}

/**
 * XP needed to buy the next point in a stat. Costs climb steeply with the
 * current level, so each upgrade is a real investment and a runner cannot
 * turn overpowered after a handful of races.
 */
export function statUpgradeCost(level: number): number {
  return Math.round(45 + level * 3.5 + Math.pow(Math.max(0, level - 15), 1.65) * 0.45);
}

/* ----------------------------- Life & lifestyle ----------------------------- */

export interface LifestyleBonuses {
  weeklyStrain: number;
  xpBonus: number;
  prizeBonus: number;
  injuryRelief: number;
}

/** Always returns a complete life block, even for older saves. */
export function ensureLife(career: Pick<CareerState, 'life'>): LifeState {
  return normalizeLife(career.life);
}

/** Aggregate passive bonuses from every owned lifestyle item. */
export function lifestyleBonuses(career: Pick<CareerState, 'life'>): LifestyleBonuses {
  const life = normalizeLife(career.life);
  const out: LifestyleBonuses = { weeklyStrain: 0, xpBonus: 0, prizeBonus: 0, injuryRelief: 0 };
  for (const id of life.owned) {
    const def = LIFESTYLE_MAP[id];
    if (!def) continue;
    out.weeklyStrain += def.weeklyStrain ?? 0;
    out.xpBonus += def.xpBonus ?? 0;
    out.prizeBonus += def.prizeBonus ?? 0;
    out.injuryRelief += def.injuryRelief ?? 0;
  }
  return out;
}

/** Happy athletes train better: up to ±5% XP around a mood of 50. */
export function happinessXpBonus(career: Pick<CareerState, 'life'>): number {
  const h = normalizeLife(career.life).happiness;
  return clamp((h - 50) * 0.001, -0.05, 0.05);
}

/* ----------------------------- Career setup ----------------------------- */

export function defaultProfile(): RunnerProfile {
  return {
    name: 'Alex Rivers',
    division: 'MALE',
    skinTone: 2,
    hairStyle: 'SHORT',
    hairColor: '#2B1B12',
    build: 1,
    height: 1,
    focus: 'MIDDLE',
    countryCode: 'USA',
    school: 'Riverside High',
    colorPrimary: '#E8552F',
    colorSecondary: '#1E1712',
    celebration: 'TAPE_BREAK',
    bibNumber: 27,
  };
}

export function createNewCareer(profile: RunnerProfile, now: number = Date.now()): CareerState {
  const stats = startingStats(profile.focus);
  const rivalSeed = (now % 2147483647) ^ 0x51ed270b;
  const mainRival = createRival([profile.name], rivalSeed, 'HS_JV', profile.division);
  const base: CareerState = {
    version: 1,
    timingVersion: 3,
    life: { ...DEFAULT_LIFE, owned: [], usedThisWeek: [] },
    promotedLog: { HS_JV: { year: 1, week: 1 } },
    momentum: { weeks: 0, best: 0 },
    createdAt: now,
    profile,
    year: 1,
    week: 1,
    age: 16,
    season: 'XC',
    rank: 'HS_JV',
    xp: 0,
    totalXp: 0,
    money: 120,
    totalEarned: 0,
    energy: 100,
    strain: 4,
    activeInjury: null,
    stats,
    gear: { ...EMPTY_GEAR },
    prs: {},
    seasonBests: {},
    ghostPR: {},
    ghostSB: {},
    medals: { gold: 0, silver: 0, bronze: 0 },
    olympicMedals: { gold: 0, silver: 0, bronze: 0 },
    worldMedals: { gold: 0, silver: 0, bronze: 0 },
    nationalTitles: 0,
    worldRecords: 0,
    worldRecordTimes: {},
    nationalRecords: 0,
    careerWins: 0,
    careerRaces: 0,
    careerPodiums: 0,
    seasonWins: 0,
    seasonRaces: 0,
    seasonPodiums: 0,
    bestRankIndex: 0,
    rankProgress: { rating: 0, races: 0, championships: 0, championshipBest: null },
    hallOfFameScore: 0,
    coachId: 'volunteer',
    sponsor: null,
    rivals: [mainRival],
    weekly: { raced: false, usedActions: [], restCount: 0, classAttended: false, teamDone: [], rematches: 0 },
    achievements: { unlocked: {} },
    tutorial: { done: false },
    idleWeeks: 0,
    weeksSinceClass: 0,
    gpa: 2.8,
    news: [
      news(1, 1, 'Welcome to the World Tour. Fall cross country is underway — line up a meet on the globe.', 'info'),
      news(1, 1, `${profile.school} announces ${profile.name} as a JV recruit. Big things expected.`, 'info'),
      news(1, 1, `Rival watch: ${mainRival.name} is already talking up the district final.`, 'warn'),
    ],
    history: [],
    pendingOlympicFinal: null,
    yearEndReviewed: 0,
    retired: false,
    retiredYear: null,
    retirementSummary: null,
  };
  base.energy = maxEnergyFor(base);
  base.missions = freshWeeklyMissions(base);
  ensureDailyState(base, dayKeyOf());
  base.hallOfFameScore = hofSummary(base).score;
  return base;
}

/** Make sure save-compatible blocks exist on a cloned career. */
function ensureCareerBlocks(c: CareerState): void {
  c.life = ensureLife(c);
  c.promotedLog = c.promotedLog ?? { HS_JV: { year: 1, week: 1 } };
  c.achievements = c.achievements ?? { unlocked: {} };
  if (!c.achievements.unlocked || typeof c.achievements.unlocked !== 'object') c.achievements.unlocked = {};
  c.tutorial = c.tutorial ?? { done: true };
  c.weekly.teamDone = Array.isArray(c.weekly.teamDone) ? c.weekly.teamDone : [];
  c.weekly.rematches = typeof c.weekly.rematches === 'number' ? c.weekly.rematches : 0;
  c.idleWeeks = typeof c.idleWeeks === 'number' && c.idleWeeks > 0 ? Math.floor(c.idleWeeks) : 0;
  c.rivals = c.rivals ?? [];
  c.teammates = c.teammates ?? [];
  ensureDailyState(c, dayKeyOf());
}

/** Mark and pay out any achievements the career has just earned. */
function applyAchievements(c: CareerState, messages: string[]): AchievementUnlock[] {
  const fresh = grantNewAchievements(c);
  if (fresh.length === 0) return [];
  for (const a of fresh) {
    c.xp += a.xp;
    c.totalXp += a.xp;
    c.money += a.money;
    c.totalEarned += a.money;
    messages.push(`Achievement unlocked: ${a.def.name} · +${a.xp} XP${a.money > 0 ? ` · +$${a.money}` : ''}`);
    c.news.unshift(news(c.year, c.week, `Achievement unlocked: ${a.def.name} — ${a.def.blurb}`, 'gold'));
  }
  c.news = c.news.slice(0, 30);
  return fresh.map((a) => toUnlock(a.def));
}

/** Grant achievements after a purchase or deal and append them to its message. */
function grantAndNote(c: CareerState, message: string | null): string | null {
  const notes: string[] = [];
  for (let pass = 0; pass < 3; pass++) {
    const fresh = grantNewAchievements(c);
    if (fresh.length === 0) break;
    for (const a of fresh) {
      c.xp += a.xp;
      c.totalXp += a.xp;
      c.money += a.money;
      c.totalEarned += a.money;
      notes.push(`Achievement: ${a.def.name} · +${a.xp} XP${a.money > 0 ? ` · +$${a.money}` : ''}`);
      c.news.unshift(news(c.year, c.week, `Achievement unlocked: ${a.def.name} — ${a.def.blurb}`, 'gold'));
    }
    refreshHof(c);
  }
  if (notes.length === 0) return message;
  c.news = c.news.slice(0, 30);
  return [message, ...notes].filter(Boolean).join(' · ');
}

/* ----------------------------- Progression ----------------------------- */

export interface PromotionCheck {
  key: string;
  label: string;
  done: boolean;
  value: string;
  target: string;
  /** 0..100 completion for progress bars. */
  pct: number;
}

export interface PromotionStatus {
  eligible: boolean;
  isMax: boolean;
  nextRank: RankId | null;
  checks: PromotionCheck[];
}

export function promotionStatus(career: CareerState): PromotionStatus {
  const rank = RANKS[career.rank];
  const c = rank.criteria;
  if (!c) return { eligible: false, isMax: true, nextRank: null, checks: [] };
  const rp = career.rankProgress;
  const checks: PromotionCheck[] = [
    {
      key: 'races',
      label: `Complete ${c.races} meets`,
      done: rp.races >= c.races,
      value: `${Math.min(rp.races, c.races)}/${c.races}`,
      target: `${c.races}`,
      pct: Math.min(100, Math.round((rp.races / c.races) * 100)),
    },
    {
      key: 'rating',
      label: `Earn ${c.rating} rating points`,
      done: rp.rating >= c.rating,
      value: `${Math.min(rp.rating, c.rating)}/${c.rating}`,
      target: `${c.rating}`,
      pct: Math.min(100, Math.round((rp.rating / c.rating) * 100)),
    },
  ];
  if (c.championships > 0) {
    checks.push({
      key: 'championships',
      label: `Race ${c.championships} championship event${c.championships > 1 ? 's' : ''}`,
      done: rp.championships >= c.championships,
      value: `${Math.min(rp.championships, c.championships)}/${c.championships}`,
      target: `${c.championships}`,
      pct: Math.min(100, Math.round((rp.championships / c.championships) * 100)),
    });
  }
  if (c.championshipBest !== null) {
    const bestDone = rp.championshipBest !== null && rp.championshipBest <= c.championshipBest;
    checks.push({
      key: 'championshipBest',
      label: `Finish top ${c.championshipBest} at a championship`,
      done: bestDone,
      value: rp.championshipBest === null ? '—' : placementLabel(rp.championshipBest),
      target: placementLabel(c.championshipBest),
      pct: bestDone ? 100 : 0,
    });
  }
  const nextIdx = rank.index + 1;
  const nextRank = RANK_ORDER[nextIdx] ?? null;
  return {
    eligible: checks.every((c2) => c2.done),
    isMax: false,
    nextRank,
    checks,
  };
}

export function hofSummary(career: CareerState): HallOfFameSummary {
  const items: { label: string; points: number }[] = [];
  const add = (label: string, points: number) => {
    if (points > 0) items.push({ label, points });
  };
  add('Olympic gold medals', career.olympicMedals.gold * 40);
  add('Olympic silver medals', career.olympicMedals.silver * 25);
  add('Olympic bronze medals', career.olympicMedals.bronze * 15);
  add('World gold medals', career.worldMedals.gold * 18);
  add('World silver medals', career.worldMedals.silver * 11);
  add('World bronze medals', career.worldMedals.bronze * 7);
  add('National titles', career.nationalTitles * 7);
  add('World records', career.worldRecords * 25);
  add('National records', career.nationalRecords * 10);
  add('Career wins', career.careerWins * 3);
  add('Career podiums', career.careerPodiums * 1);
  add('Peak rank', (career.bestRankIndex + 1) * 8);
  const rivalWins = career.rivals.reduce((sum, r) => sum + r.wins, 0);
  const rivalLosses = career.rivals.reduce((sum, r) => sum + r.losses, 0);
  add('Rivalry series wins', rivalWins * 3);
  const completedYears = Math.max(0, career.year - 1 + (career.week >= 49 ? 1 : 0));
  add('Longevity', Math.min(completedYears, 16) * 2);
  const score = items.reduce((s, i) => s + i.points, 0);
  return {
    score,
    threshold: HOF_THRESHOLD,
    inducted: score >= HOF_THRESHOLD,
    inductedYear: career.retiredYear ?? career.year,
    breakdown: items,
    medals: career.medals,
    olympicMedals: career.olympicMedals,
    worldMedals: career.worldMedals,
    worldRecords: career.worldRecords,
    nationalRecords: career.nationalRecords,
    wins: career.careerWins,
    peakRank: RANK_ORDER[career.bestRankIndex] ?? career.rank,
    yearsActive: Math.max(1, completedYears || career.year),
    rivalSeriesWins: rivalWins,
    rivalSeriesLosses: rivalLosses,
  };
}

function refreshHof(c: CareerState) {
  c.hallOfFameScore = hofSummary(c).score;
}

/* ----------------------------- Race resolution ----------------------------- */

export interface AppliedRace {
  career: CareerState;
  summary: RaceRewardSummary;
}

export function applyRaceToCareer(
  career: CareerState,
  setup: RaceSetup,
  outcome: RaceOutcome,
  rng: () => number = Math.random,
): AppliedRace {
  const c = clone(career);
  const prevTotalXp = career.totalXp;
  const prevMoney = career.money;
  const prevEnergy = career.energy;
  const prevStrain = career.strain;
  const prevRating = career.rankProgress?.rating ?? 0;
  ensureCareerBlocks(c);
  c.missions = ensureWeeklyMissions(c);
  c.momentum = c.momentum ?? { weeks: 0, best: 0 };
  const { meet, event, venue } = setup;
  const eventId = event.id;
  const rank = RANKS[c.rank];
  const coach = COACH_MAP[c.coachId] ?? COACH_MAP.volunteer;
  const lifestyle = lifestyleBonuses(c);
  const placement = outcome.placement;
  const fieldSize = outcome.fieldSize;
  const time = outcome.time;
  const isHeat = meet.stage === 'HEAT';
  const isFinal = meet.stage === 'FINAL';
  const isChampionshipFinal = meet.championship && !isHeat;
  const isRematch = meet.rematch === true;

  // --- Momentum streak: consecutive weeks with at least one race ---
  // A rival rematch is a bonus race: it never consumes the weekly race and
  // never starts or breaks the momentum streak.
  const firstRaceThisWeek = !c.weekly.raced && !isRematch;
  if (firstRaceThisWeek) {
    c.momentum.weeks += 1;
    c.momentum.best = Math.max(c.momentum.best, c.momentum.weeks);
  }
  const streakWeeks = c.momentum.weeks;
  const streakPct = momentumPercent(streakWeeks);
  const streakMilestone = firstRaceThisWeek ? momentumMilestoneMoney(streakWeeks, rank.index) : 0;

  // --- Marks & ghosts ---
  const previousPr = c.prs[eventId] ?? null;
  const pr = previousPr === null || time < previousPr;
  const sbMarker = c.seasonBests[eventId];
  const sb = !sbMarker || sbMarker.year !== c.year || time < sbMarker.time;
  const worldRecord = time < currentWorldRecordFor(event, c.profile.division, c.worldRecordTimes);
  const nationalRecord = time < event.nrSeconds;

  // Ghost samples always use the simulated race clock, never realistic seconds.
  const gameTime = toGameTime(event, time, c.profile.division);
  const samples = outcome.samples.length
    ? outcome.samples
    : Array.from({ length: 9 }, (_, i) => ({ t: (gameTime * i) / 8, s: (event.courseMeters * i) / 8 }));

  if (pr) {
    c.prs[eventId] = time;
    c.ghostPR[eventId] = { time, year: c.year, samples, label: `PR ${formatTime(time)}` };
  }
  if (sb) {
    c.seasonBests[eventId] = { time, year: c.year };
    c.ghostSB[eventId] = { time, year: c.year, samples, label: `SB ${formatTime(time)}` };
  }
  if (worldRecord) {
    c.worldRecords += 1;
    // The player's time becomes the new world record for this event.
    c.worldRecordTimes = { ...(c.worldRecordTimes ?? {}), [eventId]: time };
  }
  if (nationalRecord) c.nationalRecords += 1;

  // --- XP ---
  const baseXp = placementXp(placement, fieldSize);
  const rankMul = rank.xpMultiplier;
  const meetMul = meet.xpMultiplier * (isHeat ? 0.6 : 1);
  const focusMul = isFocusEvent(c.profile.focus, eventId) ? 1.1 : 1;
  const gpaMul = rank.student ? 1 + clamp((c.gpa - 2.5) * 0.05, 0, 0.1) : 1;
  const coachMul = 1 + coach.xpBonus;
  const lifeMul = 1 + lifestyle.xpBonus + happinessXpBonus(c);
  const placeXp = Math.round(baseXp * rankMul * meetMul * focusMul * gpaMul * coachMul * lifeMul);
  const xpBreakdown: { label: string; value: number }[] = [];
  xpBreakdown.push({
    label: `Finish & placing (${placementLabel(placement)}, ${rank.short} ×${rankMul.toFixed(2)}, meet ×${meetMul.toFixed(2)})`,
    value: placeXp,
  });
  if (pr) xpBreakdown.push({ label: previousPr === null ? 'First mark bonus' : 'Personal record bonus', value: 35 });
  if (worldRecord) xpBreakdown.push({ label: 'WORLD RECORD bonus', value: 140 });
  else if (nationalRecord) xpBreakdown.push({ label: 'National record bonus', value: 60 });
  if (outcome.beatRival) xpBreakdown.push({ label: 'Rival beaten', value: 30 });
  const craftBonus = Math.min(25, Math.round(outcome.draftSeconds * 0.7)) + Math.min(22, Math.round(outcome.bestLineSeconds * 0.6));
  if (craftBonus > 0) xpBreakdown.push({ label: 'Drafting & best lines', value: craftBonus });
  if (outcome.perfectJumps > 0) xpBreakdown.push({ label: `Perfect jumps ×${outcome.perfectJumps}`, value: outcome.perfectJumps * 8 });
  if (outcome.kickUsed) xpBreakdown.push({ label: 'Kick executed', value: 6 });
  if (streakPct > 0) {
    const xpBeforeMomentum = xpBreakdown.reduce((s, i) => s + i.value, 0);
    const streakXp = Math.round((xpBeforeMomentum * streakPct) / 100);
    if (streakXp > 0) xpBreakdown.push({ label: `Momentum streak ×${streakWeeks} (+${streakPct}% XP)`, value: streakXp });
  }
  const totalXp = xpBreakdown.reduce((s, i) => s + i.value, 0);

  // --- Money ---
  const prize = roundTo(meet.purse * placementPurseShare(placement, fieldSize) * (1 + lifestyle.prizeBonus), 5);
  const moneyBreakdown: { label: string; value: number }[] = [];
  moneyBreakdown.push({
    label: lifestyle.prizeBonus > 0 ? 'Prize money (includes agent bonus)' : 'Prize money',
    value: prize,
  });
  const sponsorBefore = c.sponsor ? SPONSOR_MAP[c.sponsor.id] : null;
  let sponsorCompleted: string | null = null;
  let gearRewardText: string | null = null;
  let sponsorBonusMoney = 0;
  let sponsorBonusXp = 0;
  let sponsorProgress: number | null = null;

  if (c.sponsor && sponsorBefore) {
    let inc = 0;
    const obj = sponsorBefore.objective;
    if (obj.type === 'RACES' && !isHeat) inc = 1;
    else if (obj.type === 'TOP3' && !isHeat && placement <= 3) inc = 1;
    else if (obj.type === 'WINS' && placement === 1) inc = 1;
    else if (obj.type === 'CHAMPIONSHIP' && isChampionshipFinal && placement <= Math.ceil(fieldSize / 2)) inc = 1;
    if (inc > 0) {
      c.sponsor.progress += inc;
      sponsorProgress = c.sponsor.progress;
    }
    if (c.sponsor.progress >= obj.count) {
      sponsorCompleted = sponsorBefore.name;
      sponsorBonusMoney = sponsorBefore.reward;
      sponsorBonusXp = sponsorBefore.rewardXp;
      if (sponsorBefore.gearReward) {
        const slot = sponsorBefore.gearReward.slot;
        const tiers = getGearTiers(c.gear);
        const maxTier = GEAR_SLOT_MAP[slot].tiers.length - 1;
        const nextTier = Math.min(maxTier, tiers[slot] + sponsorBefore.gearReward.tiers);
        if (nextTier > tiers[slot]) {
          const tierDef = GEAR_SLOT_MAP[slot].tiers[nextTier];
          c.gear = { ...c.gear, [`${slot}Id`]: tierDef.id };
          gearRewardText = `${GEAR_SLOT_MAP[slot].label}: ${tierDef.name}`;
        }
      }
      moneyBreakdown.push({ label: `${sponsorBefore.name} contract payout`, value: sponsorBonusMoney });
      c.sponsor = null;
    }
  }

  if (streakMilestone > 0) {
    moneyBreakdown.push({ label: `Momentum streak ×${streakWeeks} bonus`, value: streakMilestone });
  }

  // --- Rank progress & promotion ---
  const rp = { ...c.rankProgress };
  let ratingEarned = 0;
  if (isHeat) {
    ratingEarned = Math.ceil(ratingPointsFor(placement, false) / 2);
    rp.races += 1;
    rp.rating += ratingEarned;
  } else if (isChampionshipFinal) {
    ratingEarned = ratingPointsFor(placement, true);
    rp.races += 1;
    rp.rating += ratingEarned;
    rp.championships += 1;
    rp.championshipBest = rp.championshipBest === null ? placement : Math.min(rp.championshipBest, placement);
  } else {
    ratingEarned = ratingPointsFor(placement, false);
    rp.races += 1;
    rp.rating += ratingEarned;
  }
  c.rankProgress = rp;

  // --- Records / medals / counters ---
  const countsForTotals = !isHeat;
  if (countsForTotals) {
    c.careerRaces += 1;
    c.seasonRaces += 1;
    if (placement === 1) {
      c.careerWins += 1;
      c.seasonWins += 1;
    }
    if (placement <= 3) {
      c.careerPodiums += 1;
      c.seasonPodiums += 1;
    }
  }
  const medal = isChampionshipFinal ? medalForPlacement(placement) : null;
  if (medal) {
    c.medals[medal] += 1;
    if (meet.olympic && isFinal) {
      c.olympicMedals[medal] += 1;
    } else if (c.rank === 'WORLDS' || c.rank === 'OLYMPICS') {
      c.worldMedals[medal] += 1;
    } else if (medal === 'gold' && (c.rank === 'COLLEGE' || c.rank === 'CLUB' || c.rank === 'TRIALS')) {
      // Senior national-level titles only (collegiate, club and national championships).
      // High-school district/state wins do not count as national titles.
      c.nationalTitles += 1;
    }
  }

  // --- Rival story: trash talk, heat, rematch payoff ---
  let rivalBeaten: boolean | null = null;
  let rivalStory: RivalStoryUpdate | null = null;
  let rivalPayoff: RivalPayoff | null = null;
  if (meet.rivalId && outcome.beatRival !== null) {
    const rival = c.rivals.find((r) => r.id === meet.rivalId);
    if (rival) {
      const beat = outcome.beatRival;
      const wasRematch = meet.rematch === true;
      const heatBefore = rival.heat ?? 0;
      if (beat) rival.wins += 1;
      else rival.losses += 1;
      if (wasRematch) rival.rematches = (rival.rematches ?? 0) + 1;
      rival.heat = Math.min(100, heatBefore + (beat ? 25 : 15) + (wasRematch ? 10 : 0));
      rival.lastMeet = { venueId: venue.id, eventId, year: c.year, week: c.week };
      const talk = rivalTalkFor(rival, beat ? 'W' : 'L', wasRematch);
      rival.talk = talk.talk;
      rival.talkTone = talk.tone;
      rivalBeaten = beat;

      // Payoff: settle the feud by winning a rematch, or by beating a rival
      // whose heat has already reached boiling point.
      const payoffDue = !rival.payoffClaimed && beat && (wasRematch || rival.heat >= 80);
      if (payoffDue) {
        rival.payoffClaimed = true;
        rival.heat = 100;
        const payMoney = rivalPayoffMoney(rank.index);
        const payXp = rivalPayoffXp(rank.index);
        xpBreakdown.push({ label: `Rivalry payoff — settled with ${rival.name}`, value: payXp });
        moneyBreakdown.push({ label: `Rivalry payoff — settled with ${rival.name}`, value: payMoney });
        rivalPayoff = {
          rivalId: rival.id,
          rivalName: rival.name,
          title: `${rival.name} settled`,
          text: rivalPayoffLine(rival),
          money: payMoney,
          xp: payXp,
        };
        c.news.unshift(
          news(c.year, c.week, `RIVALRY SETTLED! You beat ${rival.name} when it mattered. Payoff: $${payMoney} and +${payXp} XP.`, 'gold'),
        );
      }
      const chapter = rivalChapter(rival.heat, rival.payoffClaimed);
      rivalStory = {
        rivalId: rival.id,
        rivalName: rival.name,
        talk: talk.talk,
        tone: talk.tone,
        heat: rival.heat,
        heatBefore,
        chapter: chapter.title,
        chapterBlurb: chapter.blurb,
        wins: rival.wins,
        losses: rival.losses,
        rematch: wasRematch,
        payoffPaid: !!rivalPayoff,
      };
      if (!rivalPayoff) {
        c.news.unshift(news(c.year, c.week, `${rival.name} after the race: “${talk.talk}”`, beat ? 'info' : 'warn'));
      }
    }
  }

  // --- Olympic final flow ---
  let olympicFinalQualified = false;
  let olympicFinalPending = false;
  if (meet.olympic && isHeat) {
    if (placement <= 6) {
      olympicFinalQualified = true;
      olympicFinalPending = true;
      c.pendingOlympicFinal = {
        year: meet.year,
        week: meet.week,
        venueId: meet.venueId,
        eventId: meet.eventId,
        meetId: pendingFinalMeetId(meet.year, meet.week, meet.venueId, meet.eventId),
        travelPaid: true,
      };
      c.news.unshift(news(c.year, c.week, `Olympic heat cleared! ${placementLabel(placement)} in the heat — you are in the medal final.`, 'gold'));
    } else {
      c.pendingOlympicFinal = null;
      c.news.unshift(news(c.year, c.week, `Olympic heat: ${placementLabel(placement)} — top 6 advanced. The final dream ends here.`, 'warn'));
    }
  } else if (c.pendingOlympicFinal) {
    c.pendingOlympicFinal = null;
  }

  // --- Energy, strain, injury ---
  const raceEnergy = isFinal ? 8 : 16;
  c.energy = clamp(c.energy - raceEnergy, 0, maxEnergyFor(c));
  const strainBase = 12 + (placement <= 3 ? 2 : 0) + (c.energy < 25 ? 3 : 0);
  const strainAfter = c.strain + strainGainFor(c, strainBase);
  const strainResult = checkStrainInjury(c, strainAfter, rng);
  if (strainResult.triggered) {
    if (lifestyle.injuryRelief > 0) {
      strainResult.injury.weeksRemaining = Math.max(1, strainResult.injury.weeksRemaining - lifestyle.injuryRelief);
    }
    c.activeInjury = strainResult.injury;
    c.strain = strainResult.newStrain;
    c.news.unshift(news(c.year, c.week, `Injury alert: ${strainResult.injury.name}. ${strainResult.injury.weeksRemaining} week(s) of rehab recommended.`, 'warn'));
  } else {
    c.strain = clamp(strainAfter, 0, 99);
    if (c.strain >= 85) {
      c.news.unshift(news(c.year, c.week, 'Medical staff warns: strain is very high. Rest or rehab before the next hard effort.', 'warn'));
    }
  }
  if (c.activeInjury && !strainResult.triggered && c.strain >= 68) {
    c.news.unshift(news(c.year, c.week, 'Racing through a niggle — recovery week strongly advised.', 'warn'));
  }

  // --- Promotion ---
  let promotedTo: RankId | null = null;
  const status = promotionStatus(c);
  if (status.eligible && status.nextRank) {
    promotedTo = status.nextRank;
    c.rank = promotedTo;
    c.bestRankIndex = Math.max(c.bestRankIndex, RANKS[promotedTo].index);
    c.promotedLog = { ...(c.promotedLog ?? {}), [promotedTo]: { year: c.year, week: c.week } };
    c.rankProgress = { rating: 0, races: 0, championships: 0, championshipBest: null };
    c.news.unshift(news(c.year, c.week, `PROMOTED! You are now competing at ${RANKS[promotedTo].name}. ${RANKS[promotedTo].blurb}`, 'gold'));
    if (promotedTo === 'COLLEGE' && !c.rivals.some((r) => r.sinceRank === 'COLLEGE')) {
      const newRival = createRival(
        [c.profile.name, ...c.rivals.map((r) => r.name)],
        Math.floor(rng() * 1e9) ^ 0x2f6e2b1,
        'COLLEGE',
        c.profile.division,
      );
      c.rivals.push(newRival);
      c.news.unshift(news(c.year, c.week, `New rival on campus: ${newRival.name} from ${newRival.countryCode} is already running their mouth.`, 'info'));
    }
  }
  const promoBonus = promotedTo ? PROMOTION_BONUS[promotedTo] ?? 0 : 0;
  if (promoBonus > 0) moneyBreakdown.push({ label: `Promotion bonus (${RANKS[promotedTo as RankId].short})`, value: promoBonus });

  // --- Travel, money & XP totals (base race values; achievements below) ---
  if (meet.travelCost > 0) moneyBreakdown.push({ label: `Travel — ${venue.name}`, value: -meet.travelCost });
  const sponsorXp = sponsorBonusXp;
  if (sponsorXp > 0) xpBreakdown.push({ label: `${sponsorCompleted} contract XP`, value: sponsorXp });
  let netMoney = moneyBreakdown.reduce((s, i) => s + i.value, 0);
  let finalXp = xpBreakdown.reduce((s, i) => s + i.value, 0);
  c.money += netMoney;
  c.totalEarned += prize + sponsorBonusMoney + promoBonus + streakMilestone;
  c.xp += finalXp;
  c.totalXp += finalXp;

  // --- Weekly flags, daily progress, tutorial ---
  if (!isRematch) c.weekly.raced = true;
  if (isRematch) c.weekly.rematches += 1;
  bumpDaily(c, 'SESSION', 1);
  c.tutorial = { done: true };

  // --- News & history ---
  const tag = `${meet.name}`;
  if (isHeat) {
    // heat news already added above
  } else if (meet.olympic && isFinal && medal) {
    c.news.unshift(news(c.year, c.week, `${medal.toUpperCase()} MEDAL at the Olympic Games! ${formatTime(time)} in the ${event.shortName}.`, 'gold'));
  } else if (worldRecord) {
    c.news.unshift(news(c.year, c.week, `WORLD RECORD! ${formatTime(time)} in the ${event.shortName} at ${tag}.`, 'gold'));
  } else if (pr) {
    c.news.unshift(news(c.year, c.week, `New PR in the ${event.shortName}: ${formatTime(time)} at ${tag} (${placementLabel(placement)}).`, 'good'));
  } else if (placement <= 3) {
    c.news.unshift(news(c.year, c.week, `${placementLabel(placement)} in the ${event.shortName} at ${tag} — ${formatTime(time)}.`, 'good'));
  } else {
    c.news.unshift(news(c.year, c.week, `Finished ${placementLabel(placement)} in the ${event.shortName} at ${tag} — ${formatTime(time)}.`, 'info'));
  }
  if (nationalRecord && !worldRecord) {
    c.news.unshift(news(c.year, c.week, `National record! ${formatTime(time)} in the ${event.shortName}.`, 'gold'));
  }
  if (streakMilestone > 0) {
    c.news.unshift(
      news(c.year, c.week, `Momentum streak! ${streakWeeks} weeks in a row with a race. Streak bonus $${streakMilestone} and +${streakPct}% race XP.`, 'gold'),
    );
  }
  if (rivalBeaten !== null && meet.rivalId) {
    const rival = c.rivals.find((r) => r.id === meet.rivalId);
    if (rival) {
      c.news.unshift(
        news(
          c.year,
          c.week,
          rivalBeaten
            ? `Rivalry win: you beat ${rival.name} at ${tag}. Series ${rival.wins}–${rival.losses}.`
            : `Rivalry loss: ${rival.name} got the better of you at ${tag}. Series ${rival.wins}–${rival.losses}.`,
          rivalBeaten ? 'good' : 'warn',
        ),
      );
    }
  }
  if (sponsorCompleted) {
    c.news.unshift(
      news(c.year, c.week, `${sponsorCompleted} contract complete! Payout $${sponsorBonusMoney}${gearRewardText ? ` and free gear (${gearRewardText})` : ''}.`, 'gold'),
    );
  }
  c.news = c.news.slice(0, 30);

  const record = {
    id: uid('race'),
    year: c.year,
    week: c.week,
    meetName: meet.name,
    eventId,
    venueId: venue.id,
    placement,
    fieldSize,
    time,
    pr,
    sb,
    worldRecord,
    nationalRecord,
    championship: meet.championship,
    xp: finalXp,
    money: netMoney,
    rivalBeaten,
    label: `${placementLabel(placement)} · ${formatTime(time)}${meet.stage !== 'MAIN' ? ` · ${meet.stage}` : ''}`,
  };
  c.history.unshift(record);
  c.history = c.history.slice(0, 100);
  refreshHof(c);

  // --- Achievements: evaluated after totals, history and Hall of Fame so
  // prize money, championship wins and Hall score all count this race.
  const achUnlocked: AchievementUnlock[] = [];
  for (let pass = 0; pass < 3; pass++) {
    const fresh = grantNewAchievements(c);
    if (fresh.length === 0) break;
    for (const a of fresh) {
      achUnlocked.push(toUnlock(a.def));
      xpBreakdown.push({ label: `Achievement — ${a.def.name}`, value: a.xp });
      c.xp += a.xp;
      c.totalXp += a.xp;
      finalXp += a.xp;
      if (a.money > 0) {
        moneyBreakdown.push({ label: `Achievement — ${a.def.name}`, value: a.money });
        c.money += a.money;
        c.totalEarned += a.money;
        netMoney += a.money;
      }
      c.news.unshift(news(c.year, c.week, `Achievement unlocked: ${a.def.name} — ${a.def.blurb}`, 'gold'));
    }
    refreshHof(c);
  }
  c.news = c.news.slice(0, 30);
  record.xp = finalXp;
  record.money = netMoney;

  const fightLine = buildFightLine(placement, fieldSize, pr, worldRecord, promotedTo, meet.olympic && isFinal, medal);
  const changes: RaceChanges = {
    xp: c.totalXp - prevTotalXp,
    money: c.money - prevMoney,
    energyBefore: prevEnergy,
    energyAfter: c.energy,
    strainBefore: prevStrain,
    strainAfter: c.strain,
    ratingBefore: prevRating,
    ratingAfter: c.rankProgress.rating,
    ratingEarned,
    promoted: !!promotedTo,
  };

  const summary: RaceRewardSummary = {
    placement,
    fieldSize,
    time,
    pr,
    sb,
    worldRecord,
    nationalRecord,
    previousPr,
    xp: finalXp,
    xpBreakdown,
    money: netMoney,
    moneyBreakdown,
    travelCost: meet.travelCost,
    ratingEarned,
    rivalBeaten,
    promotedTo,
    sponsorProgress,
    sponsorCompleted,
    gearReward: gearRewardText,
    results: outcome.results,
    splits: outcome.splits,
    photoFinish: outcome.photoFinish,
    stage: meet.stage,
    olympicFinalQualified,
    olympicFinalPending,
    fightLine,
    changes,
    achievements: achUnlocked,
    rivalStory,
    rivalPayoff,
  };
  return { career: c, summary };
}

function buildFightLine(
  placement: number,
  fieldSize: number,
  pr: boolean,
  worldRecord: boolean,
  promotedTo: RankId | null,
  olympicFinal: boolean,
  medal: string | null,
): string {
  if (worldRecord) return 'History. The record books have a new name.';
  if (olympicFinal && medal) return medal === 'gold' ? 'Olympic champion. The whole world saw it.' : `An Olympic ${medal} medal. A night to frame on the wall.`;
  if (promotedTo) return `Promoted to ${RANKS[promotedTo].name}. The next level starts now.`;
  if (pr && placement === 1) return 'A win and a new personal best. A statement night.';
  if (placement === 1) return 'First to the tape. Nobody had an answer.';
  if (pr) return 'A new personal best. The clock is moving your way.';
  if (placement <= 3) return 'A podium finish. The hard weeks are paying off.';
  if (placement <= Math.ceil(fieldSize / 2)) return 'Solid running in the pack. Keep stacking weeks.';
  return 'Tough day at the office. Rest, regroup and go again.';
}

/* ----------------------------- Weekly actions ----------------------------- */

export interface ActionOutcome {
  career: CareerState;
  error: string | null;
  messages: string[];
  unlocked?: AchievementUnlock[];
}

export function applyWeeklyAction(career: CareerState, actionId: ActionId, rng: () => number = Math.random): ActionOutcome {
  const def = ACTION_MAP[actionId];
  if (!def) return { career, error: 'Unknown action', messages: [] };
  if (career.retired) return { career, error: 'This career is complete', messages: [] };
  if (career.weekly.usedActions.includes(actionId)) {
    return { career, error: `You already did ${def.name} this week`, messages: [] };
  }
  const rank = RANKS[career.rank];
  const coach = COACH_MAP[career.coachId] ?? COACH_MAP.volunteer;
  if (def.minRank && rank.index < def.minRank) {
    return { career, error: `Requires ${RANKS[RANK_ORDER[def.minRank]].name}`, messages: [] };
  }
  if (actionId === 'classes' && !rank.student) {
    return { career, error: 'You are not enrolled this season', messages: [] };
  }
  if (actionId === 'workShift' && rank.jobPay <= 0) {
    return { career, error: 'No time for a side job at this level', messages: [] };
  }
  if (actionId === 'therapy' && !career.activeInjury && career.strain < 40) {
    return { career, error: 'Nothing to rehab — strain is low', messages: [] };
  }
  if (def.moneyCost > career.money) {
    return { career, error: `Not enough cash (need $${def.moneyCost})`, messages: [] };
  }
  if (def.energyCost > 0 && career.energy < def.energyCost) {
    return { career, error: `Not enough energy (need ${def.energyCost})`, messages: [] };
  }
  const c = clone(career);
  ensureCareerBlocks(c);
  const messages: string[] = [];
  const maxEnergy = maxEnergyFor(c);
  const lifestyle = lifestyleBonuses(c);

  // Energy & money
  if (def.energyCost >= 0) {
    c.energy = clamp(c.energy - def.energyCost, 0, maxEnergy);
  } else {
    c.energy = clamp(c.energy - def.energyCost, 0, maxEnergy);
  }
  c.money -= def.moneyCost;
  let moneyEarned = def.moneyGain;
  if (actionId === 'workShift') moneyEarned = rank.jobPay;
  if (moneyEarned > 0) {
    c.money += moneyEarned;
    c.totalEarned += moneyEarned;
    messages.push(`Shift pay +$${moneyEarned}`);
  }

  // Strain & injury
  let strainDelta = def.strain;
  if (strainDelta > 0) strainDelta = strainGainFor(c, strainDelta);
  const strainAfter = Math.max(0, c.strain + strainDelta);
  const result = checkStrainInjury(c, strainAfter, rng);
  if (result.triggered) {
    if (lifestyle.injuryRelief > 0) {
      result.injury.weeksRemaining = Math.max(1, result.injury.weeksRemaining - lifestyle.injuryRelief);
    }
    c.activeInjury = result.injury;
    c.strain = result.newStrain;
    messages.push(`Overtraining! ${result.injury.name} — ${result.injury.weeksRemaining} week(s) rehab`);
    c.news.unshift(news(c.year, c.week, `Injury alert: ${result.injury.name} (${result.injury.weeksRemaining} week rehab). Rest or physical therapy.`, 'warn'));
  } else {
    c.strain = clamp(strainAfter, 0, 99);
  }

  // XP
  const xpGain = Math.round(def.xp * (1 + coach.xpBonus * 0.5 + lifestyle.xpBonus + happinessXpBonus(c)));
  c.xp += xpGain;
  c.totalXp += xpGain;
  messages.unshift(`+${xpGain} XP`);

  // Permanent attribute gains from focused sessions
  if (def.statGain) {
    (Object.keys(def.statGain) as StatKey[]).forEach((key) => {
      const gain = def.statGain?.[key] ?? 0;
      if (gain <= 0) return;
      const before = c.stats[key];
      c.stats[key] = Math.min(MAX_STAT, before + gain);
      if (c.stats[key] > before) messages.push(`${STAT_META[key].label} +${c.stats[key] - before}`);
    });
  }

  // Action specifics
  if (actionId === 'classes') {
    c.weeksSinceClass = 0;
    c.weekly.classAttended = true;
    const gpaBefore = c.gpa;
    c.gpa = Math.min(4.0, Math.round((c.gpa + 0.12) * 100) / 100);
    messages.push(`GPA ${gpaBefore.toFixed(2)} → ${c.gpa.toFixed(2)} · eligibility secure`);
  }
  if (actionId === 'therapy' && c.activeInjury) {
    const inj: MinorInjury = { ...c.activeInjury, weeksRemaining: c.activeInjury.weeksRemaining - 1 };
    if (inj.weeksRemaining <= 0) {
      messages.push(`${c.activeInjury.name} cleared — you are back to full speed`);
      c.news.unshift(news(c.year, c.week, `Rehab complete: ${c.activeInjury.name} cleared.`, 'good'));
      c.activeInjury = null;
    } else {
      messages.push(`Rehab: ${c.activeInjury.name} — ${inj.weeksRemaining} week(s) left`);
      c.activeInjury = inj;
    }
  }
  if (actionId === 'rest' && c.activeInjury) {
    messages.push('Rest helps, but only physical therapy speeds up an injury');
  }

  c.weekly.usedActions.push(actionId);
  if (actionId === 'rest') c.weekly.restCount += 1;
  bumpDaily(c, 'SESSION', 1);
  if (def.group === 'TRAIN') bumpDaily(c, 'TRAIN', 1);
  if (def.group === 'RECOVER') bumpDaily(c, 'RECOVER', 1);
  const unlocked = applyAchievements(c, messages);
  refreshHof(c);
  return { career: c, error: null, messages, unlocked };
}

/** One of the free weekly team-room tasks (squad session or pep talk). */
export function applyTeamTask(career: CareerState, taskId: TeamTaskId, rng: () => number = Math.random): ActionOutcome {
  const def = TEAM_TASK_MAP[taskId];
  if (!def) return { career, error: 'Unknown team task', messages: [] };
  if (career.retired) return { career, error: 'This career is complete', messages: [] };
  const c = clone(career);
  ensureCareerBlocks(c);
  if (c.weekly.teamDone.includes(taskId)) return { career, error: `You already did ${def.name} this week`, messages: [] };
  const maxEnergy = maxEnergyFor(c);
  if (def.energy < 0 && c.energy < -def.energy) return { career, error: `Not enough energy (need ${-def.energy})`, messages: [] };
  const coach = COACH_MAP[c.coachId] ?? COACH_MAP.volunteer;
  const messages: string[] = [];
  c.energy = clamp(c.energy + def.energy, 0, maxEnergy);
  if (def.energy > 0) messages.push(`+${def.energy} energy`);

  const strainBefore = c.strain;
  let strainDelta = def.strain;
  if (strainDelta > 0) strainDelta = strainGainFor(c, strainDelta);
  const strainAfter = Math.max(0, c.strain + strainDelta);
  const result = checkStrainInjury(c, strainAfter, rng);
  if (result.triggered) {
    c.activeInjury = result.injury;
    c.strain = result.newStrain;
    messages.push(`Overtraining! ${result.injury.name} — ${result.injury.weeksRemaining} week(s) rehab`);
    c.news.unshift(news(c.year, c.week, `Injury alert: ${result.injury.name} (${result.injury.weeksRemaining} week rehab). Rest or physical therapy.`, 'warn'));
  } else {
    c.strain = clamp(strainAfter, 0, 99);
    if (def.strain < 0 && c.strain < strainBefore) messages.push(`strain −${Math.round(strainBefore - c.strain)}`);
  }

  const xpGain = Math.round(def.xp * (1 + coach.xpBonus * 0.5 + lifestyleBonuses(c).xpBonus + happinessXpBonus(c)));
  c.xp += xpGain;
  c.totalXp += xpGain;
  messages.unshift(`+${xpGain} XP`);
  c.weekly.teamDone.push(taskId);
  bumpDaily(c, 'SESSION', 1);
  bumpDaily(c, 'TEAM', 1);
  if (def.countsAs === 'TRAIN') bumpDaily(c, 'TRAIN', 1);
  else bumpDaily(c, 'RECOVER', 1);
  c.news.unshift(news(c.year, c.week, `${def.name} with the team. ${def.blurb}`, 'info'));
  c.news = c.news.slice(0, 30);
  const unlocked = applyAchievements(c, messages);
  refreshHof(c);
  return { career: c, error: null, messages, unlocked };
}

/** Roll daily goals over to today and grant any achievements already earned. */
export function applyRefreshDaily(career: CareerState): ActionOutcome {
  if (career.retired) return { career, error: null, messages: [], unlocked: [] };
  const c = clone(career);
  ensureCareerBlocks(c);
  const messages: string[] = [];
  const unlocked = applyAchievements(c, messages);
  const changed = JSON.stringify(c) !== JSON.stringify(career);
  return { career: changed ? c : career, error: null, messages, unlocked };
}

/* ----------------------------- Week advance ----------------------------- */

export interface AdvanceWeekResult {
  career: CareerState;
  lines: string[];
  enteredWeek: number;
  enteredYear: number;
  yearEndReview: boolean;
}

export function advanceWeek(career: CareerState, rng: () => number = Math.random): AdvanceWeekResult {
  const c = clone(career);
  ensureCareerBlocks(c);
  const life = c.life!;
  const lines: string[] = [];
  const oldWeek = c.week;
  let yearEndReview = false;
  c.momentum = c.momentum ?? { weeks: 0, best: 0 };

  // Weekly settle
  const passive = passiveStrainRecovery(c) + lifestyleBonuses(c).weeklyStrain;
  const strainBefore = c.strain;
  c.strain = clamp(c.strain - passive, 0, 99);
  if (strainBefore - c.strain >= 1) lines.push(`Recovery: strain −${Math.round(strainBefore - c.strain)}`);

  if (c.activeInjury) {
    const weeks = c.activeInjury.weeksRemaining - 1;
    if (weeks <= 0) {
      lines.push(`${c.activeInjury.name} healed — back to full speed`);
      c.news.unshift(news(c.year, c.week, `Injury healed: ${c.activeInjury.name} is behind you.`, 'good'));
      c.activeInjury = null;
    } else {
      c.activeInjury = { ...c.activeInjury, weeksRemaining: weeks };
      lines.push(`${c.activeInjury.name}: ${weeks} week(s) of rehab left`);
    }
  }

  const rank = RANKS[c.rank];
  if (rank.student) {
    if (!c.weekly.classAttended) {
      c.weeksSinceClass += 1;
      c.gpa = Math.max(2.0, Math.round((c.gpa - 0.02) * 100) / 100);
    }
    if (c.weeksSinceClass === 3) {
      c.news.unshift(news(c.year, c.week, 'Academic warning: attend a class this week or eligibility will lapse.', 'warn'));
      lines.push('Academic warning: one more week without a class and eligibility lapses.');
    } else if (c.weeksSinceClass >= 4) {
      lines.push('Ineligible: attend a class to restore eligibility.');
    }
  }

  if (c.pendingOlympicFinal) {
    lines.push('The Olympic final was not run. The medal chance slips away.');
    c.news.unshift(news(c.year, c.week, 'Olympic final missed — the window closed.', 'warn'));
    c.pendingOlympicFinal = null;
  }

  // Life check: mood fades without attention, and fame needs keeping.
  const hadLifeTime = life.usedThisWeek.length > 0;
  const happyBefore = life.happiness;
  life.happiness = clamp(life.happiness - (hadLifeTime ? 1 : 4), 10, 100);
  if (life.fame > 0) life.fame = clamp(life.fame - 1, 0, 100);
  if (!hadLifeTime && happyBefore - life.happiness >= 1) {
    lines.push('Life: no time off this week — happiness −4. Visit the Life tab for a break.');
  }

  // Momentum: racing every week keeps the streak alive.
  const racedThisWeek = c.weekly.raced;
  if (!racedThisWeek && c.momentum.weeks > 0) {
    const ended = c.momentum.weeks;
    c.momentum.weeks = 0;
    lines.push(`Momentum streak ended at ${ended} week${ended === 1 ? '' : 's'} — race this week to start a new one.`);
    c.news.unshift(news(c.year, c.week, `Momentum streak ended at ${ended} week${ended === 1 ? '' : 's'}. Race again to rebuild it.`, 'info'));
  }

  // Detraining: fitness slips when a full week passes with no training and no racing.
  // Training sessions, the squad team session and any race (rematches included) keep it sharp.
  c.idleWeeks = Math.max(0, Math.floor(c.idleWeeks ?? 0));
  const trainedThisWeek =
    c.weekly.usedActions.some((id) => ACTION_MAP[id]?.group === 'TRAIN') ||
    c.weekly.teamDone.some((id) => TEAM_TASK_MAP[id]?.countsAs === 'TRAIN');
  const racedOrRematch = c.weekly.raced || c.weekly.rematches > 0;
  if (trainedThisWeek || racedOrRematch) {
    if (c.idleWeeks > 0) {
      lines.push(`Back to work: training and racing reset your fitness base after ${c.idleWeeks} idle week${c.idleWeeks === 1 ? '' : 's'}.`);
    }
    c.idleWeeks = 0;
  } else {
    c.idleWeeks += 1;
    if (c.idleWeeks === 1) {
      lines.push('No training or racing this week — your fitness will start to slip if this goes on.');
    } else {
      const heavy = c.idleWeeks >= 4 ? 2 : 1;
      const keys: StatKey[] = c.idleWeeks >= 4 ? ['topSpeed', 'stamina', 'form', 'kick'] : ['topSpeed', 'stamina', 'form'];
      const nextStats = { ...c.stats };
      const lost: string[] = [];
      for (const key of keys) {
        const drop = Math.min(heavy, Math.max(0, nextStats[key] - 8));
        if (drop > 0) {
          nextStats[key] -= drop;
          lost.push(`${STAT_META[key].label} −${drop}`);
        }
      }
      if (lost.length > 0) {
        c.stats = nextStats;
        lines.push(`Detraining: ${c.idleWeeks} weeks without training or racing — ${lost.join(', ')}.`);
        c.news.unshift(
          news(c.year, c.week, `Detraining: ${c.idleWeeks} weeks off the track cost you ${lost.join(', ')}. Train or race to keep your fitness.`, 'warn'),
        );
      } else {
        lines.push(`Detraining: ${c.idleWeeks} weeks without training or racing. Train or race to keep your fitness.`);
      }
    }
  }

  // Reset weekly flags for the new week
  c.weekly = { raced: false, usedActions: [], restCount: 0, classAttended: false, teamDone: [], rematches: 0 };
  c.life = { ...life, usedThisWeek: [] };

  let newWeek = oldWeek + 1;
  if (newWeek > 52) {
    newWeek = 1;
    c.year += 1;
    c.age += 1;
    c.seasonWins = 0;
    c.seasonRaces = 0;
    c.seasonPodiums = 0;
    c.seasonBests = {};
    c.ghostSB = {};
    // Aging tick: peak in the mid-to-late 20s, gradual decline in the 30s.
    if (c.age >= 31) {
      const drop = c.age >= 34 ? 2 : 1;
      c.stats = {
        ...c.stats,
        topSpeed: Math.max(10, c.stats.topSpeed - drop),
        stamina: Math.max(10, c.stats.stamina - (c.age >= 33 ? 1 : 0)),
        kick: Math.max(10, c.stats.kick - (c.age >= 36 ? 1 : 0)),
      };
      lines.push(`Aging curve: age ${c.age}. Top Speed −${drop}${c.age >= 33 ? ', Stamina −1' : ''}${c.age >= 36 ? ', Kick −1' : ''}.`);
      c.news.unshift(news(c.year, 1, `Birthday: age ${c.age}. Father Time takes a small bite out of your speed — train smart.`, 'info'));
    } else if (c.age === 29) {
      lines.push('You are entering your physical peak. Make these seasons count.');
    }
    if (isOlympicYear(c.year)) {
      c.news.unshift(news(c.year, 1, 'OLYMPIC YEAR! The Games come to Tokyo at week 48. The countdown is on.', 'gold'));
      lines.push('Olympic year! Week 48 in Tokyo.');
    }
  }
  c.week = newWeek;
  c.season = seasonForWeek(c.week);
  c.energy = maxEnergyFor(c);
  // Fresh goals for the new week (frozen kinds, targets and rewards).
  c.missions = freshWeeklyMissions(c);

  // Season change notes
  const oldSeason = seasonForWeek(oldWeek);
  if (seasonForWeek(newWeek) !== oldSeason) {
    const meta = SEASON_META[seasonForWeek(newWeek)];
    if (seasonForWeek(newWeek) === 'BREAK') {
      lines.push(newWeek >= 49 ? 'Year-end break: recover, shop for gear and review the season.' : 'Winter bridge: build your base, recover and shop for gear.');
    } else {
      lines.push(`${meta.phase} begins.`);
    }
  }

  // Year-end review at week 49
  if (newWeek === 49 && c.yearEndReviewed < c.year) {
    yearEndReview = true;
    c.yearEndReviewed = c.year;
    const awardXp = Math.round(c.seasonWins * 18 + c.seasonPodiums * 8 + Math.min(6, c.seasonRaces) * 6);
    if (awardXp > 0) {
      c.xp += awardXp;
      c.totalXp += awardXp;
    }
    lines.push(`Season review: ${c.seasonRaces} meets, ${c.seasonWins} wins, ${c.seasonPodiums} podiums. Award bonus +${awardXp} XP.`);
    c.news.unshift(
      news(
        c.year,
        49,
        `Season awards: ${c.seasonWins} win${c.seasonWins === 1 ? '' : 's'} and ${c.seasonPodiums} podium${c.seasonPodiums === 1 ? '' : 's'} this year. Bonus +${awardXp} XP.`,
        c.seasonWins > 0 ? 'gold' : 'info',
      ),
    );
    if (c.year === 1 || c.year % 4 === 0) {
      lines.push(`Next Olympic Games: Year ${nextOlympicYear(c.year)}.`);
    }
    if (c.age < 26) {
      lines.push('Retirement opens at age 26 at the year-end review.');
    } else {
      lines.push('You are eligible to retire and submit your Hall of Fame case.');
    }
  }

  // Championship reminder
  if (isChampionshipWeek(c.week) && c.yearEndReviewed >= 0) {
    lines.push(`Championship week! The ${RANKS[c.rank].championshipName} is on the calendar.`);
  }

  // Keep energy pool sensible after promotion/aging
  c.energy = Math.min(c.energy, maxEnergyFor(c));
  c.news = c.news.slice(0, 30);
  refreshHof(c);
  // Make sure eligibility helper does not produce unused import warnings in some builds.
  void studentEligible;
  void EVENT_ORDER;
  void EVENTS;
  void isOlympicYear;
  void rng;

  return { career: c, lines, enteredWeek: c.week, enteredYear: c.year, yearEndReview };
}

/** Claim a finished weekly goal for XP and cash. One claim per goal per week. */
export function applyClaimMission(career: CareerState, missionId: string): ActionOutcome {
  if (career.retired) return { career, error: 'This career is complete', messages: [] };
  const c = clone(career);
  ensureCareerBlocks(c);
  const state = ensureWeeklyMissions(c);
  const mission = weeklyMissionsFor(c).find((m) => m.id === missionId);
  if (!mission) return { career, error: 'That goal is no longer active', messages: [] };
  if (mission.claimed) return { career, error: 'Reward already claimed', messages: [] };
  if (!mission.done) return { career, error: 'Finish the goal first', messages: [] };
  c.missions = { weekKey: state.weekKey, goals: state.goals, claimed: [...new Set([...state.claimed, mission.id])] };
  c.xp += mission.xp;
  c.totalXp += mission.xp;
  c.money += mission.money;
  c.totalEarned += mission.money;
  const claimMessages = [`Goal complete: ${mission.name} · +${mission.xp} XP · +$${mission.money}`];
  const unlocked = applyAchievements(c, claimMessages);
  refreshHof(c);
  return {
    career: c,
    error: null,
    messages: claimMessages,
    unlocked,
  };
}

/* ----------------------------- Life activities & lifestyle ----------------------------- */

export function applyLifeActivity(career: CareerState, activityId: string, rng: () => number = Math.random): ActionOutcome {
  const def = LIFE_ACTIVITY_MAP[activityId];
  if (!def) return { career, error: 'Unknown activity', messages: [] };
  if (career.retired) return { career, error: 'This career is complete', messages: [] };
  const c = clone(career);
  ensureCareerBlocks(c);
  const life = c.life!;
  if (life.usedThisWeek.includes(activityId)) {
    return { career, error: `You already did ${def.name} this week`, messages: [] };
  }
  const rank = RANKS[c.rank];
  if (def.rankMin && rank.index < def.rankMin) {
    return { career, error: `Requires ${RANKS[RANK_ORDER[def.rankMin]].name}`, messages: [] };
  }
  if (def.cost > c.money) return { career, error: `Not enough cash (need $${def.cost})`, messages: [] };
  if (def.energyCost > 0 && c.energy < def.energyCost) {
    return { career, error: `Not enough energy (need ${def.energyCost})`, messages: [] };
  }

  const messages: string[] = [];
  const maxEnergy = maxEnergyFor(c);
  const coach = COACH_MAP[c.coachId] ?? COACH_MAP.volunteer;
  if (def.cost > 0) {
    c.money -= def.cost;
    messages.push(`−$${def.cost}`);
  }
  c.energy = clamp(c.energy - def.energyCost, 0, maxEnergy);
  if (def.energyCost < 0) messages.push(`+${-def.energyCost} energy`);
  const strainBefore = c.strain;
  let strainDelta = def.strain;
  if (strainDelta > 0) strainDelta = strainGainFor(c, strainDelta);
  let strainAfter = Math.max(0, c.strain + strainDelta);
  if (def.vacation) strainAfter = 0;
  const strainResult = checkStrainInjury(c, strainAfter, rng);
  if (strainResult.triggered) {
    if (strainResult.injury) {
      const relief = lifestyleBonuses(c).injuryRelief;
      if (relief > 0) strainResult.injury.weeksRemaining = Math.max(1, strainResult.injury.weeksRemaining - relief);
    }
    c.activeInjury = strainResult.injury;
    c.strain = strainResult.newStrain;
    messages.push(`Overtraining! ${strainResult.injury.name}`);
    c.news.unshift(news(c.year, c.week, `Injury alert: ${strainResult.injury.name} (${strainResult.injury.weeksRemaining} week rehab). Rest or physical therapy.`, 'warn'));
  } else {
    c.strain = clamp(strainAfter, 0, 99);
  }
  if (c.strain < strainBefore) messages.push(`strain −${Math.round(strainBefore - c.strain)}`);
  if (def.happiness) {
    life.happiness = clamp(life.happiness + def.happiness, 0, 100);
    messages.push(`+${def.happiness} happiness`);
  }
  if (def.fame) {
    life.fame = clamp(life.fame + def.fame, 0, 100);
    messages.push(`+${def.fame} fame`);
  }
  if (def.xp > 0) {
    const xpGain = Math.round(def.xp * (1 + coach.xpBonus * 0.5 + lifestyleBonuses(c).xpBonus + happinessXpBonus(c)));
    c.xp += xpGain;
    c.totalXp += xpGain;
    messages.unshift(`+${xpGain} XP`);
  }
  if (def.vacation) {
    c.strain = 0;
    messages.push('Legs fully reset');
  }
  life.usedThisWeek.push(activityId);
  bumpDaily(c, 'LIFE', 1);
  if (activityId === 'party') c.news.unshift(news(c.year, c.week, 'You threw a party that the whole town is still talking about.', 'info'));
  else if (activityId === 'charity') c.news.unshift(news(c.year, c.week, 'You ran a charity 5K for a local cause. Fans loved it.', 'good'));
  else if (activityId === 'getaway') c.news.unshift(news(c.year, c.week, 'A weekend away from the track. Fresh legs, clear head.', 'info'));
  else if (activityId === 'socialPost') c.news.unshift(news(c.year, c.week, 'Your training vlog is making the rounds online.', 'info'));
  c.news = c.news.slice(0, 30);
  const unlocked = applyAchievements(c, messages);
  refreshHof(c);
  return { career: c, error: null, messages, unlocked };
}

export function applyBuyLifestyle(career: CareerState, itemId: string): SimpleResult {
  const def = LIFESTYLE_MAP[itemId];
  if (!def) return { career, error: 'Item not found', message: null };
  if (career.retired) return { career, error: 'This career is complete', message: null };
  const c = clone(career);
  c.life = ensureLife(c);
  c.promotedLog = c.promotedLog ?? { HS_JV: { year: 1, week: 1 } };
  if (c.life.owned.includes(itemId)) return { career, error: 'You already own this', message: null };
  if (def.rankMin && RANKS[c.rank].index < def.rankMin) {
    return { career, error: `Requires ${RANKS[RANK_ORDER[def.rankMin]].name}`, message: null };
  }
  if (c.money < def.cost) return { career, error: `Not enough cash (need $${def.cost})`, message: null };
  c.money -= def.cost;
  c.life.owned.push(itemId);
  const gains: string[] = [];
  if (def.statGain) {
    (Object.keys(def.statGain) as StatKey[]).forEach((key) => {
      const gain = def.statGain?.[key] ?? 0;
      if (gain <= 0) return;
      const before = c.stats[key];
      c.stats[key] = Math.min(MAX_STAT, before + gain);
      if (c.stats[key] > before) gains.push(`${STAT_META[key].label} +${c.stats[key] - before}`);
    });
  }
  if (def.fame) {
    c.life.fame = clamp(c.life.fame + def.fame, 0, 100);
    gains.push(`+${def.fame} fame`);
  }
  if (def.happiness) {
    c.life.happiness = clamp(c.life.happiness + def.happiness, 0, 100);
    gains.push(`+${def.happiness} happiness`);
  }
  c.news.unshift(news(c.year, c.week, `Lifestyle upgrade: ${def.name}. ${def.blurb}`, 'good'));
  c.news = c.news.slice(0, 30);
  refreshHof(c);
  const msg = grantAndNote(c, `${def.name} purchased${gains.length ? ' · ' + gains.join(' · ') : ''}`);
  return { career: c, error: null, message: msg };
}

/* ----------------------------- Upgrades & deals ----------------------------- */

export interface SimpleResult {
  career: CareerState;
  error: string | null;
  message: string | null;
}

export function applyUpgradeStat(career: CareerState, key: StatKey): SimpleResult {
  if (career.retired) return { career, error: 'This career is complete', message: null };
  if (career.stats[key] >= MAX_STAT) return { career, error: 'Stat is already maxed out', message: null };
  const cost = statUpgradeCost(career.stats[key]);
  if (career.xp < cost) return { career, error: `Not enough XP (need ${cost})`, message: null };
  const c = clone(career);
  c.xp -= cost;
  c.stats[key] += 1;
  refreshHof(c);
  const msg = grantAndNote(c, `${key} upgraded to ${c.stats[key]}`);
  return { career: c, error: null, message: msg };
}

export function applyBuyGearTier(career: CareerState, slot: GearSlot): SimpleResult {
  if (career.retired) return { career, error: 'This career is complete', message: null };
  const tiers = getGearTiers(career.gear);
  const current = tiers[slot];
  const slotDef = GEAR_SLOT_MAP[slot];
  if (!slotDef) return { career, error: 'Unknown gear slot', message: null };
  if (current >= slotDef.tiers.length - 1) return { career, error: 'Already at the top tier', message: null };
  const next = slotDef.tiers[current + 1];
  if (career.money < next.cost) return { career, error: `Not enough cash (need $${next.cost})`, message: null };
  const c = clone(career);
  c.money -= next.cost;
  c.gear = { ...c.gear, [`${slot}Id`]: next.id };
  c.news.unshift(news(c.year, c.week, `New gear: ${next.name} (${GEAR_SLOT_MAP[slot].label}) — ${next.blurb}`, 'good'));
  c.news = c.news.slice(0, 30);
  refreshHof(c);
  const msg = grantAndNote(c, `Equipped ${next.name}`);
  return { career: c, error: null, message: msg };
}

export function applyHireCoach(career: CareerState, coachId: string): SimpleResult {
  const coach = COACH_MAP[coachId];
  if (!coach) return { career, error: 'Coach not found', message: null };
  if (career.retired) return { career, error: 'This career is complete', message: null };
  if (coachId === career.coachId) return { career, error: 'Already your coach', message: null };
  if (RANKS[career.rank].index < coach.rankMin) {
    return { career, error: `Requires ${RANK_ORDER[coach.rankMin]} rank (${RANKS[RANK_ORDER[coach.rankMin]].name})`, message: null };
  }
  if (career.money < coach.cost) return { career, error: `Not enough cash (need $${coach.cost})`, message: null };
  const c = clone(career);
  c.money -= coach.cost;
  c.coachId = coachId;
  c.news.unshift(news(c.year, c.week, `Hired ${coach.name} (${coach.role}). ${coach.blurb}`, 'good'));
  c.news = c.news.slice(0, 30);
  c.energy = Math.min(maxEnergyFor(c), c.energy + coach.recoveryBonus);
  refreshHof(c);
  const msg = grantAndNote(c, `${coach.name} joins your team`);
  return { career: c, error: null, message: msg };
}

export function applyAcceptSponsor(career: CareerState, sponsorId: string): SimpleResult {
  const sponsor = SPONSOR_MAP[sponsorId];
  if (!sponsor) return { career, error: 'Sponsor not found', message: null };
  if (career.retired) return { career, error: 'This career is complete', message: null };
  if (career.sponsor) return { career, error: 'Finish or drop your current contract first', message: null };
  if (RANKS[career.rank].index < sponsor.rankMin) {
    return { career, error: `Requires ${RANKS[RANK_ORDER[sponsor.rankMin]].name}`, message: null };
  }
  const c = clone(career);
  c.money += sponsor.signingBonus;
  c.totalEarned += sponsor.signingBonus;
  c.sponsor = { id: sponsorId, acceptedYear: c.year, acceptedWeek: c.week, progress: 0 };
  c.news.unshift(news(c.year, c.week, `Signed with ${sponsor.name}! Signing bonus $${sponsor.signingBonus}. Goal: ${sponsor.objective.label}.`, 'good'));
  c.news = c.news.slice(0, 30);
  refreshHof(c);
  const msg = grantAndNote(c, `Signed with ${sponsor.name}`);
  return { career: c, error: null, message: msg };
}

export function applyDropSponsor(career: CareerState): SimpleResult {
  if (!career.sponsor) return { career, error: 'No active contract', message: null };
  const c = clone(career);
  const sponsor = SPONSOR_MAP[c.sponsor!.id];
  c.sponsor = null;
  c.news.unshift(news(c.year, c.week, `Parted ways with ${sponsor?.name ?? 'sponsor'}.`, 'info'));
  c.news = c.news.slice(0, 30);
  const msg = grantAndNote(c, 'Contract released');
  return { career: c, error: null, message: msg };
}

/* ----------------------------- Retirement ----------------------------- */

export interface RetirementResult {
  career: CareerState;
  summary: HallOfFameSummary;
  plaque: HofPlaque | null;
  message: string;
}

export function applyRetire(career: CareerState): RetirementResult {
  const c = clone(career);
  const summary = hofSummary(c);
  c.retired = true;
  c.retiredYear = c.year;
  c.retirementSummary = summary;
  c.hallOfFameScore = summary.score;
  let plaque: HofPlaque | null = null;
  if (summary.inducted) {
    plaque = {
      id: uid('plaque'),
      name: c.profile.name,
      countryCode: c.profile.countryCode,
      school: c.profile.school,
      colorPrimary: c.profile.colorPrimary,
      colorSecondary: c.profile.colorSecondary,
      score: summary.score,
      inductedYear: c.year,
      careerYears: Math.max(1, c.retiredYear),
      peakRank: summary.peakRank,
      medals: summary.medals,
      olympicMedals: summary.olympicMedals,
      worldMedals: summary.worldMedals,
      worldRecords: summary.worldRecords,
      nationalRecords: summary.nationalRecords,
      wins: summary.wins,
      breakdown: summary.breakdown,
    };
    c.news.unshift(news(c.year, c.week, `HALL OF FAME INDUCTEE! Final score ${summary.score}. Your plaque joins the Trophy Room.`, 'gold'));
  } else {
    c.news.unshift(
      news(c.year, c.week, `Career complete. Hall of Fame score ${summary.score} (${summary.threshold} needed). The trophy room waits for your next run.`, 'info'),
    );
  }
  return {
    career: c,
    summary,
    plaque,
    message: plaque ? 'Hall of Fame plaque inducted!' : `Career complete — ${summary.score}/${summary.threshold} Hall of Fame points`,
  };
}

export { formatTime };
export type { Meet, WeeklyDigest };
