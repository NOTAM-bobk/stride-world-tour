import type { AchievementState, CareerState, DailyState, EventId, GhostProfile, HofPlaque, RivalState, SettingsState, TeammateState, TutorialState } from '../types';
import { RANKS, RANK_ORDER } from '../data/ranks';
import { EVENTS } from '../data/events';
import { normalizeLife } from '../data/life';
import { dayKeyOf, ensureDailyState, validDaily } from '../data/daily';
import { initialRivalTalk } from '../data/rivalry';
import { toRealTime } from '../simulation/racePhysics';
import { formatTime } from './format';

export const SAVE_VERSION = 1;
/** 2 = race times stored as realistic seconds (fast-clock scale applied). 3 = faster race clock; ghost samples rescaled. */
const TIMING_VERSION = 3;
const REAL_TIME_VERSION = 2;

/** Base durations (game seconds) used before the faster race clock. */
const LEGACY_BASE_DURATION: Partial<Record<EventId, number>> = {
  '200m': 14.6,
  '400m': 27.5,
  '600m': 34.5,
  '800m': 45,
  '1000m': 54,
  '1500m': 68,
  '2000m_SC': 62,
  '3000m_SC': 92,
  '5000m': 100,
  '10000m': 125,
  XC_5K: 88,
  XC_6K: 97,
  XC_8K: 104,
  XC_10K: 120,
};

function migrateHistoryLabel(label: string, time: number): string {
  // Old labels look like "1st · 1:28.00" or "2nd · 14.60 · FINAL".
  return label.replace(/(·\s*)(\d+:\d{1,2}(?:\.\d+)?|\d+(?:\.\d+)?)/, (_m, sep: string) => `${sep}${formatTime(time)}`);
}

function migrateGhost(old: GhostProfile, scale: (t: number) => number, prefix: 'PR' | 'SB'): GhostProfile {
  const time = scale(old.time);
  // Ghost samples keep the simulated clock: only the shown/saved time changes.
  return { ...old, time, label: `${prefix} ${formatTime(time)}` };
}

export interface SaveFile {
  app: 'stride-world-tour';
  version: number;
  exportedAt: string;
  career: CareerState;
  trophyRoom: HofPlaque[];
  settings?: SettingsState;
}

export function buildSaveFile(career: CareerState, trophyRoom: HofPlaque[], settings?: SettingsState): SaveFile {
  return {
    app: 'stride-world-tour',
    version: SAVE_VERSION,
    exportedAt: new Date().toISOString(),
    career,
    trophyRoom,
    settings,
  };
}

export function serializeSave(file: SaveFile): string {
  return JSON.stringify(file, null, 2);
}

export interface ParsedSave {
  career: CareerState;
  trophyRoom: HofPlaque[];
  settings?: SettingsState;
}

function normalizeMissions(missions: CareerState['missions']): NonNullable<CareerState['missions']> {
  const goals = (Array.isArray(missions?.goals) ? missions!.goals : []).filter(
    (g) =>
      !!g &&
      typeof g.kind === 'string' &&
      typeof g.target === 'number' &&
      typeof g.xp === 'number' &&
      typeof g.money === 'number',
  );
  const valid = goals.length === 3;
  return {
    weekKey: valid && typeof missions?.weekKey === 'string' ? missions!.weekKey : '',
    goals: valid ? goals : [],
    claimed: valid && Array.isArray(missions?.claimed) ? missions!.claimed.filter((id) => typeof id === 'string') : [],
  };
}

function normalizeAchievements(achievements: AchievementState | undefined | null): AchievementState {
  const unlocked: AchievementState['unlocked'] = {};
  if (achievements && typeof achievements === 'object' && achievements.unlocked && typeof achievements.unlocked === 'object') {
    for (const [id, at] of Object.entries(achievements.unlocked)) {
      if (at && typeof at === 'object' && typeof at.year === 'number' && typeof at.week === 'number') {
        unlocked[id] = { year: at.year, week: at.week };
      }
    }
  }
  return { unlocked };
}

function normalizeTutorial(tutorial: TutorialState | undefined | null): TutorialState {
  // Older saves never see the first-week tutorial: it is for brand new careers.
  if (!tutorial || typeof tutorial !== 'object') return { done: true };
  return { done: tutorial.done !== false };
}

function normalizeWorldRecordTimes(raw: unknown): Partial<Record<EventId, number>> {
  const out: Partial<Record<EventId, number>> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!(id in EVENTS)) continue;
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
      out[id as EventId] = value;
    }
  }
  return out;
}

function normalizeRival(r: RivalState): RivalState {
  return {
    ...r,
    heat: typeof r.heat === 'number' ? Math.max(0, Math.min(100, r.heat)) : 0,
    talk: typeof r.talk === 'string' ? r.talk : initialRivalTalk(r),
    talkTone: r.talkTone === 'gloat' || r.talkTone === 'salt' || r.talkTone === 'callout' ? r.talkTone : null,
    lastMeet: r.lastMeet && typeof r.lastMeet === 'object' && typeof r.lastMeet.venueId === 'string' ? r.lastMeet : null,
    payoffClaimed: r.payoffClaimed === true,
    rematches: typeof r.rematches === 'number' ? Math.max(0, Math.floor(r.rematches)) : 0,
  };
}

function normalizeTeammate(t: TeammateState): TeammateState | null {
  if (!t || typeof t !== 'object' || typeof t.id !== 'string' || typeof t.name !== 'string') return null;
  const archetype =
    t.archetype === 'FRONTRUNNER' || t.archetype === 'SIT_KICK' || t.archetype === 'GRINDER' || t.archetype === 'RABBIT'
      ? t.archetype
      : 'GRINDER';
  return {
    id: t.id,
    name: t.name,
    countryCode: typeof t.countryCode === 'string' ? t.countryCode : 'USA',
    archetype,
    colorPrimary: typeof t.colorPrimary === 'string' ? t.colorPrimary : '#E8552F',
    colorSecondary: typeof t.colorSecondary === 'string' ? t.colorSecondary : '#1E1712',
    sinceRank: t.sinceRank ?? 'HS_JV',
    sinceYear: typeof t.sinceYear === 'number' ? t.sinceYear : 1,
    sinceWeek: typeof t.sinceWeek === 'number' ? t.sinceWeek : 1,
  };
}

/** Fill defaults for fields added after launch so old saves keep working. */
export function normalizeCareer(career: CareerState): CareerState {
  const savedMomentum = career.momentum;
  const legacyRaced = career.weekly?.raced === true;
  const momentumWeeks = savedMomentum
    ? typeof savedMomentum.weeks === 'number' && savedMomentum.weeks > 0
      ? Math.floor(savedMomentum.weeks)
      : 0
    : legacyRaced
      ? 1
      : 0;
  const momentumBest = savedMomentum
    ? Math.max(momentumWeeks, typeof savedMomentum.best === 'number' && savedMomentum.best > 0 ? Math.floor(savedMomentum.best) : 0)
    : momentumWeeks;
  // Older saves stored race times on the fast simulated clock. Convert marks,
  // season bests, ghosts and history to realistic seconds once.
  const timingVersion = typeof career.timingVersion === 'number' ? career.timingVersion : 1;
  let prs = career.prs ?? {};
  let seasonBests = career.seasonBests ?? {};
  let ghostPR = career.ghostPR ?? {};
  let ghostSB = career.ghostSB ?? {};
  let history = career.history ?? [];
  // Old game-clock marks are scaled to the current race clock before conversion.
  const clockFactor = (ev: (typeof EVENTS)[EventId]) => ev.baseDuration / (LEGACY_BASE_DURATION[ev.id] ?? ev.baseDuration);
  if (timingVersion < REAL_TIME_VERSION) {
    const raceDivision = career.profile?.division ?? 'MALE';
    const convertedPrs: typeof prs = { ...prs };
    for (const id of Object.keys(convertedPrs) as EventId[]) {
      const ev = EVENTS[id];
      const t = convertedPrs[id];
      if (ev && typeof t === 'number') convertedPrs[id] = toRealTime(ev, t * clockFactor(ev), raceDivision);
    }
    prs = convertedPrs;
    const convertedSB: typeof seasonBests = { ...seasonBests };
    for (const id of Object.keys(convertedSB) as EventId[]) {
      const ev = EVENTS[id];
      const sb = convertedSB[id];
      if (ev && sb) convertedSB[id] = { ...sb, time: toRealTime(ev, sb.time * clockFactor(ev), raceDivision) };
    }
    seasonBests = convertedSB;
    const convertedGhostPR: typeof ghostPR = { ...ghostPR };
    for (const id of Object.keys(convertedGhostPR) as EventId[]) {
      const ev = EVENTS[id];
      const g = convertedGhostPR[id];
      if (ev && g) convertedGhostPR[id] = migrateGhost(g, (t) => toRealTime(ev, t * clockFactor(ev), raceDivision), 'PR');
    }
    ghostPR = convertedGhostPR;
    const convertedGhostSB: typeof ghostSB = { ...ghostSB };
    for (const id of Object.keys(convertedGhostSB) as EventId[]) {
      const ev = EVENTS[id];
      const g = convertedGhostSB[id];
      if (ev && g) convertedGhostSB[id] = migrateGhost(g, (t) => toRealTime(ev, t * clockFactor(ev), raceDivision), 'SB');
    }
    ghostSB = convertedGhostSB;
    history = history.map((r) => {
      const ev = EVENTS[r.eventId];
      if (!ev || typeof r.time !== 'number') return r;
      const t = toRealTime(ev, r.time * clockFactor(ev), raceDivision);
      return { ...r, time: t, label: typeof r.label === 'string' ? migrateHistoryLabel(r.label, t) : r.label };
    });
  }
  // v3: races run faster (shorter base durations), so ghost samples recorded
  // on the old game clock are rescaled to the new clock.
  if (timingVersion < 3) {
    const rescaleGhost = (g: GhostProfile, ev: (typeof EVENTS)[EventId]): GhostProfile => {
      const factor = clockFactor(ev);
      return { ...g, samples: g.samples.map((s) => ({ ...s, t: s.t * factor })) };
    };
    const nextPr: typeof ghostPR = { ...ghostPR };
    for (const id of Object.keys(nextPr) as EventId[]) {
      const ev = EVENTS[id];
      const g = nextPr[id];
      if (ev && g) nextPr[id] = rescaleGhost(g, ev);
    }
    ghostPR = nextPr;
    const nextSb: typeof ghostSB = { ...ghostSB };
    for (const id of Object.keys(nextSb) as EventId[]) {
      const ev = EVENTS[id];
      const g = nextSb[id];
      if (ev && g) nextSb[id] = rescaleGhost(g, ev);
    }
    ghostSB = nextSb;
  }
  const out: CareerState = {
    ...career,
    version: SAVE_VERSION,
    // Older saves have no nutrition slot yet: start them on water and a banana.
    gear: { ...career.gear, nutritionId: career.gear?.nutritionId ?? 'nutrition_0' },
    timingVersion: TIMING_VERSION,
    prs,
    seasonBests,
    ghostPR,
    ghostSB,
    history,
    life: normalizeLife(career.life),
    promotedLog: career.promotedLog ?? { HS_JV: { year: 1, week: 1 } },
    missions: normalizeMissions(career.missions),
    momentum: { weeks: momentumWeeks, best: momentumBest },
    daily: validDaily(career.daily) ? career.daily : undefined,
    achievements: normalizeAchievements(career.achievements),
    tutorial: normalizeTutorial(career.tutorial),
    idleWeeks: typeof career.idleWeeks === 'number' && career.idleWeeks > 0 ? Math.floor(career.idleWeeks) : 0,
    weeksSinceClass: career.weeksSinceClass ?? 0,
    gpa: career.gpa ?? 2.8,
    olympicMedals: career.olympicMedals ?? { gold: 0, silver: 0, bronze: 0 },
    worldMedals: career.worldMedals ?? { gold: 0, silver: 0, bronze: 0 },
    nationalTitles: career.nationalTitles ?? 0,
    worldRecords: career.worldRecords ?? 0,
    worldRecordTimes: normalizeWorldRecordTimes(career.worldRecordTimes),
    nationalRecords: career.nationalRecords ?? 0,
    seasonWins: career.seasonWins ?? 0,
    seasonRaces: career.seasonRaces ?? 0,
    seasonPodiums: career.seasonPodiums ?? 0,
    bestRankIndex: career.bestRankIndex ?? (RANKS[career.rank as keyof typeof RANKS]?.index ?? 0),
    pendingOlympicFinal: career.pendingOlympicFinal ?? null,
    yearEndReviewed: career.yearEndReviewed ?? 0,
    retired: career.retired ?? false,
    retiredYear: career.retiredYear ?? null,
    retirementSummary: career.retirementSummary ?? null,
    weekly: {
      raced: career.weekly?.raced ?? false,
      usedActions: career.weekly?.usedActions ?? [],
      restCount: career.weekly?.restCount ?? 0,
      classAttended: career.weekly?.classAttended ?? false,
      teamDone: Array.isArray(career.weekly?.teamDone) ? career.weekly!.teamDone.filter((id) => typeof id === 'string') : [],
      rematches: typeof career.weekly?.rematches === 'number' ? Math.max(0, Math.floor(career.weekly.rematches)) : 0,
    },
    rivals: (career.rivals ?? []).map(normalizeRival),
    teammates: Array.isArray(career.teammates)
      ? career.teammates.map(normalizeTeammate).filter((t): t is TeammateState => t !== null)
      : [],
    news: career.news ?? [],
  };
  // Roll daily goals over to today and keep the streak maths in one place.
  ensureDailyState(out, dayKeyOf());
  return out;
}

export function parseSaveFile(text: string): ParsedSave {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('That file is not valid JSON.');
  }
  if (!raw || typeof raw !== 'object') throw new Error('That file does not contain a Road to Olympics save.');
  const obj = raw as Partial<SaveFile> & { career?: Partial<CareerState> };
  const career = obj.career;
  if (!career || typeof career !== 'object') throw new Error('The save is missing its career data.');
  if (!career.profile || typeof career.profile.name !== 'string') throw new Error('The save is missing your runner profile.');
  if (!career.rank || !(RANK_ORDER as string[]).includes(career.rank)) throw new Error('The save has an unknown career rank.');
  if (!career.stats || typeof career.stats.topSpeed !== 'number') throw new Error('The save is missing runner stats.');
  if (typeof career.year !== 'number' || typeof career.week !== 'number') throw new Error('The save is missing calendar data.');
  if (!career.gear || typeof career.gear.shoesId !== 'string') throw new Error('The save is missing gear data.');
  // Fill defaults for forward compatibility with older saves.
  const normalized: CareerState = normalizeCareer(career as CareerState);
  const trophyRoom = Array.isArray(obj.trophyRoom) ? (obj.trophyRoom as HofPlaque[]) : [];
  return { career: normalized, trophyRoom, settings: obj.settings };
}

export function downloadTextFile(filename: string, text: string, mime = 'application/json'): void {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
