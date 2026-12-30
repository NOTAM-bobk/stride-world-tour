import { create } from 'zustand';
import type { RaceRewardSummary, RaceSetup, SessionReport } from '../types';

export type Screen = 'title' | 'create' | 'hub' | 'globe' | 'train' | 'team' | 'race' | 'hall' | 'ranks' | 'life' | 'stats';
export type ModalId = 'settings' | 'yearEnd' | 'retire' | 'olympicIntro' | 'tutorial' | 'schedule' | null;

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
  /** Training / life / team popup with before-and-after values. */
  sessionReport: SessionReport | null;
  /** Race setup waiting behind the Olympic Opening Ceremony card. */
  pendingStart: RaceSetup | null;
  yearEndInfo: YearEndInfo | null;
  toast: { id: number; text: string; tone: 'info' | 'good' | 'warn' | 'gold' } | null;
  navigate: (screen: Screen) => void;
  openModal: (modal: ModalId) => void;
  closeModal: () => void;
  startRace: (setup: RaceSetup) => void;
  /** Show the Olympic Opening Ceremony card; `confirmOlympicIntro` starts the race. */
  promptOlympicIntro: (setup: RaceSetup) => void;
  confirmOlympicIntro: () => void;
  setRaceSummary: (setup: RaceSetup, summary: RaceRewardSummary) => void;
  clearRace: () => void;
  setYearEndInfo: (info: YearEndInfo | null) => void;
  showSessionReport: (report: SessionReport | null) => void;
  showToast: (text: string, tone?: 'info' | 'good' | 'warn' | 'gold') => void;
  clearToast: () => void;
}

let toastSeq = 0;

export const useUiStore = create<UiStore>((set) => ({
  screen: 'title',
  modal: null,
  raceSetup: null,
  lastSetup: null,
  lastSummary: null,
  sessionReport: null,
  pendingStart: null,
  yearEndInfo: null,
  toast: null,
  navigate: (screen) => set({ screen }),
  openModal: (modal) => set({ modal, pendingStart: null }),
  closeModal: () => set({ modal: null, pendingStart: null }),
  startRace: (setup) =>
    set({ raceSetup: setup, lastSummary: null, lastSetup: setup, pendingStart: null, modal: null, screen: 'race' }),
  promptOlympicIntro: (setup) => set({ pendingStart: setup, modal: 'olympicIntro' }),
  confirmOlympicIntro: () =>
    set((s) =>
      s.pendingStart
        ? {
            raceSetup: s.pendingStart,
            lastSummary: null,
            lastSetup: s.pendingStart,
            pendingStart: null,
            modal: null,
            screen: 'race' as Screen,
          }
        : { modal: null },
    ),
  setRaceSummary: (setup, summary) => set({ lastSetup: setup, lastSummary: summary }),
  clearRace: () => set({ raceSetup: null, lastSetup: null, lastSummary: null }),
  setYearEndInfo: (info) => set({ yearEndInfo: info }),
  showSessionReport: (report) => set({ sessionReport: report }),
  showToast: (text, tone = 'info') => set({ toast: { id: ++toastSeq, text, tone } }),
  clearToast: () => set({ toast: null }),
}));
