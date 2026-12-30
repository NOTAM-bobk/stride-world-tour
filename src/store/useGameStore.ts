import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  ActionId,
  CareerState,
  GearSlot,
  HofPlaque,
  RaceOutcome,
  RaceRewardSummary,
  RaceSetup,
  RunnerProfile,
  StatKey,
  WeeklyDigest,
} from '../types';
import {
  advanceWeek as advanceWeekPure,
  applyAcceptSponsor,
  applyBuyGearTier,
  applyBuyLifestyle,
  applyClaimMission,
  applyDropSponsor,
  applyHireCoach,
  applyLifeActivity,
  applyRaceToCareer,
  applyRetire,
  applyUpgradeStat,
  applyWeeklyAction,
  createNewCareer,
  hofSummary,
  type AdvanceWeekResult,
  type RetirementResult,
} from '../simulation/progress';
import { normalizeCareer, parseSaveFile, type ParsedSave } from '../utils/storage';

export interface RetireOutcome {
  error: string | null;
  summary: RetirementResult['summary'] | null;
  plaque: HofPlaque | null;
  message: string | null;
}

interface GameStore {
  career: CareerState | null;
  trophyRoom: HofPlaque[];
  startCareer: (profile: RunnerProfile) => void;
  doAction: (actionId: ActionId) => { error: string | null; messages: string[] };
  doLifeActivity: (activityId: string) => { error: string | null; messages: string[] };
  claimMission: (missionId: string) => { error: string | null; messages: string[] };
  buyLifestyle: (itemId: string) => { error: string | null; message: string | null };
  advanceWeek: () => AdvanceWeekResult | null;
  finishRace: (setup: RaceSetup, outcome: RaceOutcome) => RaceRewardSummary | null;
  upgradeStat: (key: StatKey) => { error: string | null; message: string | null };
  buyGear: (slot: GearSlot) => { error: string | null; message: string | null };
  hireCoach: (coachId: string) => { error: string | null; message: string | null };
  acceptSponsor: (sponsorId: string) => { error: string | null; message: string | null };
  dropSponsor: () => { error: string | null; message: string | null };
  retire: () => RetireOutcome;
  replaceCareer: (career: CareerState, digest?: WeeklyDigest) => void;
  importSave: (text: string) => { error: string | null };
  deleteCareer: () => void;
  clearTrophyRoom: () => void;
}

export const useGameStore = create<GameStore>()(
  persist(
    (set, get) => ({
      career: null,
      trophyRoom: [],

      startCareer: (profile) => {
        const career = createNewCareer(profile);
        set({ career });
      },

      doAction: (actionId) => {
        const career = get().career;
        if (!career) return { error: 'No active career', messages: [] };
        const res = applyWeeklyAction(career, actionId);
        if (res.error) return { error: res.error, messages: [] };
        set({ career: res.career });
        return { error: null, messages: res.messages };
      },

      doLifeActivity: (activityId) => {
        const career = get().career;
        if (!career) return { error: 'No active career', messages: [] };
        const res = applyLifeActivity(career, activityId);
        if (res.error) return { error: res.error, messages: [] };
        set({ career: res.career });
        return { error: null, messages: res.messages };
      },

      claimMission: (missionId) => {
        const career = get().career;
        if (!career) return { error: 'No active career', messages: [] };
        const res = applyClaimMission(career, missionId);
        if (res.error) return { error: res.error, messages: [] };
        set({ career: res.career });
        return { error: null, messages: res.messages };
      },

      buyLifestyle: (itemId) => {
        const career = get().career;
        if (!career) return { error: 'No active career', message: null };
        const res = applyBuyLifestyle(career, itemId);
        if (res.error) return { error: res.error, message: null };
        set({ career: res.career });
        return { error: null, message: res.message };
      },

      advanceWeek: () => {
        const career = get().career;
        if (!career || career.retired) return null;
        const res = advanceWeekPure(career);
        set({ career: res.career });
        return res;
      },

      finishRace: (setup, outcome) => {
        const career = get().career;
        if (!career) return null;
        const applied = applyRaceToCareer(career, setup, outcome);
        set({ career: applied.career });
        return applied.summary;
      },

      upgradeStat: (key) => {
        const career = get().career;
        if (!career) return { error: 'No active career', message: null };
        const res = applyUpgradeStat(career, key);
        if (res.error) return { error: res.error, message: null };
        set({ career: res.career });
        return { error: null, message: res.message };
      },

      buyGear: (slot) => {
        const career = get().career;
        if (!career) return { error: 'No active career', message: null };
        const res = applyBuyGearTier(career, slot);
        if (res.error) return { error: res.error, message: null };
        set({ career: res.career });
        return { error: null, message: res.message };
      },

      hireCoach: (coachId) => {
        const career = get().career;
        if (!career) return { error: 'No active career', message: null };
        const res = applyHireCoach(career, coachId);
        if (res.error) return { error: res.error, message: null };
        set({ career: res.career });
        return { error: null, message: res.message };
      },

      acceptSponsor: (sponsorId) => {
        const career = get().career;
        if (!career) return { error: 'No active career', message: null };
        const res = applyAcceptSponsor(career, sponsorId);
        if (res.error) return { error: res.error, message: null };
        set({ career: res.career });
        return { error: null, message: res.message };
      },

      dropSponsor: () => {
        const career = get().career;
        if (!career) return { error: 'No active career', message: null };
        const res = applyDropSponsor(career);
        if (res.error) return { error: res.error, message: null };
        set({ career: res.career });
        return { error: null, message: res.message };
      },

      retire: () => {
        const career = get().career;
        if (!career) return { error: 'No active career', summary: null, plaque: null, message: null };
        if (career.retired) return { error: 'This career is already complete', summary: career.retirementSummary, plaque: null, message: null };
        if (career.age < 26) {
          return { error: 'You can retire from age 26. Keep building your legacy.', summary: null, plaque: null, message: null };
        }
        const res = applyRetire(career);
        const trophyRoom = res.plaque ? [res.plaque, ...get().trophyRoom] : get().trophyRoom;
        set({ career: res.career, trophyRoom });
        return { error: null, summary: res.summary, plaque: res.plaque, message: res.message };
      },

      replaceCareer: (career) => set({ career }),

      importSave: (text) => {
        try {
          const parsed: ParsedSave = parseSaveFile(text);
          set({ career: parsed.career, trophyRoom: parsed.trophyRoom });
          return { error: null };
        } catch (err) {
          return { error: err instanceof Error ? err.message : 'Could not import that save file.' };
        }
      },

      deleteCareer: () => set({ career: null }),
      clearTrophyRoom: () => set({ trophyRoom: [] }),
    }),
    {
      name: 'stride-career-v1',
      version: 1,
      partialize: (state) => ({ career: state.career, trophyRoom: state.trophyRoom }),
      // Backfill new fields (life, promotedLog, ...) when an older save loads.
      merge: (persisted, current) => {
        const saved = persisted as Partial<GameStore> | undefined;
        return {
          ...current,
          ...saved,
          career: saved?.career ? normalizeCareer(saved.career) : null,
        } as GameStore;
      },
    },
  ),
);

/** Convenience selector for components that only need the live HoF summary. */
export function selectHofSummary(state: GameStore) {
  return state.career ? hofSummary(state.career) : null;
}
