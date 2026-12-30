import type { CareerState, HofPlaque, SettingsState } from '../types';
import { RANKS, RANK_ORDER } from '../data/ranks';
import { normalizeLife } from '../data/life';

export const SAVE_VERSION = 1;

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

/** Fill defaults for fields added after launch so old saves keep working. */
export function normalizeCareer(career: CareerState): CareerState {
  return {
    ...career,
    version: SAVE_VERSION,
    life: normalizeLife(career.life),
    promotedLog: career.promotedLog ?? { HS_JV: { year: 1, week: 1 } },
    weeksSinceClass: career.weeksSinceClass ?? 0,
    gpa: career.gpa ?? 2.8,
    seasonBests: career.seasonBests ?? {},
    ghostPR: career.ghostPR ?? {},
    ghostSB: career.ghostSB ?? {},
    olympicMedals: career.olympicMedals ?? { gold: 0, silver: 0, bronze: 0 },
    worldMedals: career.worldMedals ?? { gold: 0, silver: 0, bronze: 0 },
    nationalTitles: career.nationalTitles ?? 0,
    worldRecords: career.worldRecords ?? 0,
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
    },
    rivals: career.rivals ?? [],
    history: career.history ?? [],
    news: career.news ?? [],
  };
}

export function parseSaveFile(text: string): ParsedSave {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('That file is not valid JSON.');
  }
  if (!raw || typeof raw !== 'object') throw new Error('That file does not contain a STRIDE save.');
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
