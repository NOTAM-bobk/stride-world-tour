import { create } from 'zustand';
import type { RaceRewardSummary, RaceSetup } from '../types';

export type Screen = 'title' | 'create' | 'hub' | 'globe' | 'race' | 'hall';
export type ModalId = 'upgrades' | 'team' | 'settings' | 'yearEnd' | 'retire' | 'olympicIntro' | null;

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
  yearEndInfo: YearEndInfo | null;
  toast: { id: number; text: string; tone: 'info' | 'good' | 'warn' | 'gold' } | null;
  navigate: (screen: Screen) => void;
  openModal: (modal: ModalId) => void;
  closeModal: () => void;
  startRace: (setup: RaceSetup) => void;
  setRaceSummary: (setup: RaceSetup, summary: RaceRewardSummary) => void;
  clearRace: () => void;
  setYearEndInfo: (info: YearEndInfo | null) => void;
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
  yearEndInfo: null,
  toast: null,
  navigate: (screen) => set({ screen }),
  openModal: (modal) => set({ modal }),
  closeModal: () => set({ modal: null }),
  startRace: (setup) => set({ raceSetup: setup, lastSummary: null, lastSetup: setup, screen: 'race' }),
  setRaceSummary: (setup, summary) => set({ lastSetup: setup, lastSummary: summary }),
  clearRace: () => set({ raceSetup: null, lastSetup: null, lastSummary: null }),
  setYearEndInfo: (info) => set({ yearEndInfo: info }),
  showToast: (text, tone = 'info') => set({ toast: { id: ++toastSeq, text, tone } }),
  clearToast: () => set({ toast: null }),
}));
