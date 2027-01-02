import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { RaceRewardSummary, RaceSetup, SessionReport } from '../types';

export type Screen = 'title' | 'create' | 'hub' | 'globe' | 'train' | 'team' | 'race' | 'hall' | 'ranks' | 'life' | 'stats';
export type ModalId = 'settings' | 'yearEnd' | 'retire' | 'olympicIntro' | 'tutorial' | 'schedule' | null;
export type TrainTab = 'athlete' | 'stats' | 'gear' | 'lifestyle';
/** 'room' is the Team Room tab, shown as its own tab on phones only. */
export type TeamTab = 'coaches' | 'sponsors' | 'rivals' | 'teammates' | 'room';

export interface YearEndInfo {
  year: number;
  lines: string[];
  age: number;
  canRetire: boolean;
  promotedTo: string | null;
}

interface UiStore {
  screen: Screen;
  modal: ModalId;
  raceSetup: RaceSetup | null;
  lastSetup: RaceSetup | null;
  lastSummary: RaceRewardSummary | null;
  /** True when the current result screen came from an instant simulation. */
  simulated: boolean;
  /** Training / life / team popup with before-and-after values. */
  sessionReport: SessionReport | null;
  /** Race setup waiting behind the Olympic Opening Ceremony card. */
  pendingStart: RaceSetup | null;
  yearEndInfo: YearEndInfo | null;
  toast: { id: number; text: string; tone: 'info' | 'good' | 'warn' | 'gold' } | null;
  /** Last sub-tab open in the Athlete screen; saved across visits and reloads. */
  trainTab: TrainTab;
  /** Last sub-tab open in the Team screen; saved across visits and reloads. */
  teamTab: TeamTab;
  setTrainTab: (tab: TrainTab) => void;
  setTeamTab: (tab: TeamTab) => void;
  navigate: (screen: Screen) => void;
  openModal: (modal: ModalId) => void;
  closeModal: () => void;
  startRace: (setup: RaceSetup) => void;
  /** Show the Olympic Opening Ceremony card; `confirmOlympicIntro` starts the race. */
  promptOlympicIntro: (setup: RaceSetup) => void;
  confirmOlympicIntro: () => void;
  setRaceSummary: (setup: RaceSetup, summary: RaceRewardSummary) => void;
  /** Show the post-race summary straight away for a simulated (instant) race. */
  showSimResult: (setup: RaceSetup, summary: RaceRewardSummary) => void;
  clearRace: () => void;
  setYearEndInfo: (info: YearEndInfo | null) => void;
  showSessionReport: (report: SessionReport | null) => void;
  showToast: (text: string, tone?: 'info' | 'good' | 'warn' | 'gold') => void;
  clearToast: () => void;
}

let toastSeq = 0;

export const useUiStore = create<UiStore>()(
  persist(
    (set) => ({
      screen: 'title',
      modal: null,
      raceSetup: null,
      lastSetup: null,
      lastSummary: null,
      simulated: false,
      sessionReport: null,
      pendingStart: null,
      yearEndInfo: null,
      toast: null,
      trainTab: 'athlete',
      teamTab: 'coaches',
      setTrainTab: (tab) => set({ trainTab: tab }),
      setTeamTab: (tab) => set({ teamTab: tab }),
      navigate: (screen) => {
        if (typeof window !== 'undefined') window.scrollTo(0, 0);
        set({ screen });
      },
      openModal: (modal) => set({ modal, pendingStart: null }),
      closeModal: () => set({ modal: null, pendingStart: null }),
      startRace: (setup) =>
        set({ raceSetup: setup, lastSummary: null, lastSetup: setup, simulated: false, pendingStart: null, modal: null, screen: 'race' }),
      promptOlympicIntro: (setup) => set({ pendingStart: setup, modal: 'olympicIntro' }),
      confirmOlympicIntro: () =>
        set((s) =>
          s.pendingStart
            ? {
                raceSetup: s.pendingStart,
                lastSummary: null,
                lastSetup: s.pendingStart,
                simulated: false,
                pendingStart: null,
                modal: null,
                screen: 'race' as Screen,
              }
            : { modal: null },
        ),
      setRaceSummary: (setup, summary) => set({ lastSetup: setup, lastSummary: summary }),
      showSimResult: (setup, summary) =>
        set({ raceSetup: setup, lastSummary: summary, lastSetup: setup, simulated: true, pendingStart: null, modal: null, screen: 'race' }),
      clearRace: () => set({ raceSetup: null, lastSetup: null, lastSummary: null, simulated: false }),
      setYearEndInfo: (info) => set({ yearEndInfo: info }),
      showSessionReport: (report) => set({ sessionReport: report }),
      showToast: (text, tone = 'info') => set({ toast: { id: ++toastSeq, text, tone } }),
      clearToast: () => set({ toast: null }),
    }),
    {
      name: 'stride-ui-v1',
      version: 1,
      // Only the sub-tabs are saved; transient screens, races and modals reset.
      partialize: (state) => ({ trainTab: state.trainTab, teamTab: state.teamTab }),
    },
  ),
);
